import type { Settings } from "../types";

export type StreamEventType =
  | "content"
  | "thinking"
  | "tool_call_start"
  | "tool_call_args"
  | "done"
  | "error";

export interface StreamEvent {
  type: StreamEventType;
  content?: string;
  toolCallId?: string;
  toolName?: string;
  toolArgs?: string;
  error?: string;
}

export type ChatMessage = { role: string; content: string };

/**
 * Streams a chat completion via the OpenAI-compatible endpoint.
 * Vite dev proxy rewrites /api → http://localhost:<gatewayPort>.
 *
 * Thinking detection: Ollama 0.14+ exposes DeepSeek-R1 reasoning in
 * `delta.reasoning`. We also check `delta.reasoning_content` and
 * `delta.thinking` for forward-compatibility with other providers.
 * See docs/ollama-thinking-detection.md for details.
 */
export async function* streamChatCompletion(
  messages: ChatMessage[],
  settings: Settings,
): AsyncGenerator<StreamEvent> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 300_000); // 5 min

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (settings.authToken) {
    headers["Authorization"] = `Bearer ${settings.authToken}`;
  }
  if (settings.agentId) {
    headers["x-openclaw-agent-id"] = settings.agentId;
  }

  const systemMessages: ChatMessage[] = settings.systemPrompt
    ? [{ role: "system", content: settings.systemPrompt }]
    : [];

  const requestBody = {
    model: "deepseek-r1:8b",
    messages: [...systemMessages, ...messages],
    stream: true,
    // Enables reasoning output for thinking models (DeepSeek-R1, QwQ, etc.)
    // Ollama returns reasoning in delta.reasoning when this is set.
    think: true,
  };

  console.log("[OpenClaw] ▶ POST /api/v1/chat/completions", {
    target: settings.gatewayUrl,
    model: requestBody.model,
    messageCount: requestBody.messages.length,
  });

  // ── Fetch ──────────────────────────────────────────────────────────
  let response: Response;
  try {
    response = await fetch("/api/v1/chat/completions", {
      method: "POST",
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    const msg =
      err instanceof DOMException && err.name === "AbortError"
        ? "Request timed out — is Ollama running? (ollama serve)"
        : `Connection error: ${(err as Error).message} — is Ollama running on port 11434?`;
    console.error("[OpenClaw] ✗ Fetch failed:", msg);
    yield { type: "error", error: msg };
    return;
  }

  console.log(
    `[OpenClaw] ← HTTP ${response.status} ${response.statusText}`,
  );

  if (!response.ok) {
    clearTimeout(timeoutId);
    const body = await response.text().catch(() => "");
    const errMsg = `HTTP ${response.status} ${response.statusText}${body ? ": " + body.slice(0, 200) : ""}`;
    console.error("[OpenClaw] ✗ Non-OK response:", errMsg);
    yield { type: "error", error: errMsg };
    return;
  }

  if (!response.body) {
    clearTimeout(timeoutId);
    console.error("[OpenClaw] ✗ No response body");
    yield { type: "error", error: "No response body received" };
    return;
  }

  // ── Read SSE stream ────────────────────────────────────────────────
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let currentToolCallId = "";
  let sseLineCount = 0;
  let contentEventCount = 0;
  let thinkingEventCount = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let newlineIdx: number;
      while ((newlineIdx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newlineIdx).trim();
        buffer = buffer.slice(newlineIdx + 1);

        if (!line || line === ":") continue;
        if (!line.startsWith("data: ")) continue;

        sseLineCount++;
        const data = line.slice(6); // strip "data: "

        if (data === "[DONE]") {
          yield { type: "done" };
          return;
        }

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(data);
        } catch {
          console.warn("[OpenClaw] ⚠ Bad SSE JSON:", data.slice(0, 80));
          continue;
        }

        // Log first 3 raw SSE payloads for debugging field names
        if (sseLineCount <= 3) {
          console.log(`[OpenClaw] SSE #${sseLineCount}:`, JSON.stringify(parsed));
        }

        const choices = parsed.choices as Array<{
          delta?: {
            content?: string;
            // Thinking field names vary by provider — see docs/ollama-thinking-detection.md
            reasoning?: string; // Ollama 0.14+ (confirmed via curl)
            reasoning_content?: string; // OpenAI / some proxies
            thinking?: string; // Other implementations
            tool_calls?: Array<{
              index?: number;
              id?: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
          finish_reason?: string;
        }>;

        const choice = choices?.[0];
        if (!choice) continue;
        const delta = choice.delta;

        // ── Thinking / reasoning ─────────────────────────────────────
        const thinkingChunk =
          delta?.reasoning ?? delta?.reasoning_content ?? delta?.thinking;
        if (thinkingChunk) {
          thinkingEventCount++;
          if (thinkingEventCount <= 3) {
            console.log(
              `[OpenClaw] reasoning #${thinkingEventCount}:`,
              JSON.stringify(thinkingChunk.slice(0, 60)),
            );
          }
          yield { type: "thinking", content: thinkingChunk };
        }

        // ── Content ──────────────────────────────────────────────────
        if (delta?.content) {
          contentEventCount++;
          if (contentEventCount <= 3 || contentEventCount % 100 === 0) {
            console.log(
              `[OpenClaw] content #${contentEventCount}:`,
              JSON.stringify(delta.content.slice(0, 40)),
            );
          }
          yield { type: "content", content: delta.content };
        }

        // ── Tool calls ──────────────────────────────────────────────
        if (delta?.tool_calls) {
          for (const tc of delta.tool_calls) {
            if (tc.id) {
              currentToolCallId = tc.id;
              yield {
                type: "tool_call_start",
                toolCallId: tc.id,
                toolName: tc.function?.name ?? "tool",
              };
            }
            if (tc.function?.arguments) {
              yield {
                type: "tool_call_args",
                toolCallId: currentToolCallId,
                toolArgs: tc.function.arguments,
              };
            }
          }
        }

        // ── Finish ──────────────────────────────────────────────────
        const finish = choice.finish_reason;
        if (finish === "stop" || finish === "tool_calls") {
          console.log(`[OpenClaw] ✓ done (${finish})`, {
            sseLines: sseLineCount,
            content: contentEventCount,
            reasoning: thinkingEventCount,
          });
          yield { type: "done" };
          return;
        }
      }
    }
  } finally {
    clearTimeout(timeoutId);
    reader.releaseLock();
  }

  // Fallback if stream ends without finish_reason
  console.log("[OpenClaw] ✓ stream ended (no finish_reason)", {
    sseLines: sseLineCount,
    content: contentEventCount,
    reasoning: thinkingEventCount,
  });
  yield { type: "done" };
}

/**
 * Strips thinking markers from content that was embedded inline.
 *
 * This is a **fallback** for providers/versions that don't use a separate
 * delta field for reasoning. When thinking arrives via `delta.reasoning`
 * (Ollama 0.14+), this function is not needed during streaming — it only
 * runs once at the end as a safety net.
 *
 * Supported formats:
 *   1. `<think>…</think>` — XML tags (common in raw model output)
 *   2. Incomplete `<think>…` — still streaming, no closing tag yet
 */
export function parseThinking(rawContent: string): {
  displayContent: string;
  thinkingContent: string;
} {
  let thinkingContent = "";

  // Match complete <think>...</think> blocks
  let displayContent = rawContent.replace(
    /<think>([\s\S]*?)<\/think>/g,
    (_match, thinking: string) => {
      thinkingContent += (thinkingContent ? "\n\n" : "") + thinking.trim();
      return "";
    },
  );

  // Handle incomplete/still-streaming <think> block (no closing tag yet)
  const openTagIdx = displayContent.indexOf("<think>");
  if (openTagIdx >= 0) {
    const partial = displayContent.slice(openTagIdx + 7); // 7 = "<think>".length
    thinkingContent += (thinkingContent ? "\n\n" : "") + partial.trim();
    displayContent = displayContent.slice(0, openTagIdx);
  }

  return { displayContent: displayContent.trim(), thinkingContent };
}

import { config } from "../config/index.js";
import { log } from "../utils/logger.js";

export interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

export interface LLMNonStreamingResponse {
  choices: Array<{
    message: LLMMessage;
    finish_reason: string;
  }>;
}

/**
 * Non-streaming call used to detect tool calls before the final streaming response.
 */
export async function callNonStreaming(
  messages: LLMMessage[],
  tools: unknown[],
  authHeaders: Record<string, string>,
): Promise<LLMNonStreamingResponse> {
  const body: Record<string, unknown> = {
    model: config.model,
    messages,
    stream: false,
    think: true,
  };

  if (tools.length > 0) {
    body.tools = tools;
    body.tool_choice = "auto";
  }

  log.llmService.info(
    `Non-streaming request → model: ${config.model}, tools: ${tools.length}`,
  );
  const res = await fetch(`${config.ollamaUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    log.llmService.error(`Non-streaming call failed: HTTP ${res.status}`);
    throw new Error(`LLM error ${res.status}: ${text.slice(0, 200)}`);
  }

  const response = (await res.json()) as LLMNonStreamingResponse;
  const toolCalls = response.choices[0]?.message.tool_calls?.length ?? 0;
  log.llmService.success(
    `Response received (finish_reason: ${response.choices[0]?.finish_reason}, tool_calls: ${toolCalls})`,
  );
  return response;
}

/**
 * Streaming call for the final response after tools have been resolved.
 * Returns the raw Response so the route handler can pipe bytes directly to the browser.
 */
export async function callStreaming(
  messages: LLMMessage[],
  authHeaders: Record<string, string>,
): Promise<Response> {
  log.llmService.info(`Streaming request → model: ${config.model}`);
  const res = await fetch(`${config.ollamaUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: true,
      think: true,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    log.llmService.error(`Streaming call failed: HTTP ${res.status}`);
    throw new Error(`LLM streaming error ${res.status}: ${text.slice(0, 200)}`);
  }

  log.llmService.success(`Stream established, piping to client`);
  return res;
}

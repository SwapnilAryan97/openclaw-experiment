import { useState, useRef, useCallback } from "react";
import type { Message, AgentStep, Settings } from "../types";
import {
  streamChatCompletion,
  parseThinking,
  type ChatMessage,
} from "../services/openclawService";

const uid = () => Math.random().toString(36).slice(2, 10);

export function useChat(settings: Settings) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);

  // Stable ref of the message history sent to the API (avoids stale closure issues)
  const historyRef = useRef<ChatMessage[]>([]);

  const updateStep = useCallback(
    (
      id: string,
      patch: Partial<AgentStep> | ((s: AgentStep) => Partial<AgentStep>),
    ) =>
      setAgentSteps((prev) =>
        prev.map((s) =>
          s.id === id
            ? { ...s, ...(typeof patch === "function" ? patch(s) : patch) }
            : s,
        ),
      ),
    [],
  );

  const sendMessage = useCallback(
    async (userText: string) => {
      if (isStreaming || !userText.trim()) return;

      // ── Append user message ──────────────────────────────────────────
      const userMsg: Message = {
        id: uid(),
        role: "user",
        content: userText,
        rawContent: userText,
        isStreaming: false,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      historyRef.current = [
        ...historyRef.current,
        { role: "user", content: userText },
      ];

      // ── Create placeholder assistant message ─────────────────────────
      const assistantId = uid();
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: "",
          rawContent: "",
          isStreaming: true,
          timestamp: Date.now(),
        },
      ]);

      // ── Reset panel state ────────────────────────────────────────────
      setAgentSteps([]);
      setStepsOpen(true);
      setIsStreaming(true);

      // ── Tracking variables ───────────────────────────────────────────
      let rawContent = ""; // accumulated delta.content text
      let thinkingAcc = ""; // accumulated delta.reasoning (Ollama 0.14+)
      let thinkStepId = ""; // step ID for the thinking panel entry
      let thinkCharCount = 0;
      const toolStepIds: Record<string, string> = {};
      let chunkCount = 0;
      let contentChunkCount = 0;
      const requestStart = Date.now();
      let firstTokenMs: number | null = null;

      // ── Helper: record first-token timing (called once) ──────────────
      const connStepId = uid();
      const historyLen = historyRef.current.length;

      const recordFirstToken = (source: "thinking" | "content") => {
        if (firstTokenMs !== null) return;
        firstTokenMs = Date.now() - requestStart;
        console.log(`[useChat] First ${source} token in ${firstTokenMs}ms`);
        updateStep(connStepId, {
          status: "done",
          content: [
            `Endpoint : POST /api/v1/chat/completions`,
            `Target   : http://localhost:8000 (via Vite proxy → backend)`,
            `Model    : deepseek-r1:8b`,
            `History  : ${historyLen} message(s) in context`,
            `Started  : ${new Date().toLocaleTimeString()}`,
            ``,
            `First token: ${firstTokenMs}ms (${source})`,
          ].join("\n"),
        });
      };

      // ── Helper: create or update the thinking step in the panel ──────
      const upsertThinkingStep = (content: string, charCount: number) => {
        if (!thinkStepId) {
          thinkStepId = uid();
          setAgentSteps((prev) => [
            ...prev,
            {
              id: thinkStepId,
              type: "thinking",
              label: `Reasoning… (${charCount} chars)`,
              content,
              status: "running",
              timestamp: Date.now(),
            },
          ]);
        } else {
          updateStep(thinkStepId, {
            label: `Reasoning… (${charCount} chars)`,
            content,
          });
        }
      };

      // ── Initial "Request" info step ──────────────────────────────────
      setAgentSteps([
        {
          id: connStepId,
          type: "info",
          label: "Request",
          content: [
            `Endpoint : POST /api/v1/chat/completions`,
            `Target   : http://localhost:8000 (via Vite proxy → backend)`,
            `Model    : deepseek-r1:8b`,
            `History  : ${historyLen} message(s) in context`,
            `Started  : ${new Date().toLocaleTimeString()}`,
          ].join("\n"),
          status: "running",
          timestamp: Date.now(),
        },
      ]);

      console.log("[useChat] ========== SENDING REQUEST ==========");
      console.log("[useChat] Messages:", historyRef.current.length);
      console.log(
        "[useChat] System prompt:",
        settings.systemPrompt?.slice(0, 100),
      );
      console.log("[useChat] ==========================================");

      // ── Stream SSE events ────────────────────────────────────────────
      for await (const event of streamChatCompletion(
        historyRef.current,
        settings,
      )) {
        chunkCount++;

        switch (event.type) {
          // ── Thinking (via delta.reasoning — Ollama 0.14+) ────────────
          case "thinking": {
            const chunk = event.content ?? "";
            thinkingAcc += chunk;
            thinkCharCount += chunk.length;

            recordFirstToken("thinking");
            upsertThinkingStep(thinkingAcc, thinkCharCount);
            break;
          }

          // ── Content (the visible response text) ──────────────────────
          case "content": {
            contentChunkCount++;
            rawContent += event.content ?? "";

            recordFirstToken("content");

            // Strip any <think> tags that may be embedded in content
            // (fallback for providers that don't use a separate delta field).
            const { displayContent, thinkingContent } =
              parseThinking(rawContent);

            // Surface content-embedded thinking in the panel
            if (thinkingContent && !thinkingAcc) {
              thinkCharCount = thinkingContent.length;
              upsertThinkingStep(thinkingContent, thinkCharCount);
            }

            // Update the assistant bubble with clean display content
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: displayContent, rawContent }
                  : m,
              ),
            );

            if (contentChunkCount % 50 === 0) {
              console.log(
                `[useChat] Content progress: ${contentChunkCount} chunks, ${rawContent.length} chars`,
              );
            }
            break;
          }

          // ── Tool call start ──────────────────────────────────────────
          case "tool_call_start": {
            const stepId = uid();
            toolStepIds[event.toolCallId ?? ""] = stepId;
            setAgentSteps((prev) => [
              ...prev,
              {
                id: stepId,
                type: "tool_call",
                label: `Tool: ${event.toolName}`,
                content: [
                  `Tool ID : ${event.toolCallId ?? "unknown"}`,
                  `Name    : ${event.toolName}`,
                  `Args    : (streaming…)`,
                ].join("\n"),
                status: "running",
                timestamp: Date.now(),
              },
            ]);
            break;
          }

          // ── Tool call arguments (streaming) ──────────────────────────
          case "tool_call_args": {
            const stepId = toolStepIds[event.toolCallId ?? ""];
            if (stepId) {
              updateStep(stepId, (s) => {
                const prevLines = s.content.split("\n");
                const argsLineIdx = prevLines.findIndex((l) =>
                  l.startsWith("Args"),
                );
                const prevArgs =
                  argsLineIdx >= 0 &&
                  prevLines[argsLineIdx].includes("(streaming…)")
                    ? ""
                    : (prevLines.slice(argsLineIdx + 1).join("\n") ?? "");
                const newRawArgs = prevArgs + (event.toolArgs ?? "");

                let formatted = newRawArgs;
                try {
                  formatted = JSON.stringify(JSON.parse(newRawArgs), null, 2);
                } catch {
                  // still accumulating — keep raw
                }

                return {
                  content: [
                    `Tool ID : ${event.toolCallId ?? "unknown"}`,
                    `Name    : ${s.label.replace("Tool: ", "")}`,
                    `Args:`,
                    formatted,
                  ].join("\n"),
                };
              });
            }
            break;
          }

          // ── Done — finalize everything ───────────────────────────────
          case "done": {
            const elapsedMs = Date.now() - requestStart;
            const elapsedSec = (elapsedMs / 1000).toFixed(1);

            // Final safety-net: if no thinking was detected during streaming
            // (neither via delta.reasoning nor via <think> tags in content),
            // run parseThinking one last time on the complete rawContent.
            let finalDisplayContent = rawContent;
            if (!thinkingAcc) {
              const parsed = parseThinking(rawContent);
              finalDisplayContent = parsed.displayContent;
              if (parsed.thinkingContent) {
                thinkingAcc = parsed.thinkingContent;
                thinkCharCount = thinkingAcc.length;
                console.log(
                  `[useChat] Late-extracted thinking from content (${thinkCharCount} chars)`,
                );
                upsertThinkingStep(thinkingAcc, thinkCharCount);
              }
            } else {
              // Thinking came via delta — rawContent is already clean
              finalDisplayContent =
                parseThinking(rawContent).displayContent || rawContent;
            }

            const thinkingSource = thinkingAcc
              ? thinkStepId
                ? "delta.reasoning"
                : "content (<think> tags)"
              : "none";

            // ── Summary logging ────────────────────────────────────────
            console.log("[useChat] ========== RESPONSE COMPLETE ==========");
            console.log("[useChat] Thinking:", {
              source: thinkingSource,
              chars: thinkCharCount,
              preview: thinkingAcc?.slice(0, 120) || "(none)",
            });
            console.log("[useChat] Content:", {
              rawLen: rawContent.length,
              displayLen: finalDisplayContent.length,
            });
            console.log("[useChat] Stats:", {
              elapsed: `${elapsedSec}s`,
              chunks: chunkCount,
              contentChunks: contentChunkCount,
              ttft: firstTokenMs !== null ? `${firstTokenMs}ms` : "n/a",
            });
            console.log("[useChat] ========================================");

            // Mark thinking step done
            if (thinkStepId) {
              updateStep(thinkStepId, {
                status: "done",
                label: `Reasoning complete (${thinkCharCount} chars)`,
              });
            }

            // Mark all tool steps done
            Object.values(toolStepIds).forEach((sid) =>
              updateStep(sid, { status: "done" }),
            );

            // Add completion summary step
            setAgentSteps((prev) => [
              ...prev,
              {
                id: uid(),
                type: "info",
                label: `Done · ${elapsedSec}s`,
                content: [
                  `Elapsed  : ${elapsedSec}s (${elapsedMs}ms)`,
                  `Chunks   : ${chunkCount} SSE events`,
                  `Content  : ${contentChunkCount} content chunks`,
                  `Think    : ${thinkCharCount} chars (${thinkingSource})`,
                  `Response : ${finalDisplayContent.length} chars`,
                  firstTokenMs !== null ? `TTFT     : ${firstTokenMs}ms` : "",
                ]
                  .filter(Boolean)
                  .join("\n"),
                status: "done",
                timestamp: Date.now(),
              },
            ]);

            // Finalize the assistant message
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: finalDisplayContent,
                      rawContent,
                      isStreaming: false,
                    }
                  : m,
              ),
            );

            // Persist clean content in history
            historyRef.current = [
              ...historyRef.current,
              {
                role: "assistant",
                content: finalDisplayContent || rawContent,
              },
            ];
            setIsStreaming(false);
            break;
          }

          // ── Error ────────────────────────────────────────────────────
          case "error": {
            const errMsg = event.error ?? "Unknown error";
            const elapsedMs = Date.now() - requestStart;

            console.error(
              "[useChat] Stream error:",
              errMsg,
              `after ${elapsedMs}ms`,
            );

            if (thinkStepId) updateStep(thinkStepId, { status: "error" });
            updateStep(connStepId, { status: "error" });

            setAgentSteps((prev) => [
              ...prev,
              {
                id: uid(),
                type: "error",
                label: "Error",
                content: [
                  `Error    : ${errMsg}`,
                  `After    : ${elapsedMs}ms`,
                  `Chunks   : ${chunkCount} received before error`,
                ].join("\n"),
                status: "error",
                timestamp: Date.now(),
              },
            ]);

            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: `**Error**: ${errMsg}\n\nPlease check your OpenClaw gateway settings.`,
                      isStreaming: false,
                    }
                  : m,
              ),
            );
            setIsStreaming(false);
            break;
          }
        }
      }
    },
    [isStreaming, settings, updateStep],
  );

  const clearChat = useCallback(() => {
    setMessages([]);
    setAgentSteps([]);
    historyRef.current = [];
  }, []);

  return {
    messages,
    agentSteps,
    isStreaming,
    stepsOpen,
    setStepsOpen,
    sendMessage,
    clearChat,
  };
}

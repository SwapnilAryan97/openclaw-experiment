import { Router } from "express";
import type { Request, Response } from "express";
import { Readable } from "node:stream";
import { callNonStreaming, callStreaming } from "../services/llmService.js";
import { executeTool } from "../tools/executor.js";
import { webSearchTool } from "../tools/definitions/webSearch.js";
import { currentTimeTool } from "../tools/definitions/currentTime.js";
import { marketHoursTool } from "../tools/definitions/marketHours.js";
import type { LLMMessage } from "../services/llmService.js";
import { log } from "../utils/logger.js";

export const chatRouter = Router();

chatRouter.post("/chat/completions", async (req: Request, res: Response) => {
  const { messages } = req.body as { messages: LLMMessage[] };

  if (!Array.isArray(messages)) {
    res.status(400).json({ error: "messages must be an array" });
    return;
  }

  // Forward auth headers from the frontend to the LLM gateway if present
  const authHeaders: Record<string, string> = {};
  const authHeader = req.headers["authorization"];
  const agentId = req.headers["x-openclaw-agent-id"];
  if (typeof authHeader === "string") authHeaders["Authorization"] = authHeader;
  if (typeof agentId === "string") authHeaders["x-openclaw-agent-id"] = agentId;

  const tools = [webSearchTool, currentTimeTool, marketHoursTool];

  try {
    let conversationMessages: LLMMessage[] = [...messages];

    // ── Step 1: Non-streaming call to detect tool requests ─────────────
    log.chat.divider();
    log.chat.info(
      `① Checking for tool calls (${conversationMessages.length} messages in context)`,
    );
    const firstResponse = await callNonStreaming(
      conversationMessages,
      tools,
      authHeaders,
    );
    const firstChoice = firstResponse.choices[0];

    if (!firstChoice) {
      res.status(502).json({ error: "Empty response from LLM" });
      return;
    }

    // ── Step 2: Agentic tool loop ───────────────────────────────────────
    if (
      firstChoice.finish_reason === "tool_calls" &&
      firstChoice.message.tool_calls?.length
    ) {
      const toolNames = firstChoice.message.tool_calls
        .map((tc) => tc.function.name)
        .join(", ");
      log.chat.info(
        `② Executing tools: ${toolNames} (${firstChoice.message.tool_calls.length} total)`,
      );

      // Add the assistant's tool-call message to history
      conversationMessages.push(firstChoice.message);

      // Execute all tool calls (in parallel — safe since tools are independent)
      const toolResults = await Promise.all(
        firstChoice.message.tool_calls.map((tc) =>
          executeTool({
            id: tc.id,
            name: tc.function.name,
            arguments: tc.function.arguments,
          }),
        ),
      );

      // Append tool results to history
      for (const result of toolResults) {
        conversationMessages.push({
          role: "tool",
          content: result.content,
          tool_call_id: result.tool_call_id,
        });
      }

      log.chat.success(
        `${toolResults.length} tool(s) executed, context now ${conversationMessages.length} messages`,
      );
    } else {
      log.chat.success(
        `No tools needed (finish_reason: ${firstChoice.finish_reason})`,
      );
    }

    // ── Step 3: Stream final response back to the browser ───────────────
    log.chat.info(`③ Streaming final response to client`);
    const streamResponse = await callStreaming(
      conversationMessages,
      authHeaders,
    );

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    if (!streamResponse.body) {
      res.status(502).json({ error: "No body from LLM" });
      return;
    }

    // Pipe the Ollama SSE stream directly to the browser — zero buffering
    const nodeStream = Readable.fromWeb(
      streamResponse.body as import("stream/web").ReadableStream,
    );
    nodeStream.pipe(res);
    nodeStream.on("error", (err) => {
      log.chat.error(`Stream pipe error: ${String(err)}`);
      res.end();
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log.chat.error(`Error in agentic loop: ${message}`);
    if (!res.headersSent) {
      res.status(502).json({ error: message });
    }
  }
});

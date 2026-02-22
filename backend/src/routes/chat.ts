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

    // ── Inject current date into system context so LLM knows what "today" is ────
    const todayET = new Date().toLocaleDateString("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const dateContextMessage: LLMMessage = {
      role: "user",
      content: `[SYSTEM INFO] Today's date is ${todayET} (ET). Use this for all queries about current prices, news, and time-sensitive information.`,
    };
    // Insert at the beginning to ensure it's seen before any tool decisions
    conversationMessages.unshift(dateContextMessage);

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

    // ── Step 2: Multi-round agentic tool loop ─────────────────────────
    // The LLM can chain tool calls across rounds, e.g.:
    //   Round 1: get_current_time → learn today's date
    //   Round 2: web_search with date-aware query → fresh price data
    const MAX_TOOL_ROUNDS = 5;
    let currentResponse = firstResponse;
    let round = 1;

    while (
      currentResponse.choices[0]?.finish_reason === "tool_calls" &&
      currentResponse.choices[0]?.message.tool_calls?.length &&
      round <= MAX_TOOL_ROUNDS
    ) {
      const currentChoice = currentResponse.choices[0];
      const toolNames = currentChoice.message
        .tool_calls!.map((tc) => tc.function.name)
        .join(", ");
      log.chat.info(
        `② [Round ${round}/${MAX_TOOL_ROUNDS}] Executing tools: ${toolNames} (${currentChoice.message.tool_calls!.length} total)`,
      );

      // Add the assistant's tool-call message to history
      conversationMessages.push(currentChoice.message);

      // Execute all tool calls in this round (in parallel — safe since tools are independent)
      const toolResults = await Promise.all(
        currentChoice.message.tool_calls!.map((tc) =>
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
        `[Round ${round}] ${toolResults.length} tool(s) executed, context now ${conversationMessages.length} messages`,
      );

      // Ask the LLM what to do next — it may issue more tool calls or produce a final answer
      round++;
      if (round <= MAX_TOOL_ROUNDS) {
        log.chat.info(
          `② [Round ${round}/${MAX_TOOL_ROUNDS}] Re-querying LLM for next action`,
        );
        currentResponse = await callNonStreaming(
          conversationMessages,
          tools,
          authHeaders,
        );
      }
    }

    if (round === 1) {
      log.chat.success(
        `No tools needed (finish_reason: ${currentResponse.choices[0]?.finish_reason})`,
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

# Detecting and Parsing Thinking for Ollama Models

This document describes how thinking/reasoning content is detected and displayed when using reasoning models (DeepSeek-R1, QwQ, etc.) via Ollama's OpenAI-compatible API.

## Background

Reasoning models like DeepSeek-R1 produce a "chain of thought" before generating their final answer. Ollama exposes this reasoning in its streaming SSE responses when the `think: true` parameter is set.

The challenge is that **the field name for reasoning varies across Ollama versions and API providers**. This app handles all known variants.

## How It Works

### 1. Request Setup

The request to Ollama's OpenAI-compatible endpoint includes `think: true`:

```json
{
  "model": "llama3.1",
  "messages": [...],
  "stream": true,
  "think": true
}
```

**Endpoint:** `POST /v1/chat/completions` (OpenAI-compatible)

### 2. SSE Response Format

With `think: true`, Ollama streams reasoning and content as separate fields in each SSE chunk:

```
data: {"choices":[{"delta":{"role":"assistant","content":"","reasoning":"The user is asking..."}}]}
data: {"choices":[{"delta":{"role":"assistant","content":"","reasoning":"Let me think..."}}]}
...
data: {"choices":[{"delta":{"role":"assistant","content":"The answer is","reasoning":""}}]}
data: {"choices":[{"delta":{"role":"assistant","content":" 42."}}]}
```

**Key observations:**

- Reasoning chunks arrive **first**, before any content
- During reasoning, `content` is an empty string `""`
- Once reasoning is done, `content` starts flowing and `reasoning` becomes empty/absent
- Both fields can appear in the same chunk during the transition

### 3. Delta Field Names by Provider

The field name for reasoning content varies. We check all three in priority order:

| Field Name                | Provider                          | Status      |
| ------------------------- | --------------------------------- | ----------- |
| `delta.reasoning`         | Ollama 0.14+ (confirmed)          | **Primary** |
| `delta.reasoning_content` | OpenAI, some proxies              | Fallback    |
| `delta.thinking`          | Earlier Ollama, other LLM servers | Fallback    |

**Detection code** (`openclawService.ts`):

```ts
const thinkingChunk =
  delta?.reasoning ?? delta?.reasoning_content ?? delta?.thinking;
```

### 4. Content-Embedded Thinking (Fallback)

Some Ollama versions or configurations may embed thinking directly in `delta.content` using XML tags instead of a separate field:

```
data: {"choices":[{"delta":{"content":"<think>Let me consider...</think>The answer is 42."}}]}
```

The `parseThinking()` function handles this by stripping `<think>...</think>` tags from content and extracting the reasoning text. This runs:

- **During streaming:** Every content chunk is parsed to keep the chat bubble clean
- **At completion:** A final pass catches any remaining markers

### 5. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Ollama Server                         │
│  model: llama3.1, think: true                     │
└────────────────────┬────────────────────────────────────┘
                     │ SSE stream
                     ▼
┌─────────────────────────────────────────────────────────┐
│              openclawService.ts                          │
│                                                         │
│  streamChatCompletion()                                 │
│  ├── Parses SSE lines                                   │
│  ├── Checks delta.reasoning / reasoning_content /       │
│  │   thinking → yields { type: "thinking" }             │
│  ├── Checks delta.content → yields { type: "content" }  │
│  └── Checks delta.tool_calls → yields tool events       │
└────────────────────┬────────────────────────────────────┘
                     │ StreamEvent generator
                     ▼
┌─────────────────────────────────────────────────────────┐
│                   useChat.ts                             │
│                                                         │
│  case "thinking":                                       │
│  ├── Accumulates in thinkingAcc                         │
│  └── Updates thinking step in AgentStepsPanel           │
│                                                         │
│  case "content":                                        │
│  ├── Accumulates in rawContent                          │
│  ├── parseThinking() strips <think> tags (fallback)     │
│  └── Updates chat bubble with clean displayContent      │
│                                                         │
│  case "done":                                           │
│  ├── Final parseThinking() pass (safety net)            │
│  ├── Finalizes thinking step as "done"                  │
│  └── Persists clean content in history                  │
└────────────────────┬────────────────────────────────────┘
                     │
          ┌──────────┴──────────┐
          ▼                     ▼
   Chat Bubble            AgentStepsPanel
   (clean text)        (reasoning collapsible)
```

## Debugging

### Console Logs

The first 3 SSE events are logged in full to help identify the field name:

```
[OpenClaw] SSE #1: {"choices":[{"delta":{"role":"assistant","content":"","reasoning":"..."}}]}
```

Look for which key contains the reasoning text in these early events.

### Completion Summary

At stream end, the thinking source is logged:

```
[useChat] Thinking: { source: "delta.reasoning", chars: 1234, preview: "..." }
```

Possible `source` values:

- `"delta.reasoning"` — thinking arrived via the dedicated SSE field (ideal)
- `"content (<think> tags)"` — thinking was embedded in content and parsed out
- `"none"` — no thinking detected (model may not support it, or `think: true` was ignored)

### Quick API Test

Test Ollama's raw response directly:

```bash
curl -s http://localhost:11434/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"llama3.1","messages":[{"role":"user","content":"What is 2+2?"}],"stream":true,"think":true}' \
  | head -5
```

Check the field name in the JSON output (`reasoning`, `reasoning_content`, or `thinking`).

## Supported Models

Any model that supports chain-of-thought reasoning via Ollama:

| Model                     | Thinking Support | Notes                                           |
| ------------------------- | ---------------- | ----------------------------------------------- |
| `llama3.1`                | Yes              | Primary model used in this project              |
| `deepseek-r1:14b/32b/70b` | Yes              | Larger variants                                 |
| `qwq`                     | Yes              | Alibaba's reasoning model                       |
| Other reasoning models    | Varies           | Check Ollama docs for `think` parameter support |

## Version Compatibility

| Ollama Version | `think` param             | Field Name                        | Status                         |
| -------------- | ------------------------- | --------------------------------- | ------------------------------ |
| < 0.5.0        | Not supported             | N/A                               | Thinking not available via API |
| 0.5.0 – 0.13.x | Supported (native API)    | `thinking` or `reasoning_content` | May vary                       |
| 0.14.0+        | Supported (OpenAI-compat) | `reasoning`                       | Confirmed working              |

Check your version: `ollama --version`

# OpenClaw Finance Chat Interface

A React+TypeScript+Vite web UI for interacting with financial AI agents powered by OpenClaw skill framework and Ollama (DeepSeek-R1).

## Overview

This application provides a real-time chat interface that:

- **Sends messages** to an OpenClaw gateway (OpenAI-compatible LLM endpoint)
- **Streams responses** using Server-Sent Events (SSE)
- **Extracts and displays reasoning** (thinking process from DeepSeek-R1)
- **Tracks agent steps** including tool calls and execution flow
- **Renders markdown** in chat bubbles with financial formatting

---

## Architecture & Data Flow

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│ User Browser (Vite Dev Server + React App)                  │
├──────────────────┬──────────────────────────────────────────┤
│   UI Components  │   useChat Hook + Services                │
│  (ChatInterface, │   (Business Logic)                       │
│   InputArea,     │                                          │
│   AgentStepsPanel)                                          │
└──────────────────┴─────────┬──────────────────────────────────┘
                             │
                    (HTTP POST /api/v1/chat/completions)
                             │ SSE Stream
                             ▼
┌─────────────────────────────────────────────────────────────┐
│ Vite Dev Proxy (configured in vite.config.ts)               │
│ Rewrites: /api → settings.gatewayUrl                        │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP POST
                         ▼
┌─────────────────────────────────────────────────────────────┐
│ OpenClaw Gateway (default: http://localhost:11434)          │
│ - Receives chat messages (with optional system prompt)      │
│ - Dispatches to Ollama LLM (deepseek-r1:8b)               │
│ - Handles agent tool invocation if needed                   │
│ - Returns streaming SSE response                            │
└─────────────────────────────────────────────────────────────┘
```

---

## Request/Response Flow

### 1. **User Sends Message**

- User types in [InputArea](src/components/InputArea.tsx) and clicks Send
- Calls `sendMessage(userText)` from [useChat hook](src/hooks/useChat.ts)

### 2. **Message is Queued**

```typescript
// In useChat.ts - sendMessage()
const userMsg: Message = { role: 'user', content: userText, ... };
setMessages(prev => [...prev, userMsg]);  // Add to chat
historyRef.current = [...historyRef.current, { role: 'user', content: userText }];  // Keep API history
```

### 3. **Streaming Request Initiated**

```typescript
// Call openclawService.ts
for await (const event of streamChatCompletion(historyRef.current, settings)) {
  // Handle stream events...
}

// streamChatCompletion() does:
const response = await fetch("/api/v1/chat/completions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${settings.authToken}`, // If set
    "x-openclaw-agent-id": settings.agentId, // If set
  },
  body: JSON.stringify({
    model: "deepseek-r1:8b",
    messages: [
      { role: "system", content: settings.systemPrompt }, // Optional
      ...historyRef.current, // All previous messages
    ],
    stream: true,
  }),
});
```

### 4. **Server-Sent Events (SSE) Streaming**

The gateway returns a stream of SSE events. Each event is parsed in `openclawService.ts`:

```typescript
// Raw SSE line from server:
// data: {"choices":[{"delta":{"content":"The stock"},...}]}

const delta = choice.delta;

if (delta?.content) {
  yield { type: 'content', content: delta.content };
}

if (delta?.tool_calls) {
  for (const tc of delta.tool_calls) {
    yield { type: 'tool_call_start', toolCallId: tc.id, toolName: tc.function?.name };
    yield { type: 'tool_call_args', toolCallId, toolArgs: tc.function?.arguments };
  }
}

if (finish_reason === 'stop' || 'tool_calls') {
  yield { type: 'done' };
}
```

---

## Event Processing in useChat Hook

Each stream event is handled in the `sendMessage()` function:

### **Event Type: `content`**

```typescript
case 'content': {
  rawContent += event.content ?? '';

  // Parse thinking blocks
  const { displayContent, thinkingContent } = parseThinking(rawContent);
  // parseThinking() extracts "Thinking... ...done thinking." blocks from rawContent
  // (DeepSeek-R1 format, not XML tags)

  // Update assistant message bubble with clean content (no thinking)
  setMessages(prev =>
    prev.map(m =>
      m.id === assistantId
        ? { ...m, content: displayContent, rawContent }
        : m
    )
  );

  // Create/update "Reasoning" step in Agent Steps panel
  if (thinkingContent) {
    thinkCharCount = thinkingContent.length;
    if (!thinkStepId) {
      // First thinking block - create step
      setAgentSteps(prev => [...prev, {
        id: thinkStepId,
        type: 'thinking',
        label: `Reasoning… (${thinkCharCount} chars)`,
        content: thinkingContent,
        status: 'running',
      }]);
    } else {
      // Update existing thinking step
      updateStep(thinkStepId, {
        label: `Reasoning… (${thinkCharCount} chars)`,
        content: thinkingContent,
      });
    }
  }
  break;
}
```

**Where is thinking displayed?**

- It's shown in the **Agent Steps panel** (right sidebar) as a collapsible "Reasoning" step
- To view it: Click the **"Steps"** button in the header (shows step count badge)
- The **main chat bubble** shows only `displayContent` (thinking stripped out)

### **Event Type: `tool_call_start`**

```typescript
case 'tool_call_start': {
  const stepId = uid();
  toolStepIds[event.toolCallId] = stepId;

  setAgentSteps(prev => [...prev, {
    id: stepId,
    type: 'tool_call',
    label: `Tool: ${event.toolName}`,
    content: [
      `Tool ID : ${event.toolCallId}`,
      `Name    : ${event.toolName}`,
      `Args    : (streaming…)`,
    ].join('\n'),
    status: 'running',
  }]);
  break;
}
```

### **Event Type: `tool_call_args`**

```typescript
case 'tool_call_args': {
  const stepId = toolStepIds[event.toolCallId];
  if (stepId) {
    updateStep(stepId, (s) => {
      // Accumulate and pretty-print JSON args
      const newRawArgs = (prevArgs ?? '') + (event.toolArgs ?? '');
      let formatted = newRawArgs;
      try {
        formatted = JSON.stringify(JSON.parse(newRawArgs), null, 2);
      } catch {
        // Still building...
      }

      return {
        content: [
          `Tool ID : ${event.toolCallId}`,
          `Name    : ${event.toolName}`,
          `Args:`,
          formatted,
        ].join('\n'),
      };
    });
  }
  break;
}
```

### **Event Type: `done`**

```typescript
case 'done': {
  const elapsedMs = Date.now() - requestStart;

  // Mark all steps as complete
  if (thinkStepId) {
    updateStep(thinkStepId, { status: 'done', label: `Reasoning complete (${thinkCharCount} chars)` });
  }
  Object.values(toolStepIds).forEach(sid => updateStep(sid, { status: 'done' }));

  // Add summary with timing info
  setAgentSteps(prev => [...prev, {
    id: uid(),
    type: 'info',
    label: `Done · ${(elapsedMs / 1000).toFixed(1)}s`,
    content: [
      `Elapsed  : ${elapsedMs}ms`,
      `Chunks   : ${chunkCount} SSE events`,
      `Think    : ${thinkCharCount} chars`,
      `Response : ${displayLen} chars`,
      `TTFT     : ${firstTokenMs}ms`,
    ].join('\n'),
    status: 'done',
  }]);

  // Persist final message to history (without <think> tags)
  historyRef.current = [...historyRef.current, { role: 'assistant', content: finalContent }];
  setIsStreaming(false);
  break;
}
```

### **Event Type: `error`**

```typescript
case 'error': {
  // Update message with error
  setMessages(prev =>
    prev.map(m =>
      m.id === assistantId
        ? { ...m, content: `⚠️ **Error**: ${errMsg}`, isStreaming: false }
        : m
    )
  );

  // Create error step in Agent Steps panel
  setAgentSteps(prev => [...prev, {
    id: uid(),
    type: 'error',
    label: 'Error',
    content: [`Error: ${errMsg}`, `After: ${elapsedMs}ms`].join('\n'),
    status: 'error',
  }]);

  setIsStreaming(false);
  break;
}
```

---

## Key Functions & Types

### `openclawService.ts`

- **`streamChatCompletion(messages, settings)`** - AsyncGenerator that yields stream events
  - Makes POST request to `/api/v1/chat/completions`
  - Reads SSE stream line-by-line
  - Parses JSON deltas and yields typed events
- **`parseThinking(rawContent)`** - Extracts thinking blocks (DeepSeek-R1 format)
  - Input: Raw model response (may contain `Thinking... ...done thinking.` markers)
  - Output: `{ displayContent, thinkingContent }`
  - Used to separate reasoning from final answer

### `useChat.ts`

- **`sendMessage(userText)`** - Main orchestrator
  - Queues user message
  - Creates placeholder assistant message
  - Iterates through stream events
  - Accumulates content and metadata
  - Updates UI in real-time as events arrive
- **`updateStep(id, patch)`** - Updates an agent step by ID
  - Used to update thinking, tool calls, etc. as they stream in

### Types (`types/index.ts`)

```typescript
interface Message {
  id: string;
  role: "user" | "assistant";
  content: string; // Cleaned (thinking removed)
  rawContent: string; // Includes <think> tags
  isStreaming: boolean;
  timestamp: number;
}

interface AgentStep {
  id: string;
  type: "thinking" | "tool_call" | "tool_result" | "info" | "error";
  label: string; // Display name
  content: string; // Multiline step details
  status: "running" | "done" | "error";
  timestamp: number;
}

interface Settings {
  gatewayUrl: string; // OpenClaw endpoint (default: http://localhost:11434)
  authToken: string; // Optional Bearer token
  agentId: string; // Optional agent ID header
  systemPrompt: string; // Optional system message
}
```

---

## UI Components

### [Header.tsx](src/components/Header.tsx)

- **Steps Toggle Button**: Show/hide Agent Steps panel, displays step count
- **Settings Button**: Open settings dialog
- **Clear Chat Button**: Reset all messages and steps

### [ChatInterface.tsx](src/components/ChatInterface.tsx)

- Displays all messages in reverse chronological order
- Each message is a [MessageBubble](src/components/MessageBubble.tsx)
- Auto-scrolls to latest message

### [MessageBubble.tsx](src/components/MessageBubble.tsx)

- Renders markdown-formatted message content
- Tables, code blocks, lists, links, etc.
- Uses `react-markdown` for parsing

### [AgentStepsPanel.tsx](src/components/AgentStepsPanel.tsx)

- **Right sidebar** that slides in/out
- Shows all agent steps in chronological order
- Each step is collapsible
- Icons indicate step type (thinking=brain, tool=wrench, info=info, error=warning)
- Color-coded by type
- **Thinking steps** are created here when `<think>...</think>` blocks are streamed

### [InputArea.tsx](src/components/InputArea.tsx)

- Text input for user messages
- Send button (disabled while streaming)
- Suggested prompts (if no messages)

### [SettingsDialog.tsx](src/components/SettingsDialog.tsx)

- Configure gateway URL, auth token, agent ID, system prompt
- Persisted to localStorage

---

## Where is "Thinking" Displayed?

**The thinking blocks (model reasoning) are NOT shown in the main chat bubble.**

Instead:

1. **Raw content** includes `Thinking... ...done thinking.` blocks from DeepSeek-R1
2. **parseThinking()** extracts and removes them
3. **Chat bubble** shows only clean `displayContent`
4. **Agent Steps panel** shows the extracted thinking as an expandable "Reasoning" step

**To view thinking:**

- Click the **"Steps"** button in the top-right of the header
- Locate the **"Reasoning…"** step (cyan brain icon)
- Click to expand and read the model's thought process

---

## Setup & Running

### Prerequisites

- Node.js + npm
- Ollama running locally with `deepseek-r1:8b` model
  ```bash
  ollama pull deepseek-r1:8b
  ollama serve  # Runs on http://localhost:11434
  ```
- OpenClaw gateway (or any OpenAI-compatible endpoint)

### Install & Run

```bash
npm install
npm run dev
```

Visit `http://localhost:5173` and start chatting!

### Configuration

Open **Settings** (⚙️ icon) to configure:

- **Gateway URL**: Where the OpenClaw gateway is running (default: localhost:11434)
- **Auth Token**: (optional) Bearer token for authentication
- **Agent ID**: (optional) Custom agent identifier
- **System Prompt**: (optional) Custom system message for the model
  import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
globalIgnores(['dist']),
{
files: ['**/*.{ts,tsx}'],
extends: [
// Other configs...
// Enable lint rules for React
reactX.configs['recommended-typescript'],
// Enable lint rules for React DOM
reactDom.configs.recommended,
],
languageOptions: {
parserOptions: {
project: ['./tsconfig.node.json', './tsconfig.app.json'],
tsconfigRootDir: import.meta.dirname,
},
// other options...
},
},
])

```

```

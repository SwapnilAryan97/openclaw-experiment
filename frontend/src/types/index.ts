export interface Message {
  id: string;
  role: "user" | "assistant";
  /** Clean content shown in the chat bubble (thinking stripped out) */
  content: string;
  /** Raw content including <think> tags from the model */
  rawContent: string;
  isStreaming: boolean;
  timestamp: number;
}

export type StepType =
  | "thinking"
  | "tool_call"
  | "tool_result"
  | "info"
  | "error";
export type StepStatus = "running" | "done" | "error";

export interface AgentStep {
  id: string;
  type: StepType;
  label: string;
  content: string;
  status: StepStatus;
  timestamp: number;
}

export interface Settings {
  authToken: string;
  agentId: string;
  systemPrompt: string;
}

export const DEFAULT_SETTINGS: Settings = {
  authToken: "",
  agentId: "",
  systemPrompt:
    "You are a knowledgeable financial assistant with access to real-time data and market information. " +
    "Help users with stock analysis, market insights, technical indicators, and investment guidance. " +
    "Be concise, accurate, and data-driven. When showing financial data, format it clearly.\n\n" +
    "You have access to the following tools:\n" +
    "1. web_search: Search the web for current news, stock prices, earnings reports, and market data.\n" +
    "2. get_current_time: Get the current date and time (UTC and Eastern Time) to understand timing context.\n" +
    "3. get_market_hours: Check if US stock markets are open, including premarket and afterhours status.\n\n" +
    "Always use these tools when:\n" +
    "- The user asks about current stock prices, news, or recent events\n" +
    "- You need to provide real-time or recent data\n" +
    "- Determining if markets are open or when they close\n" +
    "- Checking the current date for time-sensitive decisions (earnings dates, options expiration, etc.)",
};

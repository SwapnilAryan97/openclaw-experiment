export interface Message {
  id: string;
  role: 'user' | 'assistant';
  /** Clean content shown in the chat bubble (thinking stripped out) */
  content: string;
  /** Raw content including <think> tags from the model */
  rawContent: string;
  isStreaming: boolean;
  timestamp: number;
}

export type StepType = 'thinking' | 'tool_call' | 'tool_result' | 'info' | 'error';
export type StepStatus = 'running' | 'done' | 'error';

export interface AgentStep {
  id: string;
  type: StepType;
  label: string;
  content: string;
  status: StepStatus;
  timestamp: number;
}

export interface Settings {
  /** Displayed in the settings dialog — the Vite proxy routes /api → this URL */
  gatewayUrl: string;
  authToken: string;
  agentId: string;
  systemPrompt: string;
}

export const DEFAULT_SETTINGS: Settings = {
  gatewayUrl: 'http://localhost:11434',
  authToken: '',
  agentId: '',
  systemPrompt:
    'You are a knowledgeable financial assistant with access to real-time stock market data. ' +
    'Help users with stock analysis, market insights, technical indicators, and investment guidance. ' +
    'Be concise, accurate, and data-driven. When showing financial data, format it clearly.',
};

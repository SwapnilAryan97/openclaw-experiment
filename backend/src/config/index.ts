import dotenv from "dotenv";
import { resolve } from "node:path";

// Load .env from backend/ directory first, then fall back to project root.
// This lets the server run from either location without extra setup.
dotenv.config({ path: resolve(process.cwd(), ".env") });
dotenv.config({ path: resolve(process.cwd(), "../.env") });

export const config = {
  port: Number(process.env.PORT ?? 8000),
  ollamaUrl: process.env.OPENCLAW_GATEWAY_URL ?? "http://localhost:11434",
  serperApiKey: process.env.SERPER_API_KEY ?? "",
  model: process.env.LLM_MODEL ?? "llama3.1:latest",
} as const;

import express from "express";
import cors from "cors";
import { config } from "./config/index.js";
import { chatRouter } from "./routes/chat.js";
import { log } from "./utils/logger.js";

const app = express();

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json({ limit: "4mb" }));

app.use("/v1", chatRouter);

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    model: config.model,
    ollamaUrl: config.ollamaUrl,
    serper: config.serperApiKey ? "configured" : "not configured",
  });
});

app.listen(config.port, () => {
  log.backend.divider();
  log.backend.success(`Listening on http://localhost:${config.port}`);
  log.backend.info(`LLM gateway → ${config.ollamaUrl}`);
  log.backend.info(`Model       → ${config.model}`);
  log.backend.info(
    `Serper      → ${config.serperApiKey ? "configured ✓" : "NOT configured — set SERPER_API_KEY"}`,
  );
  log.backend.divider();
});

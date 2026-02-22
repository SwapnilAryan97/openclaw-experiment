import { config } from "../config/index.js";
import { log } from "../utils/logger.js";

interface SerperOrganicResult {
  title: string;
  link: string;
  snippet: string;
  date?: string;
}

interface SerperResponse {
  organic?: SerperOrganicResult[];
  answerBox?: { answer?: string; title?: string; snippet?: string };
  knowledgeGraph?: { description?: string; title?: string };
}

export async function executeWebSearch(query: string): Promise<string> {
  if (!config.serperApiKey) {
    log.webSearch.warn(`API key not configured — set SERPER_API_KEY`);
    return "Web search is not configured — set SERPER_API_KEY in backend/.env.";
  }

  log.webSearch.info(`Searching → "${query}"`);
  let data: SerperResponse;
  try {
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": config.serperApiKey,
      },
      body: JSON.stringify({ q: query, num: 5 }),
    });

    if (!response.ok) {
      log.webSearch.error(`HTTP ${response.status} ${response.statusText}`);
      return `Search failed: HTTP ${response.status} ${response.statusText}`;
    }

    data = (await response.json()) as SerperResponse;
  } catch (err) {
    return `Search error: ${(err as Error).message}`;
  }

  const lines: string[] = [`Search results for: "${query}"\n`];

  if (data.answerBox?.answer) {
    lines.push(`Direct answer: ${data.answerBox.answer}\n`);
  } else if (data.answerBox?.snippet) {
    lines.push(`Featured snippet: ${data.answerBox.snippet}\n`);
  }

  if (data.knowledgeGraph?.title && data.knowledgeGraph?.description) {
    lines.push(
      `${data.knowledgeGraph.title}: ${data.knowledgeGraph.description}\n`,
    );
  }

  const results = data.organic ?? [];
  results.slice(0, 5).forEach((r, i) => {
    lines.push(`${i + 1}. ${r.title}`);
    if (r.date) lines.push(`   Date: ${r.date}`);
    lines.push(`   ${r.snippet}`);
    lines.push(`   Source: ${r.link}\n`);
  });

  const resultText = lines.length > 1 ? lines.join("\n") : "No results found.";
  log.webSearch.success(`Found ${results.length} result(s) for "${query}"`);
  return resultText;
}

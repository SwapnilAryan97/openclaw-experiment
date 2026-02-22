export const webSearchTool = {
  type: "function" as const,
  function: {
    name: "web_search",
    description:
      "Search the web for current, real-time information including news headlines, " +
      "stock prices, earnings reports, SEC filings, market data, analyst ratings, " +
      "and any recent events. Use this whenever the user asks about current prices, " +
      "recent news, or anything time-sensitive.",
    parameters: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            "The search query. Be specific — include ticker symbols, company names, or dates when relevant.",
        },
      },
      required: ["query"],
    },
  },
} as const;

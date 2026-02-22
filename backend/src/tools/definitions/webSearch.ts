export const webSearchTool = {
  type: "function" as const,
  function: {
    name: "web_search",
    description:
      "Search the web for current, real-time information including news headlines, " +
      "stock prices, earnings reports, SEC filings, market data, analyst ratings, " +
      "and any recent events. Use this whenever the user asks about current prices, " +
      "recent news, or anything time-sensitive. " +
      "For time-sensitive queries (prices, earnings, news), first call get_current_time " +
      "to obtain today's exact date, then include that date in the search query to " +
      "guarantee fresh results (e.g. 'AAPL stock price February 22 2026').",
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

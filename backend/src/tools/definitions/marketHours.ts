export const marketHoursTool = {
  type: "function" as const,
  function: {
    name: "get_market_hours",
    description:
      "Get information about US stock market hours, including whether the market is currently open, regular hours, holiday schedules, and premarket/afterhours status. Use this to determine if a stock trade can be executed or when price data is available.",
    parameters: {
      type: "object" as const,
      properties: {
        market: {
          type: "string",
          description:
            "The market to check. Options are 'NYSE', 'NASDAQ', or 'US' (default). US equity markets use the same hours.",
          enum: ["NYSE", "NASDAQ", "US"],
        },
      },
      required: [],
    },
  },
} as const;

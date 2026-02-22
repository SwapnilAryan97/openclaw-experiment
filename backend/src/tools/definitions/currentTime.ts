export const currentTimeTool = {
  type: "function" as const,
  function: {
    name: "get_current_time",
    description:
      "Get the current date and time in ISO 8601 format (UTC). Use this whenever you need to know the current date, time, or to determine if a date is in the past or future. This is essential for time-sensitive financial decisions like earnings dates, options expiration, market hours, etc.",
    parameters: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
} as const;

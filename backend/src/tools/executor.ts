import { executeWebSearch } from "../services/serperService.js";
import { log } from "../utils/logger.js";

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ToolResult {
  tool_call_id: string;
  content: string;
}

function getUSMarketHours(now?: Date): string {
  const date = now || new Date();
  const etTime = new Date(
    date.toLocaleString("en-US", { timeZone: "America/New_York" }),
  );
  const dayOfWeek = etTime.getDay();
  const month = etTime.getMonth() + 1;
  const day = etTime.getDate();
  const hours = etTime.getHours();
  const minutes = etTime.getMinutes();
  const timeString = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  // US Market Holidays (approximate for 2026)
  const holidays = [
    { month: 1, day: 1 }, // New Year's Day
    { month: 1, day: 19 }, // MLK Jr. Day (3rd Monday)
    { month: 2, day: 16 }, // Presidents Day (3rd Monday)
    { month: 3, day: 27 }, // Good Friday
    { month: 5, day: 25 }, // Memorial Day (last Monday)
    { month: 7, day: 3 }, // Independence Day observed (Friday before July 4)
    { month: 9, day: 7 }, // Labor Day (1st Monday)
    { month: 11, day: 26 }, // Thanksgiving
    { month: 12, day: 25 }, // Christmas
  ];

  const isHoliday = holidays.some((h) => h.month === month && h.day === day);
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (isWeekend) {
    return `Market Status: CLOSED (Weekend)\nCurrent time (ET): ${timeString}\nWeekday: ${etTime.toLocaleDateString("en-US", { weekday: "long" })}\nRegular hours: 9:30 AM - 4:00 PM ET`;
  }

  if (isHoliday) {
    return `Market Status: CLOSED (Holiday)\nCurrent time (ET): ${timeString}\nRegular hours: 9:30 AM - 4:00 PM ET`;
  }

  if (hours < 4) {
    return `Market Status: CLOSED (Before premarket)\nCurrent time (ET): ${timeString}\nPremarket opens at: 4:00 AM ET`;
  }

  if (hours >= 4 && hours < 9) {
    return `Market Status: PREMARKET (4:00 AM - 9:30 AM ET)\nCurrent time (ET): ${timeString}\nRegular session opens at: 9:30 AM ET`;
  }

  if (hours === 9 && minutes < 30) {
    return `Market Status: PREMARKET (4:00 AM - 9:30 AM ET)\nCurrent time (ET): ${timeString}\nRegular session opens at: 9:30 AM ET`;
  }

  if ((hours === 9 && minutes >= 30) || (hours > 9 && hours < 16)) {
    return `Market Status: OPEN (Regular hours)\nCurrent time (ET): ${timeString}\nTime until close: ${Math.floor((16 - hours - 1) * 60 + (60 - minutes))} minutes\nMarket closes at: 4:00 PM ET`;
  }

  if (hours >= 16 && hours < 20) {
    return `Market Status: AFTERHOURS (4:00 PM - 8:00 PM ET)\nCurrent time (ET): ${timeString}\nAftermarket closes at: 8:00 PM ET`;
  }

  return `Market Status: CLOSED (After hours)\nCurrent time (ET): ${timeString}\nPremarket opens tomorrow at: 4:00 AM ET`;
}

export async function executeTool(toolCall: ToolCall): Promise<ToolResult> {
  let args: Record<string, unknown>;
  try {
    args = JSON.parse(toolCall.arguments) as Record<string, unknown>;
  } catch {
    return {
      tool_call_id: toolCall.id,
      content: `Error: could not parse tool arguments — ${toolCall.arguments}`,
    };
  }

  switch (toolCall.name) {
    case "web_search": {
      log.executor.info(`🔍 web_search`);
      const rawQuery = String(args.query ?? "");
      // Always append today's date to ensure fresh results for price/news queries.
      // This overrides any old dates the LLM might have generated from training data.
      const todayET = new Date().toLocaleDateString("en-US", {
        timeZone: "America/New_York",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      const query = `${rawQuery} ${todayET}`;
      log.executor.info(`📅 Using today's date: "${query}"`);
      const result = await executeWebSearch(query);
      return { tool_call_id: toolCall.id, content: result };
    }

    case "get_current_time": {
      log.executor.info(`🕐 get_current_time`);
      const now = new Date();
      return {
        tool_call_id: toolCall.id,
        content: `Current time (UTC): ${now.toISOString()}\nCurrent time (ET): ${now.toLocaleString("en-US", { timeZone: "America/New_York" })}`,
      };
    }

    case "get_market_hours": {
      log.executor.info(`📈 get_market_hours`);
      const result = getUSMarketHours();
      return {
        tool_call_id: toolCall.id,
        content: result,
      };
    }

    default:
      log.executor.warn(`Unknown tool: "${toolCall.name}"`);
      return {
        tool_call_id: toolCall.id,
        content: `Error: unknown tool "${toolCall.name}"`,
      };
  }
}

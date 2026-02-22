/**
 * Async-safe, non-blocking logger with colored terminal output.
 * All writes are deferred via setImmediate so they never block the event loop.
 */

// ── ANSI color codes ──────────────────────────────────────────────────────────
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",

  // text colors
  white: "\x1b[37m",
  gray: "\x1b[90m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
  blue: "\x1b[34m",

  // background
  bgRed: "\x1b[41m",
  bgYellow: "\x1b[43m",
} as const;

// ── Namespace color map ───────────────────────────────────────────────────────
const NS_COLORS: Record<string, string> = {
  backend: c.cyan,
  chat: c.blue,
  "llm-service": c.magenta,
  "web-search": c.green,
  executor: c.yellow,
};

function nsColor(ns: string): string {
  return NS_COLORS[ns] ?? c.white;
}

// ── Timestamp ─────────────────────────────────────────────────────────────────
function ts(): string {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${c.dim}${h}:${m}:${s}.${ms}${c.reset}`;
}

// ── Level badges ──────────────────────────────────────────────────────────────
const BADGES = {
  info: `${c.cyan}${c.bold} INFO ${c.reset}`,
  success: `${c.green}${c.bold}  OK  ${c.reset}`,
  warn: `${c.yellow}${c.bold} WARN ${c.reset}`,
  error: `${c.red}${c.bold} ERR  ${c.reset}`,
  debug: `${c.gray}${c.bold} DBG  ${c.reset}`,
} as const;

type Level = keyof typeof BADGES;

// ── Core write (deferred, non-blocking) ───────────────────────────────────────
function write(level: Level, ns: string, msg: string): void {
  setImmediate(() => {
    const color = nsColor(ns);
    const badge = BADGES[level];
    const namespace = `${color}${c.bold}[${ns}]${c.reset}`;
    const line = `${ts()}  ${badge}  ${namespace}  ${msg}`;

    if (level === "error") {
      process.stderr.write(line + "\n");
    } else {
      process.stdout.write(line + "\n");
    }
  });
}

// ── Divider helper ────────────────────────────────────────────────────────────
function divider(ns: string): void {
  const color = nsColor(ns);
  setImmediate(() => {
    process.stdout.write(`${color}${c.dim}${"─".repeat(72)}${c.reset}\n`);
  });
}

// ── Public logger factory ─────────────────────────────────────────────────────
export function createLogger(ns: string) {
  return {
    info: (msg: string) => write("info", ns, msg),
    success: (msg: string) => write("success", ns, msg),
    warn: (msg: string) => write("warn", ns, msg),
    error: (msg: string) => write("error", ns, msg),
    debug: (msg: string) => write("debug", ns, msg),
    divider: () => divider(ns),
  };
}

// ── Pre-built loggers for each backend module ─────────────────────────────────
export const log = {
  backend: createLogger("backend"),
  chat: createLogger("chat"),
  llmService: createLogger("llm-service"),
  webSearch: createLogger("web-search"),
  executor: createLogger("executor"),
};

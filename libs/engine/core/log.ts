/**
 * One logger with one switch. Browser-safe (the game worker uses it).
 * `log.debug` is silent unless `setLogLevel("debug")` is called.
 */
export type LogLevel = "debug" | "info" | "warn" | "error" | "silent";

const ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3, silent: 4 };
let current: LogLevel = "info";

export function setLogLevel(level: LogLevel): void {
  current = level;
}

export const log = {
  debug: (...a: unknown[]): void => {
    if (ORDER[current] <= ORDER.debug) console.debug(...a);
  },
  info: (...a: unknown[]): void => {
    if (ORDER[current] <= ORDER.info) console.info(...a);
  },
  warn: (...a: unknown[]): void => {
    if (ORDER[current] <= ORDER.warn) console.warn(...a);
  },
  error: (...a: unknown[]): void => {
    if (ORDER[current] <= ORDER.error) console.error(...a);
  },
};

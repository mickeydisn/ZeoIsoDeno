/**
 * Helpers of the domain handlers (how the store checks and formats a config).
 * Each domain's handler is next to its server code (../<domain>/configHandler.ts),
 * with the same functions the tool uses, so a config saved through the store has
 * the bytes the tool would write. They are listed in ../registry.ts.
 */
import type { DomainHandler } from "./store.ts";

/** The text of a plain JSON config: 2-space indent, final newline. */
export const jsonText = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

export const joinErrors = (errors: string[], max = 8) =>
  errors.slice(0, max).join("; ") +
  (errors.length > max ? ` (+${errors.length - max} more)` : "");

/** A handler for a domain checked and formatted by the engine. */
export const checkedBy = <T>(check: (raw: unknown) => { conf: T; problems: string[] }, format: (conf: T) => string, locked?: string[]): DomainHandler => ({
  prepare(_name, value) {
    const { conf, problems } = check(value);
    return problems.length ? { error: joinErrors(problems) } : { text: format(conf) };
  },
  ...(locked ? { locked } : {}),
});

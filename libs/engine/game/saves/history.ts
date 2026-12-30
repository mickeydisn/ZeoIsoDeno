/** The history of a save, taken as it was written; a save without one, or with a broken one, starts a new one. */
import { isNum, isObject } from "../../core/json.ts";
import type { History } from "../history/types.ts";

export function savedHistory(raw: unknown): { history?: History } {
  if (!isObject(raw) || !isNum(raw.from) || !isObject(raw.res) || !isObject(raw.made) || !isObject(raw.used)) return {};
  if (![raw.t, raw.town, raw.log, raw.events].every(Array.isArray)) return {};
  return { history: raw as unknown as History };
}

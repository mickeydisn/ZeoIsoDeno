/**
 * Production statistics kept in the state: totals since the start, and the log of
 * the last minute (what was made and what was used, and by which building).
 */
import type { Ctx } from "../ctx.ts";
import type { GameState, Rules } from "../types.ts";

/**
 * Something was made (picked, crafted, delivered): counts in the totals and in the last minute.
 * `log: false`: totals only (a carrier's pieces were logged one by one when picked, so the
 * minute stays smooth instead of jumping at each delivery).
 */
export function made(c: Ctx, item: string, n: number, from?: number, log = true) {
  if (n <= 0) return;
  const st = c.s.stats;
  st.produced[item] = (st.produced[item] ?? 0) + n;
  if (log) st.recent.push({ t: c.s.time, item, n, kind: "in", ...(from !== undefined ? { from } : {}) });
}

/** Something a village gave: in the totals like what is made, and counted apart. */
export function traded(c: Ctx, item: string, n: number) {
  made(c, item, n);
  c.s.stats.traded = { ...c.s.stats.traded, [item]: (c.s.stats.traded?.[item] ?? 0) + n };
}

/** A piece picked by a post's worker: in the last minute now, in the totals when it is delivered. */
export function picked(c: Ctx, item: string, from: number) {
  c.s.stats.recent.push({ t: c.s.time, item, n: 1, kind: "in", from });
}

/** Something was used up (an ingredient, a cost, a research piece). */
export function used(c: Ctx, item: string, n: number, from?: number) {
  if (n <= 0) return;
  const st = c.s.stats;
  st.consumed[item] = (st.consumed[item] ?? 0) + n;
  st.recent.push({ t: c.s.time, item, n, kind: "out", ...(from !== undefined ? { from } : {}) });
}

/** A cost is given back (a craft cancelled): the totals go back as if it never happened. */
export function unused(c: Ctx, item: string, n: number) {
  const st = c.s.stats;
  st.consumed[item] = Math.max(0, (st.consumed[item] ?? 0) - n);
  // take it out of the last minute too, newest first
  let left = n;
  for (let i = st.recent.length - 1; i >= 0 && left > 0; i--) {
    const e = st.recent[i];
    if (e.kind !== "out" || e.item !== item) continue;
    const cut = Math.min(left, e.n);
    e.n -= cut;
    left -= cut;
  }
  st.recent = st.recent.filter((e) => e.n > 0);
}

/** Drops the log older than the window. */
export function prune(s: GameState, rules: Rules) {
  const from = s.time - rules.settings.windowSeconds;
  if (s.stats.recent.length && s.stats.recent[0].t < from) s.stats.recent = s.stats.recent.filter((e) => e.t >= from);
}

/**
 * Pieces per minute of `item` over the last minute. `kind`: "in" made, "out" used.
 * `from`: only what one building made (its id), or "building": what any building made (not the hands).
 */
export function perMinute(s: GameState, rules: Rules, item: string | null, kind: "in" | "out", from?: number | "building"): number {
  const window = rules.settings.windowSeconds;
  const since = s.time - window;
  let n = 0;
  for (const e of s.stats.recent) {
    if (e.t < since || e.kind !== kind) continue;
    if (item !== null && e.item !== item) continue;
    if (from === "building" ? e.from === undefined : from !== undefined && e.from !== from) continue;
    n += e.n;
  }
  return n * 60 / window;
}

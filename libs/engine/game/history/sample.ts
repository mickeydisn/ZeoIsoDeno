/** The regular sample of the goods and the town, and the grouping of the old ones. Reads the game, decides nothing. */
import { isOff } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { eachMoving, eachStored } from "../goods/holdings.ts";
import { growthOf } from "../people/arrivals.ts";
import type { GameState, Rules } from "../types.ts";
import { type Deed, type Happening, type History, RES, TOWN } from "./types.ts";

export function startHistory(s: GameState): void {
  s.history ??= { from: s.time, t: [], res: {}, town: [], made: { ...s.stats.produced }, used: { ...s.stats.consumed }, log: [], events: [] };
}

/** Called at each step of the time: a sample when one is due. */
export function stepHistory(c: Ctx): void {
  const h = c.s.history, set = c.rules.settings.history;
  if (!h || !set.step) return;
  if (c.s.time + 1e-6 < (h.t.at(-1) ?? h.from) + set.step) return;
  c.s.history = grouped(sampled(c.s, c.rules, h), set.fine, set.group);
}

function townOf(s: GameState, rules: Rules): number[] {
  const crews = new Map<number, boolean>();
  let idle = 0, standing = 0, stopped = 0;
  for (const z of s.citizens) {
    if (z.job === null) idle++;
    else crews.set(z.job, (crews.get(z.job) ?? true) && !!z.why);
  }
  for (const p of s.placed) {
    if (!p.built) continue;
    standing++;
    if (isOff(p) || crews.get(p.id)) stopped++;
  }
  const g = growthOf(s, rules);
  return [s.citizens.length, idle, g.freeBeds, g.homeless, standing, stopped];
}

export function sampled(s: GameState, rules: Rules, h: History): History {
  const stored: Record<string, number> = {}, moving: Record<string, number> = {};
  eachStored(s, (id, n) => stored[id] = (stored[id] ?? 0) + n);
  eachMoving(s, (id, n) => moving[id] = (moving[id] ?? 0) + n);
  const { produced, consumed } = s.stats, res: History["res"] = {};
  for (const id of new Set([...Object.keys(h.res), ...Object.keys(produced), ...Object.keys(consumed), ...Object.keys(stored), ...Object.keys(moving)])) {
    const row = [(produced[id] ?? 0) - (h.made[id] ?? 0), (consumed[id] ?? 0) - (h.used[id] ?? 0), stored[id] ?? 0, moving[id] ?? 0];
    // an item with nothing yet is not written
    if (h.res[id] || row.some((n) => n !== 0)) res[id] = [...h.res[id] ?? [], ...row];
  }
  return { ...h, t: [...h.t, Math.round(s.time)], res, town: [...h.town, ...townOf(s, rules)], made: { ...produced }, used: { ...consumed } };
}

/** Entries alike of the same span made one, the first time kept; of a setting or an order to a quarter, only the building is left. */
function merged<T extends Deed | Happening>(list: T[], until: number, group: number): T[] {
  const seen = new Map<string, number>(), out: T[] = [];
  for (let e of list) {
    const span = Math.floor(e[0] / group);
    if ((span + 1) * group > until) {
      out.push(e);
      continue;
    }
    if (e[2] === "configure" || e[2] === "growOrder") e = [...e.slice(0, 3), (e[3] as string).split(" ")[0], e[4]] as unknown as T;
    const key = `${span} ${e.slice(1, -1).join(" ")}`, at = seen.get(key);
    if (at === undefined) seen.set(key, out.push(e) - 1);
    else out[at] = [...out[at].slice(0, -1), (out[at].at(-1) as number) + (e.at(-1) as number)] as T;
  }
  return out;
}

/** The samples of a span wholly older than `fine` made one: flows added, the rest as at its end. */
export function grouped(h: History, fine: number, group: number): History {
  const now = h.t.at(-1)!, until = now - fine, span = (t: number) => Math.ceil(t / group);
  // the samples each new one is made of
  const runs: number[][] = [];
  h.t.forEach((t, i) => {
    const before = runs.at(-1);
    if (before && span(h.t[before[0]]) === span(t) && span(t) * group <= until) before.push(i);
    else runs.push([i]);
  });
  if (runs.length === h.t.length) return h;
  const res: History["res"] = {};
  for (const [id, list] of Object.entries(h.res)) {
    const first = h.t.length - list.length / RES, out: number[] = [];
    for (const run of runs) {
      const own = run.filter((i) => i >= first).map((i) => list.slice((i - first) * RES, (i - first + 1) * RES));
      if (own.length) out.push(own.reduce((n, r) => n + r[0], 0), own.reduce((n, r) => n + r[1], 0), own.at(-1)![2], own.at(-1)![3]);
    }
    res[id] = out;
  }
  return {
    ...h, res, t: runs.map((r) => h.t[r.at(-1)!]),
    town: runs.flatMap((r) => h.town.slice(r.at(-1)! * TOWN.length, (r.at(-1)! + 1) * TOWN.length)),
    log: merged(h.log, until, group), events: merged(h.events, until, group),
  };
}

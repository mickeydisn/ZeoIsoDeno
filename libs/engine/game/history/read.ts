/** Reads the history of a game (types.ts): series by item, and what an analysis of a round looks for. Pure. */
import { type Deed, type Happening, type History, RES, TOWN } from "./types.ts";

export interface Point {
  t: number;
  /** Seconds the sample covers. */
  dt: number;
  made: number;
  used: number;
  stock: number;
  moving: number;
}

export function seriesOf(h: History, item: string): Point[] {
  const list = h.res[item] ?? [], first = h.t.length - list.length / RES;
  return h.t.map((t, i) => {
    const [made = 0, used = 0, stock = 0, moving = 0] = i < first ? [] : list.slice((i - first) * RES, (i - first + 1) * RES);
    return { t, dt: t - (h.t[i - 1] ?? h.from), made, used, stock, moving };
  });
}

export const townAt = (h: History, i: number): Record<typeof TOWN[number], number> =>
  Object.fromEntries(TOWN.map((k, j) => [k, h.town[i * TOWN.length + j]])) as Record<typeof TOWN[number], number>;

export const endOf = (h: History): number => h.t.at(-1) ?? h.from;
export const itemsOf = (h: History): string[] => Object.keys(h.res);
export const deedsOf = (h: History): Deed[] => h.log;
export const eventsOf = (h: History): Happening[] => h.events;

/** Pieces made a minute of `item` between two game seconds. */
export function madeRate(h: History, item: string, from: number, to: number): number {
  let made = 0, time = 0;
  for (const p of seriesOf(h, item)) {
    const part = Math.max(0, Math.min(to, p.t) - Math.max(from, p.t - p.dt));
    if (!part || !p.dt) continue;
    made += p.made * part / p.dt, time += part;
  }
  return time ? made * 60 / time : 0;
}

export interface Rising {
  item: string;
  /** At the middle of the history and at its end. */
  was: number;
  is: number;
}

/** Stocks that only go up over the second half: more than twice as high at the end, almost never down. */
export function rising(h: History, least = 50): Rising[] {
  const out: Rising[] = [];
  for (const item of Object.keys(h.res)) {
    const half = seriesOf(h, item).slice(Math.floor(h.t.length / 2)), is = half.at(-1)?.stock ?? 0, was = half[0]?.stock ?? 0;
    const down = half.filter((p, i) => i && p.stock < half[i - 1].stock * 0.95).length;
    if (half.length >= 3 && is >= least && is > 2 * was && down <= half.length / 10) out.push({ item, was, is });
  }
  return out.sort((a, b) => (b.is - b.was) - (a.is - a.was));
}

const PROGRESS = ["age", "quest", "research"];

export interface Wait {
  from: number;
  to: number;
  /** Items made less than half as fast as before the wait, or whose stock ran out: rate before, rate during, a minute. */
  dips: { item: string; before: number; during: number; emptied: boolean }[];
}

/** The longest spans with no age, quest or research, and what dipped there. */
export function waits(h: History, n = 3): Wait[] {
  const end = h.t.at(-1) ?? h.from, at = [h.from, ...h.events.filter((e) => PROGRESS.includes(e[1])).map((e) => e[0]), end];
  return at.slice(1).map((to, i) => [at[i], to]).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, n).filter(([a, b]) => b > a).map(([from, to]) => {
    const before = Math.max(h.from, from - (to - from)), dips: Wait["dips"] = [];
    for (const item of Object.keys(h.res)) {
      const was = madeRate(h, item, before, from), during = madeRate(h, item, from, to), inside = seriesOf(h, item).filter((p) => p.t > from && p.t <= to);
      const emptied = inside.some((p) => !p.stock && p.used > 0);
      if (was >= 1 && (during < was / 2 || (emptied && during < was))) dips.push({ item, before: was, during, emptied });
    }
    return { from, to, dips: dips.sort((a, b) => (b.before - b.during) - (a.before - a.during)).slice(0, 6) };
  });
}

/** Buildings put up then taken down again: the build, how many were taken down after being placed. */
export function undone(h: History): { build: string; placed: number; removed: number }[] {
  const count = new Map<string, { placed: number; removed: number }>();
  for (const [, , type, what, n] of h.log) {
    if (type !== "place" && type !== "dismantle") continue;
    const c = count.get(what) ?? { placed: 0, removed: 0 };
    count.set(what, c);
    if (type === "place") c.placed += n;
    else c.removed += Math.min(n, Math.max(0, c.placed - c.removed));
  }
  return [...count].filter(([, c]) => c.removed).map(([build, c]) => ({ build, ...c })).sort((a, b) => b.removed - a.removed);
}

/** The production of `item` around each action whose type or subject holds `match`: a minute before and after, over `span` seconds. */
export function around(h: History, match: string, item: string, span = 600): { deed: Deed; before: number; after: number }[] {
  return h.log.filter((d) => `${d[2]} ${d[3]}`.includes(match)).map((deed) => ({ deed, before: madeRate(h, item, deed[0] - span, deed[0]), after: madeRate(h, item, deed[0], deed[0] + span) }));
}

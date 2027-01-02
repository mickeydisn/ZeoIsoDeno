/**
 * Work and home go together, by the paths: who sleeps too far from their work (`settings.sleepReach`, as the game
 * counts it, people/needs.ts), so that homes are founded beside those posts, and workshops beside free beds.
 */
import type { Ctx } from "../../ctx.ts";
import { farFromWork } from "../../people/needs.ts";
import { bedsOf } from "../../research/effects.ts";
import { spanBetween } from "../../roads/links.ts";
import type { Placed } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** Game seconds a count is good for. */
const KEPT = 5;

export interface Lodging {
  /** By quarter of work (an outpost apart, act/hamlets.ts): those who work there and live too far. */
  short: Map<Placed, number>;
  /** By quarter of homes: the beds that keep nobody near their work (free, or of somebody without work or living far). */
  spare: Map<Placed, number>;
}

const ctxs = new WeakMap<Hands, Ctx>(), counts = new WeakMap<Hands, Lodging & { at: number }>();

/** What the searches of the paths share, kept for the mayor. */
export function ctxOf(p: Hands): Ctx {
  let c = ctxs.get(p);
  if (!c || c.s !== p.s) ctxs.set(p, c = { s: p.s, rules: p.rules, view: p.world.view, events: [] });
  return c;
}

/** Tiles of walk from `a` to `b` by the paths; as the crow flies when none links them. */
export function walkSpan(p: Hands, a: Placed, b: Placed): number {
  return a === b ? 0 : spanBetween(ctxOf(p), a.id, b.id) ?? Math.hypot(a.x - b.x, a.y - b.y);
}

export function lodging(p: Hands): Lodging {
  const kept = counts.get(p);
  if (kept && p.s.time >= kept.at && p.s.time - kept.at < KEPT) return kept;
  const { s, rules } = p, c = ctxOf(p), placed = new Map(s.placed.map((q) => [q.id, q]));
  const root = (q?: Placed) => q?.part ? placed.get(q.part.of) : q;
  const short = new Map<Placed, number>(), rested = new Map<Placed, number>(), spare = new Map<Placed, number>(), far = new Map<string, boolean>();
  for (const z of s.citizens) {
    if (z.job === null || z.homeless !== undefined) continue;
    const home = placed.get(z.home), job = placed.get(z.job), at = root(home), work = root(job);
    if (!home || !job || !at || !work) continue;
    const key = `${home.id} ${job.id}`;
    let is = far.get(key);
    if (is === undefined) far.set(key, is = farFromWork(c, home.id, job.id));
    if (!is) rested.set(at, (rested.get(at) ?? 0) + 1);
    else if (!p.land.isOutpost(work)) short.set(work, (short.get(work) ?? 0) + 1);
  }
  const beds = new Map<Placed, number>();
  for (const q of s.placed) {
    const at = root(q), n = q.built ? bedsOf(s, rules, q) : 0;
    if (at && n && !p.land.isOutpost(at)) beds.set(at, (beds.get(at) ?? 0) + n);
  }
  for (const [q, n] of beds) if (n > (rested.get(q) ?? 0)) spare.set(q, n - (rested.get(q) ?? 0));
  const out = { short, spare, at: s.time };
  counts.set(p, out);
  return out;
}

/** The people of `list` within reach of the quarter `q`. */
function within(p: Hands, q: Placed, list: Map<Placed, number>): number {
  const reach = p.rules.settings.sleepReach ?? 40;
  let n = 0;
  for (const [o, k] of list) if (walkSpan(p, q, o) <= reach) n += k;
  return n;
}

/** Workers without a home near whom homes in `q` would serve. */
export const homesWanted = (p: Hands, q: Placed): number => within(p, q, lodging(p).short);
/** Beds near `q` that a new post there would give work to. */
export const bedsNear = (p: Hands, q: Placed): number => within(p, q, lodging(p).spare);

const most = (list: Map<Placed, number>): Placed | undefined => [...list].sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0]?.[0];

/** Where the most workers live too far: the next homes are rather there. */
export const workWithoutHomes = (p: Hands): Placed | undefined => most(lodging(p).short);
/** Where the most beds give nobody work nearby: the next post is rather there, when nothing else says where. */
export const homesWithoutWork = (p: Hands): Placed | undefined => most(lodging(p).spare);

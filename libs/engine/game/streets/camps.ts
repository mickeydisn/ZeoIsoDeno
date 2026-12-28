/**
 * The quarter of resources beside a patch: the growing quarter whose posts have there all the ground the rules ask, or
 * posts that stand alone (mines) with a hamlet for their workers. The seam itself is never covered. Pure.
 */
import { spurs } from "./mend.ts";
import type { Network } from "./network.ts";
import type { Need, Patch, Patches } from "./patches.ts";
import { type Box, box, cross, landAt, type Plot, plotsAlong } from "./plots.ts";
import { far, type Tile, tileOf } from "./tiles.ts";

/** The land a quarter keeps, the part of it that stands first, and the levels it takes. */
export interface CampSize {
  land: Box;
  start: Box;
  climb?: number;
}
export interface CampSizes {
  /** The quarter of the pickers. */
  picks: CampSize;
  /** The quarter of the mines, and how far from its start tile it digs. Absent: that of the pickers. */
  mines?: CampSize & { near: number };
  /** The homes beside the mines. */
  hamlet: CampSize;
  /** Tiles of a post that stands alone, by building. */
  post(build: string): { w: number; h: number };
}

export interface Camp {
  /** What it takes from the ground (`Need.key`). */
  serves: string[];
  /** The land of its quarter: the pickers, or the homes of the miners. */
  plot?: Plot;
  /** The posts that stand alone. */
  posts: Box[];
  /** The short streets to its doors. */
  lanes: Tile[];
  /** The tiles its posts count on, outside its land: no other quarter there. */
  ground: Tile[];
}

/** The streets a camp may open on are this near its patch; plots that are looked at; posts of a seam. */
const NEAR = 24, TRIES = 400, POSTS = 2;
/** A post is this near the road, on ground with this many levels at most. */
const OFF = 16, FLAT = 1;

export const tilesOf = (b: Box): Tile[] => {
  const out: Tile[] = [];
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) out.push({ x, y });
  return out;
};
const middle = (b: Box): Tile => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

/** The ground the best post in `start` would have for `need`, or null: not enough. */
export function groundFor(patches: Patches, need: Need, start: Box): Tile[] | null {
  let best: Tile[] = [];
  const mid = middle(start);
  for (const x of [start.x0, Math.round(mid.x), start.x1]) for (const y of [start.y0, Math.round(mid.y), start.y1]) {
    const list = patches.around(need, { x, y }, start);
    if (list.length > best.length) best = list;
  }
  return best.length >= need.n ? best : null;
}

/** The tiles of the patches of `need` that a quarter of mines started at `at` digs, or null: not enough. */
function seamFor(patches: Patches, need: Need, at: Tile, near: number): Tile[] | null {
  const list = patches.list.flatMap((p) => p.need === need ? p.tiles.filter((t) => Math.max(Math.abs(t.x - at.x), Math.abs(t.y - at.y)) <= near) : []);
  return list.length >= need.n ? list : null;
}

const along = (net: Network, mid: Tile, reach: number) => [...net.laid].map(tileOf).filter((t) => far(t, mid) <= reach);

/** The pickers: the place near the patch that serves the most of what lacks, `patch` first. */
function pickers(net: Network, patches: Patches, patch: Patch, lacks: readonly Need[], sizes: CampSizes): Camp | null {
  const mines = patch.ore ? sizes.mines : undefined, picks = mines ?? sizes.picks;
  const has = (need: Need, start: Box, at: Tile) => mines ? seamFor(patches, need, at, mines.near) : groundFor(patches, need, start);
  let best: { plot: Plot; serves: { need: Need; ground: Tile[] }[] } | null = null, tries = 0;
  const mine = lacks.filter((n) => n.quarter === patch.need.quarter);
  for (const plot of plotsAlong({ size: picks.land, along: along(net, patch, NEAR + patch.r), street: net.isLaid, kept: [], ground: net.land, worth: (t) => far(t, patch), climb: picks.climb })) {
    if (++tries > TRIES) break;
    const start = landAt(picks.start, plot, plot.side), first = has(patch.need, start, plot);
    if (!first) continue;
    const serves = mine.flatMap((need) => {
      const ground = need === patch.need ? first : has(need, start, plot);
      return ground ? [{ need, ground }] : [];
    });
    if (serves.length > (best?.serves.length ?? 0)) best = { plot, serves };
    if (serves.length === mine.length) break;
  }
  if (!best) return null;
  const { plot, serves } = best, seen = new Map(serves.flatMap((s) => s.ground).map((t) => [`${t.x},${t.y}`, t]));
  return { serves: serves.map((s) => s.need.key), plot, posts: [], lanes: plot.lane, ground: [...seen.values()].filter((t) => t.x < plot.land.x0 || t.x > plot.land.x1 || t.y < plot.land.y0 || t.y > plot.land.y1) };
}

/** Posts that stand alone: the places with the most ground, the nearest to the end of the road. */
function posts(net: Network, patches: Patches, patch: Patch, end: Tile, sizes: CampSizes): Box[] {
  const { need } = patch, { w, h } = sizes.post(need.build), { land } = net, reach = Math.ceil(patch.r + need.radius + Math.max(w, h)), list: { b: Box; value: number }[] = [];
  for (let x = Math.floor(patch.x) - reach; x <= patch.x + reach; x++) for (let y = Math.floor(patch.y) - reach; y <= patch.y + reach; y++) {
    const b = box(x, x + w - 1, y, y + h - 1), mid = middle(b), d = far(mid, end);
    if (d > OFF + patch.r) continue;
    const n = need.shore ? tilesOf(box(b.x0 - 1, b.x1 + 1, b.y0 - 1, b.y1 + 1)).filter((t) => land.water(t.x, t.y)).length : patches.around(need, mid).length;
    if (n < need.n) continue;
    const cells = tilesOf(b), levels = cells.map((t) => land.level(t.x, t.y));
    if (cells.some((t) => !land.free(t.x, t.y) || net.isLaid(t.x, t.y)) || Math.max(...levels) - Math.min(...levels) > FLAT) continue;
    list.push({ b, value: Math.min(n, need.n * 4) - d });
  }
  const out: Box[] = [];
  for (const { b } of list.sort((p, q) => q.value - p.value || p.b.x0 - q.b.x0 || p.b.y0 - q.b.y0)) {
    if (out.length >= (patch.ore ? POSTS : 1)) break;
    if (!out.some((o) => cross(box(o.x0 - 2, o.x1 + 2, o.y0 - 2, o.y1 + 2), b))) out.push(b);
  }
  return out;
}

/** The quarter of resources of `patch`, on the streets laid so far; null when nothing has room there. Its land is kept from then on. */
export function campAt(net: Network, patches: Patches, patch: Patch, end: Tile, lacks: readonly Need[], sizes: CampSizes, homes: boolean): Camp | null {
  const { land } = net, hold = (t: Tile) => land.hold(t.x, t.y);
  if (patch.need.quarter) {
    const camp = pickers(net, patches, patch, lacks, sizes);
    if (camp) net.pave(camp.lanes), tilesOf(camp.plot!.land).forEach(hold);
    return camp;
  }
  const own = posts(net, patches, patch, end, sizes);
  if (!own.length) return null;
  const ground = own.flatMap((b) => patches.around(patch.need, middle(b)));
  own.forEach((b) => tilesOf(b).forEach(hold));
  const lanes = spurs(own.map(tilesOf), net.laid, land).flat();
  net.pave(lanes);
  const { hamlet } = sizes, plot = homes ? plotsAlong({ size: hamlet.land, along: along(net, end, NEAR), street: net.isLaid, kept: [], ground: land, worth: (t) => far(t, end), climb: hamlet.climb }).next().value ?? undefined : undefined;
  if (plot) net.pave(plot.lane), tilesOf(plot.land).forEach(hold);
  return { serves: [patch.need.key], ...(plot ? { plot } : {}), posts: own, lanes: [...lanes, ...plot?.lane ?? []], ground };
}

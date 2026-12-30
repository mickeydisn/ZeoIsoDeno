/** Closing a copy of the grown tiles: the walls and fences shown round what was grown (grow.ts). Pure. */
import { createRng } from "../../../core/rng.ts";
import { tileLayer } from "../config/model.ts";
import { runClosePhase } from "../generate/closePhase.ts";
import { SIGN } from "./blocks.ts";
import {
  at,
  type Ground,
  isHouse,
  type Kit,
  layerOfTile,
  mix,
  real,
  restore,
  type Rules,
  type Tile,
  tileOf,
  WORKER,
} from "./kit.ts";

/** Close seeds tried for the shown building; the best one wins. */
const CLOSE_TRIES = 7;

interface Closed {
  tiles: Tile[];
  unresolved: number;
}

/** Closes a copy of the grown tiles: the new tiles only. `drawnAfter`: the layers the close never lays itself. */
function closeOnce(kit: Rules, grown: readonly Tile[], ground: Ground, seed: number): Closed {
  const blockLayers = new Set([...kit.defs.values()].map((d) => tileLayer(d)).filter((l) => l.endsWith(SIGN)).flatMap((l) => [l, l.slice(0, -SIGN.length)]));
  const drawnAfter = (layer: string) => blockLayers.has(layer);
  const ctx = restore(kit, grown, ground, createRng(seed));
  // "Start" tiles are never removed by a repair: what was grown stays as it is.
  runClosePhase(ctx, kit.close, 0);
  const had = new Set(grown.map(at));
  const tiles = [...ctx.grid.cells.values()].filter((c) => real(c) && !had.has(at(c)) && tileLayer(c.conf!.t!) !== WORKER && !drawnAfter(tileLayer(c.conf!.t!))).map(tileOf);
  return { tiles, unresolved: ctx.frontier.size };
}

/** The best of a few closes: whole walls and fences first, open ends only when nothing else closes. */
export function closeBest(kit: Kit, grown: readonly Tile[], ground: Ground, seed: number): Closed {
  let best: Closed | null = null, bestBy = 0;
  const byRoad = (c: Closed) => ground.verge ? c.tiles.filter((t) => isHouse(layerOfTile(kit, t)) && ground.verge!(t.x, t.y)).length : 0;
  for (let i = 0; i < CLOSE_TRIES; i++) {
    // strict draws first; if none was whole, open yard ends, then open fence ends too
    const c = closeOnce(i < 3 || !best!.unresolved ? kit.strict : i < 5 ? kit.looseYard : kit.loose, grown, ground, mix(seed, grown.length, i));
    const by = byRoad(c);
    if (!best || c.unresolved < best.unresolved || (c.unresolved === best.unresolved && (by - bestBy || c.tiles.length - best.tiles.length) < 0)) best = c, bestBy = by;
    if (i >= 3 && !best.unresolved && !bestBy) break;
  }
  return best!;
}

export const closable = (kit: Kit, grown: readonly Tile[], ground: Ground, seed: number) =>
  [0, 1].some((i) => !closeOnce(kit.loose, grown, ground, mix(seed, grown.length, i)).unresolved);

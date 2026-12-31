/**
 * Growing buildings (game/growing/types.ts): what was grown is kept, what closes it is thrown away.
 *
 *   for each unit: a fresh grid gets the grown tiles back through the solver -> one grow phase -> the new tiles are kept
 *                  only if a copy of the building can still be closed (else another draw)
 *   then: the config's close phase on a copy -> `closed`, the tiles to draw ON TOP of `grown`
 *
 * A grown tile is never changed, not even by a repair of the close, so `closed` only adds tiles. Empty (X) tiles
 * are never kept: an empty place stays free for the next growth. The draws depend on the seed and the number of
 * the unit only: two orders give the same building as one. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growing/types.ts";
import { createRng } from "../../../core/rng.ts";
import { pickVariantIndex } from "../assets/pick.ts";
import { tileLayer } from "../config/model.ts";
import type { BuildingConfig } from "../types.ts";
import { researchGrow } from "./research.ts";
import { familyOf } from "./quarters/quarters.ts";
import { shrink } from "./shrink.ts";
import { SIGN } from "./blocks.ts";
import { type Yard, yardFence, yardFill, yardGroves, yardPaths } from "./yard.ts";
import {
  at,
  context,
  groundOf,
  kitOf,
  layerOfTile,
  mix,
  PROP,
  type Tile,
  tileOf,
  UNIT_TRIES,
  YARD_TILE,
} from "./kit.ts";
import { closable, closeBest } from "./closing.ts";
import { growUnit, shaped } from "./units.ts";
import { courtStart, frontage, lanes, trees, WAYS, waysPiece } from "./surrounds.ts";

export function grow(config: BuildingConfig, ask: GrowAsk): GrowAnswer {
  const answer = laid(config, ask);
  if (!ask.units[0]?.lamp || (answer.ok && answer.steps.some((t) => t.unit === 1))) return answer;
  // no ground for the lamps beside the unit: it grows without them
  const bare = laid(config, { ...ask, units: ask.units.slice(1) });
  return bare.ok ? { ...bare, steps: bare.steps.map((t) => ({ ...t, unit: 1 })) } : bare;
}

function laid(config: BuildingConfig, ask: GrowAsk): GrowAnswer {
  if (ask.undo) return shrink(config, ask);
  // the research buildings and the homes about a court are laid out by their own rules (research.ts)
  const site = familyOf(config);
  if (site) return researchGrow(site.age, ask, site.family);
  const kit = kitOf(config);
  if (!kit) return { ok: false, why: "config" };
  const roads = new Set(kit.home ? ask.roads ?? [] : []);
  // the lane before the door is free ground, but for a building that starts with its court: its gate is its own
  const ground = groundOf(kit.home && !ask.from ? ask : { ...ask, blocked: [...ask.blocked, ...ask.lane ?? []] });
  if (roads.size) ground.verge = (x, y) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => roads.has(`${x + i},${y + j}`)));
  const names: string[] = ask.from ? [...ask.from.names] : [...kit.defs.keys()];
  let grown: Tile[] = ask.from ? ask.from.grown.map(([x, y, n, turn]) => ({ x, y, name: names[n], turn })) : [];
  const court = ask.from ? null : courtStart(kit, ground, roads, ask.footprint ?? [], ask.seed);
  if (court) grown = court.grown;
  if (!ask.from && !court) {
    // the lane counts for a building that starts as a house
    const ground2 = groundOf({ ...ask, blocked: [...ask.blocked, ...ask.lane ?? []] });
    for (let attempt = 0; attempt < UNIT_TRIES * 2 && !grown.length; attempt++) {
      const ctx = context(kit, ground2, createRng(mix(ask.seed, -1, attempt)));
      const main = ctx.grid.create(0, 0);
      const fits = ctx.solver.compatible(main), starts = kit.starts.filter((c) => c.faceId >= kit.tileset.realCount || fits.has(c.faceId));
      // the door toward the camera: the two front sides of the tile (the tile's door is south at turn 0)
      const front = attempt < UNIT_TRIES ? starts.filter((c) => c.r === 1 || c.r === 2) : starts;
      if (ctx.place(main, front, null, "Start", { phase: 0, step: 0 }) && closable(kit, [tileOf(main)], ground2, ask.seed)) grown = [tileOf(main)];
    }
    if (!grown.length) return { ok: false, why: "no_room" };
  }

  const encode = (t: Tile): GrowCell => {
    let i = names.indexOf(t.name);
    if (i < 0) i = names.push(t.name) - 1;
    const def = kit.defs.get(t.name);
    return [t.x, t.y, i, t.turn, def ? pickVariantIndex(def, { seed: ask.seed, x: t.x, y: t.y }) : -1];
  };
  const kept: GrowCell[] = ask.from ? [...ask.from.grown] : grown.map(encode);
  const steps: { cell: GrowCell; unit: number }[] = [];
  // a yard built up freely (yard.ts): what may be done is judged from what stands now
  const yard: Yard | null = kit.gap !== undefined
    ? { gap: kit.gap, isBlocked: ground.isBlocked, reach: ask.reach, seed: ask.seed, layerOf: (t) => kit.defs.has(t.name) ? layerOfTile(kit, t) : "", parts: new Set([...kit.blocks.keys(), ...kit.singles]) }
    : null;
  const done = ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0;
  // a tree or a path is no reason to build elsewhere
  const covered = ask.from?.closed?.filter((c) => names[c[2]] !== PROP && names[c[2]] !== kit.lane).map(([x, y]) => `${x},${y}`);
  ask.units.forEach((unit, i) => {
    const shown = covered ? new Set([...grown.map(at), ...covered]) : null;
    const added = unit.way ? waysPiece(kit, grown, ask, ground, unit, done + i) : growUnit(kit, grown, unit, ground, ask.seed, done + i, shown, yard);
    grown = [...grown, ...added];
    for (const t of added) {
      const cell = encode(t);
      kept.push(cell);
      steps.push({ cell, unit: i });
    }
  });
  if (ask.from && ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  // a free yard is not closed by the solver: its paths, its trees and the shapes of its blocks
  const closed = yard ? { tiles: [], unresolved: 0 } : closeBest(kit, grown, ground, ask.seed);
  const paths = yard ? yardPaths(yard, grown).map((t) => ({ ...t, name: kit.lane! })) : kit.lane ? lanes(kit, grown, closed.tiles, ground) : [];
  const groves = yard && kit.defs.has(YARD_TILE)
    ? yardGroves(yard, grown, paths, ask.seed).map((c) => ({ ...c, name: YARD_TILE, turn: (mix(ask.seed, c.x, c.y) >>> 3) & 3 }))
    : [];
  const fill = yard && kit.defs.has(YARD_TILE)
    ? yardFill(yard, grown, [...paths, ...groves]).map((c) => ({ ...c, name: YARD_TILE, turn: (mix(ask.seed, c.y, c.x) >>> 3) & 3 }))
    : [];
  // a graph with a fence: round the free yard, its ground taken in and its gates on the ways and the road
  const ring = yard && kit.defs.has("FenceWall") ? yardFence(yard, grown, [...groves, ...fill], paths, (x, y) => !!ask.roads?.includes(`${x},${y}`)) : null;
  const fenced = new Set((ring?.fence ?? []).map(at));
  const trod = [
    ...[...paths, ...groves, ...fill].filter((t) => !fenced.has(at(t))),
    ...(ring?.ground ?? []).map((c) => ({ ...c, name: YARD_TILE, turn: (mix(ask.seed, c.y, c.x) >>> 3) & 3 })),
    ...ring?.fence ?? [],
  ];
  const onPath = new Set(trod.map(at));
  const shownNow = [...closed.tiles.filter((t) => !onPath.has(at(t))), ...trod];
  const front = frontage(kit, grown);
  // the lane before the gate is kept free by the rules: a tree there would refuse the start of a new building
  const [gx, gy] = front ? WAYS[front.gate] : [0, 0], inLane = (x: number, y: number) => x * gx + y * gy > 0 && !(x * gy) && !(y * gx);
  const around = (kit.defs.has(PROP) ? trees([...grown, ...shownNow], ground, ask.seed) : []).filter((t) => !inLane(t.x, t.y));
  const signed = new Set((ask.from?.closed ?? []).filter((c) => names[c[2]] && kit.defs.get(names[c[2]]) && tileLayer(kit.defs.get(names[c[2]])!).endsWith(SIGN)).map(([x, y]) => `${x},${y}`));
  return { ok: true, names, grown: kept, closed: [...shownNow, ...around, ...shaped(kit, grown, signed), ...front?.tiles ?? []].map(encode), steps, unresolved: closed.unresolved, ...(!ask.from && front ? { gate: front.gate } : {}) };
}

/**
 * The finished viaduct as things to draw, tile by tile, so that a train passes over it and a boat under it; and the tiles
 * of the bridges that go on from it, which wear the same arches (pictures: apps/game-3d/tools/isoLife/archRows.ts). Pure.
 */
import type { SceneSprite } from "../../../../../iso-game/protocol/scene.ts";
import type { GameState, Placed } from "../../../../../libs/engine/game/types.ts";
import { deckAlongX, deckTiles, openViaducts, viaductState } from "../../../../../libs/engine/game/viaduct.ts";
import { VIADUCT_FEET, VIADUCT_UP } from "../../../../../libs/engine/generator/voxelBuilding/placeable/isoViaduct.ts";
import { boxOf, turnDir } from "./marks.ts";
import { DECK_BACK } from "./network/decks.ts";
import { key } from "./network/geo.ts";

/** The heights that have a picture. */
const LOW = 3, HIGH = 9, SIDE = 5;
export const archLabel = (k: number, up: number): string => `bridge_arches_${k}_up${Math.max(LOW, Math.min(HIGH, up))}`;

/** Its spans, a stop at each end where no rail goes on, and what stands at its foot. */
export function viaductThings(s: GameState, p: Placed): SceneSprite[] {
  const alongX = deckAlongX(p), dir = alongX ? "NE" : "NW", tiles = deckTiles(p), { joined } = viaductState(s, p), id = `bld-${p.id}`, box = boxOf(p.cells);
  const deck = s.decks?.[key(tiles[2].x, tiles[2].y)];
  // over the water the ground is lower: the span stays where it is
  const lift = (x: number, y: number) => deck === undefined ? 0 : deck - VIADUCT_UP - (s.canals?.[key(x, y)] ?? p.over?.[key(x, y)] ?? deck - VIADUCT_UP);
  const one = (name: string, label: string, x: number, y: number, to: SceneSprite["dir"], behind: number): SceneSprite =>
    ({ kind: "sprite", id: `${id}:${name}`, label, x, y, w: 1, h: 1, dir: to, clear: true, ...(behind ? { behind } : {}), ...(lift(x, y) ? { lift: lift(x, y) } : {}) });
  const quarter = ((p.r % 4) + 4) % 4, middle = (SIDE - 1) / 2;
  const turned = (x: number, y: number): [number, number] => {
    let [a, b] = [x - middle, y - middle];
    for (let i = 0; i < quarter; i++) [a, b] = [-b, a];
    return [box.x + a + middle, box.y + b + middle];
  };
  return [
    ...tiles.map((t, k) => one(`span${k}`, archLabel(k, VIADUCT_UP), t.x, t.y, dir, DECK_BACK)),
    ...(joined[1] ? [] : [one("stop1", "bridge_arches_stop", tiles[4].x, tiles[4].y, dir, DECK_BACK - 0.1)]),
    ...(joined[0] ? [] : [one("stop0", "bridge_arches_stop", tiles[0].x, tiles[0].y, alongX ? "SW" : "SE", DECK_BACK - 0.1)]),
    // nobody lives on the river
    ...Object.entries(VIADUCT_FEET).filter(([, at]) => p.over?.[key(...turned(at.x, at.y))] === undefined).map(([name, at]) => one(name, `viaduct_${name}`, ...turned(at.x, at.y), turnDir(p.r, SIDE, SIDE), 0)),
  ];
}

/** The tiles of the rail bridges that go straight on from a viaduct, at its height: which of its five spans each one is. */
export function archTiles(s: Pick<GameState, "paths" | "placed" | "decks" | "bridges">): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of openViaducts(s)) {
    const tiles = deckTiles(p), [dx, dy] = deckAlongX(p) ? [1, 0] : [0, 1], deck = s.decks![key(tiles[2].x, tiles[2].y)];
    for (const way of [1, -1]) {
      const from = tiles[way > 0 ? SIDE - 1 : 0];
      for (let n = 1; n < 200; n++) {
        const k = key(from.x + dx * way * n, from.y + dy * way * n);
        if (s.decks![k] !== deck || !s.bridges[k] || !/rail$/.test(String(s.paths[k]))) break;
        out.set(k, way > 0 ? (n - 1) % SIDE : (SIDE - n % SIDE) % SIDE);
      }
    }
  }
  return out;
}

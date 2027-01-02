/**
 * A building of Iso game 2 on a map: decor only, one picture standing on w x h tiles. It is kept as one item on the
 * tile of its smallest x and y (the front one, so the floors of the others are painted before it), with its size
 * in `b`: the world format does not change.
 */
import type { MapStore } from "@iso-engine/map/store.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { cmd } from "@iso-engine/map/actions/builder/cmd.ts";

/** The longest side a building can have. */
export const MAX_SIDE = 5;
const TURNS = ["NE", "NW", "SW", "SE"] as const;

/** The side shown for a turn: a footprint that is not square only makes half turns (its tiles stay). */
export const iso2Dir = (turn: number, w: number, h: number) => TURNS[(((turn % 4) + 4) % 4) & (w === h ? 3 : 2)];

export interface Iso2Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

const cells = ({ x, y, w, h }: Iso2Spot) => Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }));

/** The building covering a tile, if one does. */
export function iso2At(map: MapStore, x: number, y: number): Iso2Spot | undefined {
  for (let dy = 0; dy < MAX_SIDE; dy++) {
    for (let dx = 0; dx < MAX_SIDE; dx++) {
      for (const item of map.getTile(x - dx, y - dy).items) {
        const b = (item as { b?: [number, number] }).b;
        if (b && dx < b[0] && dy < b[1]) return { x: x - dx, y: y - dy, w: b[0], h: b[1] };
      }
    }
  }
}

/**
 * Puts it with its front tile at `spot`; the ground becomes flat at that tile's level. False: a building is there
 * (one of these, or a fixed tile such as those of the other buildings).
 */
export function placeIso2(map: MapStore, actions: MapActions, spot: Iso2Spot, label: string, turn: number): boolean {
  const all = cells(spot);
  if (all.some((c) => map.getTile(c.x, c.y).isFrise || iso2At(map, c.x, c.y))) return false;
  const lvl = map.getTile(spot.x, spot.y).lvl;
  for (const c of all) {
    actions.doAction(cmd.clearItem(c));
    actions.doAction(cmd.lvlSet({ ...c, lvl }));
    actions.doAction(cmd.setBlocked({ ...c, isBlock: true }));
    actions.doAction(cmd.setFrise({ ...c, isFrise: true }));
  }
  actions.doAction(cmd.itemAddKey({ x: spot.x, y: spot.y, assetKey: `${label}_${iso2Dir(turn, spot.w, spot.h)}`, b: [spot.w, spot.h] }));
  return true;
}

/** Takes away the whole building covering the tile; its ground stays flat and becomes free. */
export function removeIso2(map: MapStore, actions: MapActions, x: number, y: number): boolean {
  const spot = iso2At(map, x, y);
  if (!spot) return false;
  for (const c of cells(spot)) {
    // freed first: a fixed tile keeps its items
    actions.doAction(cmd.setFrise({ ...c, isFrise: false }));
    actions.doAction(cmd.setBlocked({ ...c, isBlock: false }));
    actions.doAction(cmd.clearItem(c));
  }
  return true;
}

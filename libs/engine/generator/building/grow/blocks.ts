/**
 * Parts that grow as blocks (grow.ts). A graph opts a layer in by having the layer `<layer>Sign`.
 *
 * What is grown is only WHERE the part stands: each cell keeps the layer's four-sides-out tile. The shape of the block
 * (corners, walls, inner corners, inside, the signed corner) is chosen anew after each growth from the cells beside,
 * and drawn on top with the closed tiles: so a block may grow without a kept tile ever changing.
 *
 *   first unit of a part: a 2x2 block. Each further one: two more tiles along a side, so that every tile stays in a
 *   2x2 square (no arm one tile wide); no room beside: another 2x2 block. Pure.
 */
import { expandRotations } from "../generate/faces.ts";
import type { TileDef } from "../types.ts";
import { NESW } from "../../../core/sides.ts";

export const SIGN = "Sign";
/** A block of this many tiles (four units) may carry a second sign. */
const LONG = 10;

export interface Spot {
  x: number;
  y: number;
}
export interface Placed extends Spot {
  name: string;
  turn: number;
}

/** N, E, S, W. */
const SIDES: readonly [number, number][] = NESW;
/** Between side d and the next one. */
const DIAGONALS: readonly [number, number][] = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const key = (x: number, y: number) => `${x},${y}`;
const spot = (k: string): Spot => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};

/** The cells side by side, as separate blocks. */
export function blocksOf(cells: ReadonlySet<string>): Set<string>[] {
  const seen = new Set<string>(), out: Set<string>[] = [];
  for (const start of cells) {
    if (seen.has(start)) continue;
    const block = new Set([start]);
    for (const k of block) {
      const { x, y } = spot(k);
      for (const [dx, dy] of SIDES) if (cells.has(key(x + dx, y + dy))) block.add(key(x + dx, y + dy));
    }
    for (const k of block) seen.add(k);
    out.push(block);
  }
  return out;
}

/** The 2x2 square whose lowest corner is (x, y). */
const square = (x: number, y: number) => [key(x, y), key(x + 1, y), key(x, y + 1), key(x + 1, y + 1)];

export interface BlockRoom {
  /** The cells of this part. */
  own: ReadonlySet<string>;
  /** May a tile of this part go on this free place, as part of `block` (null: a new one)? */
  free: (x: number, y: number, block: ReadonlySet<string> | null) => boolean;
  /** Tiles a block holds at most (none: as it comes). */
  most?: number;
  /** How good a set of new cells is. */
  worth: (added: Spot[], block: ReadonlySet<string> | null) => number;
}

/** The cells one unit adds: beside a block of its part when it can, else a new block. Best first. */
export function blockMoves({ own, free, worth, most = Infinity }: BlockRoom, around: readonly [number, number][]): Spot[][] {
  const extend: { cells: Spot[]; v: number }[] = [], fresh: { cells: Spot[]; v: number }[] = [];
  const blocks = blocksOf(own);
  /** Free, and beside no other block of this part than `block` (two blocks do not run into one). */
  const fits = (k: string, block: Set<string> | null) => {
    const { x, y } = spot(k);
    return !own.has(k) && free(x, y, block) && SIDES.every(([dx, dy]) => !own.has(key(x + dx, y + dy)) || !!block?.has(key(x + dx, y + dy)));
  };
  for (const block of blocks) {
    const seen = new Set<string>();
    // every square that holds two cells of the block: the two others are what a unit adds; a lone tile: three
    for (const k of block) {
      const { x, y } = spot(k);
      for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
        const add = square(x + dx, y + dy).filter((c) => !block.has(c));
        if (add.length !== (block.size === 1 ? 3 : 2) || block.size + add.length > most || seen.has(add.join()) || !add.every((c) => fits(c, block))) continue;
        seen.add(add.join());
        const cells = add.map(spot);
        extend.push({ cells, v: worth(cells, block) });
      }
    }
  }
  if (!extend.length) {
    for (const [x, y] of around) {
      const add = square(x, y);
      if (!add.every((c) => fits(c, null))) continue;
      const cells = add.map(spot);
      fresh.push({ cells, v: worth(cells, null) });
    }
  }
  return [...extend, ...fresh].sort((a, b) => b.v - a.v).map((m) => m.cells);
}

/** What a tile looks like once turned: the sides that are outside, or for none the notch between two sides. */
function shapeOf(face: readonly (string | null)[]): string {
  const out = [0, 1, 2, 3].filter((s) => face[s]?.includes("_out"));
  if (out.length) return out.join("");
  const turning = [0, 1, 2, 3].find((s) => !face[s]?.endsWith("_eq") && !face[(s + 1) % 4]?.endsWith("_eq"));
  return turning === undefined ? "in" : `notch${turning}`;
}

/** The tiles of one layer by shape: `shape -> (name, turn)`. */
export function shapesOf(tiles: readonly TileDef[]): Map<string, { name: string; turn: number }> {
  const out = new Map<string, { name: string; turn: number }>();
  for (const def of tiles) {
    expandRotations([def]).slice(0, 4).forEach((conf, turn) => {
      const shape = shapeOf(conf.face);
      if (!out.has(shape)) out.set(shape, { name: def.name!, turn });
    });
  }
  return out;
}

/** The sides of (x, y) with no cell of the block, as `shapeOf` names them. */
export function shapeAt(block: ReadonlySet<string>, x: number, y: number): string {
  const out = [0, 1, 2, 3].filter((s) => !block.has(key(x + SIDES[s][0], y + SIDES[s][1])));
  if (out.length) return out.join("");
  const notch = [0, 1, 2, 3].find((d) => !block.has(key(x + DIAGONALS[d][0], y + DIAGONALS[d][1])));
  return notch === undefined ? "in" : `notch${notch}`;
}

/** The corner the camera looks at: outside on the north and on the west. */
const FRONT = "03";

/**
 * The tiles to draw over the cells of one part. `kept`: where its signs stood; `parts`: the cells of every part, so
 * that a sign is not put behind another block.
 */
export function drawBlocks(
  own: ReadonlySet<string>,
  shapes: Map<string, { name: string; turn: number }>,
  signs: Map<string, { name: string; turn: number }>,
  kept: ReadonlySet<string>,
  parts: ReadonlySet<string>,
): Placed[] {
  const out: Placed[] = [];
  for (const block of blocksOf(own)) {
    // a lone tile is drawn as it was grown
    if (block.size < 2) continue;
    const hidden = (k: string) => {
      const { x, y } = spot(k);
      let n = 0;
      for (let i = 1; i <= 3; i++) for (const c of [key(x - i, y), key(x, y - i), key(x - i, y - i)]) if (parts.has(c) && !block.has(c)) n++;
      return n;
    };
    const corners = [...block].filter((k) => shapeAt(block, spot(k).x, spot(k).y) === FRONT).sort((a, b) =>
      Number(kept.has(b)) - Number(kept.has(a)) || hidden(a) - hidden(b) || spot(a).x + spot(a).y - spot(b).x - spot(b).y || a.localeCompare(b)
    );
    const signed = new Set(corners.slice(0, block.size >= LONG ? 2 : 1));
    for (const k of block) {
      const { x, y } = spot(k);
      const tile = (signed.has(k) ? signs.get(FRONT) : undefined) ?? shapes.get(shapeAt(block, x, y));
      if (tile) out.push({ x, y, ...tile });
    }
  }
  return out;
}

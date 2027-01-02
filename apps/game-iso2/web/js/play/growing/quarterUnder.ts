/**
 * Which quarter is under the mouse: the one function of the hover (its white cover) and of the click (pointing.ts).
 * A quarter is a growing building with its parts: blocks, roofs, courts, plazas and its own paths. Streets outside are not.
 */
import { growsOf } from "../../../../../../libs/engine/game/growing/lookup.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { LayoutTile } from "../../../../../../libs/engine/generator/building/villageLayout.ts";

/** The tiles of each quarter, counted again only when what is placed changes. */
export class QuarterIndex {
  private seen: unknown[] = [];
  private byTile = new Map<string, number>();
  private byId = new Map<number, Point[]>();
  /** Goes up each time the tiles are counted again. */
  version = 0;

  update(s: GameState, rules: Rules): this {
    // a growth replaces the cells of a building (growing.ts setCells): their identity says enough
    if (s.placed.length === this.seen.length && s.placed.every((p, i) => p.cells === this.seen[i])) return this;
    this.seen = s.placed.map((p) => p.cells);
    this.byTile.clear(), this.byId.clear();
    for (const p of s.placed) {
      const id = p.part ? p.part.of : growsOf(rules, p) ? p.id : null;
      if (id === null) continue;
      const cells = this.byId.get(id) ?? [];
      this.byId.set(id, cells);
      for (const c of p.cells) {
        const k = tileKey(c.x, c.y);
        if (!this.byTile.has(k)) this.byTile.set(k, id), cells.push(c);
      }
    }
    this.version++;
    return this;
  }

  at(x: number, y: number): number | null {
    return this.byTile.get(tileKey(x, y)) ?? null;
  }

  cells(id: number): readonly Point[] {
    return this.byId.get(id) ?? [];
  }
}

/** Px at zoom 1: the height of one floor of pictures, and the highest roof looked for. */
const FLOOR = 56, HIGHEST = 160, STEP = 8;

/**
 * The quarter under a px of the canvas, and its tile there. A wall or a roof drawn over that px answers first (the one
 * in front), else the ground. `tiles`: the drawn tiles of a quarter. A tool in hand: none, the mouse is the tool's.
 */
export function quarterUnder(
  index: QuarterIndex,
  tileUnder: (sx: number, sy: number) => Point | null,
  tiles: (id: number) => readonly LayoutTile[],
  zoom: number,
  sx: number,
  sy: number,
  tool = false,
): { id: number; tile: Point } | null {
  if (tool) return null;
  for (let up = HIGHEST; up > 0; up -= STEP) {
    const tile = tileUnder(sx, sy + up * zoom), id = tile && index.at(tile.x, tile.y);
    if (!tile || id === null) continue;
    const t = tiles(id).find((t) => t.x === tile.x && t.y === tile.y);
    if (t?.solid === "house" && up <= FLOOR + Math.max(0, ...t.items.map((i) => i.up ?? 0))) return { id, tile };
  }
  const tile = tileUnder(sx, sy), id = tile && index.at(tile.x, tile.y);
  return tile && id !== null ? { id, tile } : null;
}

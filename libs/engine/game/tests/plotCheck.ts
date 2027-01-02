/** The invariants of the relief under a building, checked on a plot. */
import { assert, assertEquals } from "@std/assert";
import { type GradeLand, MAX_CUT } from "../land/gradeTypes.ts";
import { allowedGap, MAX_WALL, type Plot } from "../land/plot.ts";
import type { Point } from "../types.ts";

export function checkPlot(cells: Point[], land: GradeLand, p: Plot): void {
  const k = (c: Point) => `${c.x},${c.y}`, own = new Set(cells.map(k)), to = new Map(p.change.map((c) => [k(c), c.to]));
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
  const allowed = allowedGap(1 + Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)));
  assertEquals(p.allowed, allowed);
  if (p.refused) return void assertEquals(p.change, []);
  assert(p.gap <= allowed, `a gap of ${p.gap} accepted`);
  assertEquals(to.size, p.change.length, "a tile moved twice");
  // one level under the whole footprint
  for (const c of cells) assertEquals(to.get(k(c)) ?? land.level(c.x, c.y), p.level);
  for (const c of p.change) {
    assert(!land.water(c.x, c.y) || own.has(k(c)), `water moved at ${k(c)}`);
    assert(!land.built(c.x, c.y) && !land.line(c.x, c.y), `a building or a line moved at ${k(c)}`);
    assertEquals(c.from, land.level(c.x, c.y));
    assert(c.to !== c.from && Math.abs(c.to - c.from) <= MAX_CUT);
  }
  for (const w of p.walls) assert(w.height >= 2);
  // beside the footprint, a building or a line is within a wall's height
  for (const c of cells) {
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (!own.has(k(n)) && !land.water(n.x, n.y) && (land.built(n.x, n.y) || land.line(n.x, n.y))) assert(Math.abs(land.level(n.x, n.y) - p.level) <= MAX_WALL);
    }
  }
}

/** The invariants of the relief contract, checked on a graded line. */
import { assert, assertEquals } from "@std/assert";
import { type Grade, type GradeLand, isRail, MAX_CUT, PATH_STEP, type Ramp } from "../land/gradeTypes.ts";
import type { PathKind, Point } from "../types.ts";

const STEP = { NE: [1, 0], NW: [0, 1], SW: [-1, 0], SE: [0, -1] } as const;

/** The height of a rail where one enters and leaves cell i of the line. */
function ends(cells: Point[], level: number, i: number, ramp: Ramp | undefined): [number, number] {
  if (!ramp) return [level, level];
  const j = i + 1 < cells.length ? i : i - 1, [ux, uy] = STEP[ramp.up];
  const climbs = (cells[j + 1].x - cells[j].x) === ux && (cells[j + 1].y - cells[j].y) === uy;
  const [a, b] = ramp.half === "low" ? [level, level + 0.5] : [level + 0.5, level + 1];
  return climbs ? [a, b] : [b, a];
}

export function checkGrade(kind: PathKind, cells: Point[], land: GradeLand, g: Grade): void {
  assertEquals(g.levels.length, cells.length);
  const rampAt = new Map(g.ramps.map((r) => [`${r.x},${r.y}`, r]));
  const laid = (i: number): Ramp | undefined => {
    const c = cells[i], held = land.line(c.x, c.y)?.ramp;
    return rampAt.get(`${c.x},${c.y}`) ?? (held ? { ...c, ...held } : undefined);
  };
  for (const c of g.change) {
    assert(!land.built(c.x, c.y), `moved under a building at ${c.x},${c.y}`);
    assert(!land.water(c.x, c.y), `water moved at ${c.x},${c.y}`);
    // at the ends of a low bridge the ways follow its deck, however deep the cut
    assert(g.banks || !land.line(c.x, c.y), `another line moved at ${c.x},${c.y}`);
    assertEquals(c.from, land.level(c.x, c.y));
    assert(c.to !== c.from && (g.banks || Math.abs(c.to - c.from) <= MAX_CUT));
  }
  assert(isRail(kind) || !g.ramps.length, "a ramp on a path");
  cells.forEach((c, i) => {
    if (i) {
      const before = ends(cells, g.levels[i - 1], i - 1, laid(i - 1))[1], here = ends(cells, g.levels[i], i, laid(i))[0];
      if (isRail(kind)) assertEquals(here, before, `rail broken at ${c.x},${c.y}`);
      else {
        // a step of two only where something cannot be graded: a line, water, a bridge, or beside a building or a line
        // or where the land is so steep that the deepest cut does not ease it
        const deepest = g.levels.some((v, j) => Math.abs(v - land.level(cells[j].x, cells[j].y)) >= MAX_CUT);
        const stuck = deepest || [cells[i - 1], c].some((t) => land.water(t.x, t.y) || g.bridges.some((b) => b.x === t.x && b.y === t.y) || [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) => land.built(t.x + dx, t.y + dy) || !!land.line(t.x + dx, t.y + dy)));
        const step = Math.abs(g.levels[i] - g.levels[i - 1]);
        assert(step <= (stuck ? PATH_STEP : 1), `step of ${step} at ${c.x},${c.y}`);
      }
    }
    if (!rampAt.has(`${c.x},${c.y}`) || land.line(c.x, c.y)) return;
    // a ramp: on a straight run, never on water, never beside another rail
    assert(i > 0 && i < cells.length - 1, "a ramp at the end of a line");
    const a = cells[i - 1], b = cells[i + 1];
    assert(a.x + b.x === 2 * c.x && a.y + b.y === 2 * c.y, `a ramp in a curve at ${c.x},${c.y}`);
    assert(!land.water(c.x, c.y));
    const half = rampAt.get(`${c.x},${c.y}`)!.half, [dx, dy] = STEP[rampAt.get(`${c.x},${c.y}`)!.up], side = half === "low" ? 1 : -1;
    const other = rampAt.get(`${c.x + dx * side},${c.y + dy * side}`);
    assert(other && other.half !== half && other.up === rampAt.get(`${c.x},${c.y}`)!.up, `half a ramp at ${c.x},${c.y}`);
  });
  // a line on the land, laid as graded: the level of its cells is the one announced
  const moved = new Map(g.change.map((c) => [`${c.x},${c.y}`, c.to]));
  const bridged = new Set(g.bridges.map((b) => `${b.x},${b.y}`));
  cells.forEach((c, i) => {
    // on a bridge the level is its deck's, over a ground that stays
    if (!bridged.has(`${c.x},${c.y}`) && !(g.banks && land.water(c.x, c.y))) assertEquals(moved.get(`${c.x},${c.y}`) ?? land.level(c.x, c.y), g.levels[i]);
  });
}

/** The huts of age 1 on the tiles of a house two wide: they stay in their cells and meet along the edges of a group. */
import { assert } from "@std/assert";
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import { SLIM_CELL_COUNT, slimShape } from "../kits/houses/blockCells.ts";
import { HOMES1_SLIM, homes1Slim } from "../kits/homes/homes1Slim.ts";

const draw = (kind: string, cell: number): Primitive[] => homes1Slim.generate({ ...homes1Slim.defaults, kind, cell }, slimShape(cell, "H"), { seed: 3 + cell, envModels: {} });
/** The top of the hulls above (x, y); the bodies are hulls, what lies on them is not. */
function top(hulls: HullPrim[], x: number, y: number): number {
  let best = 0;
  for (const h of hulls) {
    let lo = -Infinity, hi = Infinity, inside = true;
    for (const [a, b, c, d] of h.planes) {
      const rest = d - a * x - b * y;
      if (c > 1e-9) hi = Math.min(hi, rest / c);
      else if (c < -1e-9) lo = Math.max(lo, rest / c);
      else inside &&= rest >= -1e-9;
    }
    if (inside && lo <= hi) best = Math.max(best, hi);
  }
  return best;
}
const on = (s: number, u: number): [number, number] => ([[u, -0.4999], [0.4999, u], [-u, 0.4999], [-0.4999, -u]] as [number, number][])[s];

Deno.test("huts of age 1: the bodies meet along every edge two tiles of a group may share", () => {
  const seen = new Map<string, { from: string; heights: number[] }>();
  for (const [kind, { group }] of Object.entries(HOMES1_SLIM)) {
    for (let cell = 0; cell < SLIM_CELL_COUNT; cell++) {
      const shape = slimShape(cell, "H"), hulls = draw(kind, cell).filter((p): p is HullPrim => p.shape === "hull");
      const free = (s: number) => shape.sides[s] !== "along";
      for (let s = 0; s < 4; s++) {
        if (free(s)) continue;
        // the free side of the edge first; an edge along the axis has none
        const start = free((s + 3) % 4) || shape.notches.includes((s + 3) % 4), end = free((s + 1) % 4) || shape.notches.includes(s);
        const heights = [0.03, 0.13, 0.27, 0.41, 0.53, 0.67, 0.79, 0.91, 0.97].map((t) => top(hulls, ...on(s, end ? 0.5 - t : t - 0.5)));
        const id = `${group} ${start || end ? "across" : "axis"}`, from = `${kind} cell ${cell} side ${s}`, other = seen.get(id);
        if (!other) seen.set(id, { from, heights });
        else heights.forEach((h, i) => assert(Math.abs(h - other.heights[i]) < 0.06, `${from} at ${i}: ${h}, ${other.from}: ${other.heights[i]}`));
      }
    }
  }
  assert(seen.size === 6, `${seen.size} sections`);
});

Deno.test("huts of age 1: every tile stays in its cell, but the tip of the head", () => {
  for (const kind of Object.keys(HOMES1_SLIM)) {
    for (let cell = 0; cell < SLIM_CELL_COUNT; cell++) {
      const { sides } = slimShape(cell, "H"), room = sides.map((s) => s === "along" ? 0.56 : 0.64);
      for (const f of modelFaces(draw(kind, cell))) {
        // what crowns a great hut stands on the point its four tiles share
        const crown = cell === 0 && f.pts.every(([x, y]) => Math.hypot(x - 0.5, y - 0.5) < 0.56);
        for (const [x, y, z] of f.pts) assert(crown || (-y <= room[0] && x <= room[1] && y <= room[2] && -x <= room[3] && z > -0.1), `${kind} cell ${cell} ${f.role}: ${[x, y, z]}`);
      }
    }
  }
});

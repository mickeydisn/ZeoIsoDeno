/** The roofs of the houses two tiles wide meet: the same heights along every edge two tiles of one roof group may share, whatever covers them. */
import { assert } from "@std/assert";
import type { HullPrim } from "../../../asset/voxelEnv/types.ts";
import { SLIM_CELL_COUNT, slimShape } from "../kits/houses/blockCells.ts";
import { atelier2, atelier3, ATELIER2_TRADES, ATELIER3_TRADES } from "../kits/houses/atelierHouses.ts";
import { farmHouses } from "../kits/farm/farmHouses.ts";
import { harvestHouses } from "../kits/harvest/harvestHouses.ts";
import { STORE_TRADES, type StoreAge, STOREHOUSES } from "../kits/stores/storeHouses.ts";
import { ROOF_OF } from "../kits/houses/slimHouse.ts";
import { roofTile, slopeHulls } from "../kits/houses/slimRoofs.ts";

const FARM = ["kitchen", "smokehouse", "henhouse", "stable", "goat", "sheep", "reaper", "sower", "nursery"];
/** The harvest and farm trades whose houses end in a gable (a workshop says it itself). */
const GABLED = ["stable", "flaxpicker", "lumber", "hunter", "trapper", "smokehouse", "goat", "sower"];
const TRADES = [...FARM, "lumber", "stonepicker", "fibrepicker", "rootpicker", "hunter", "trapper", "flaxpicker"];

/** The top of the hulls above (x, y). */
function top(hulls: HullPrim[], x: number, y: number): number {
  let best = -Infinity;
  for (const h of hulls) {
    let lo = -Infinity, hi = Infinity, inside = true;
    for (const [a, b, c, d] of h.planes) {
      const rest = d - a * x - b * y;
      if (c > 0) hi = Math.min(hi, rest / c);
      else if (c < 0) lo = Math.max(lo, rest / c);
      else inside &&= rest >= -1e-9;
    }
    if (inside && lo <= hi) best = Math.max(best, hi + (h.pos?.[2] ?? 0));
  }
  return best;
}

/** The point of side `s` at `t` of it, clockwise. */
const on = (s: number, t: number): [number, number] => {
  const u = t - 0.5, e = 0.5 - 1e-7;
  return ([[u, -e], [e, u], [-u, e], [-e, -u]] as [number, number][])[s];
};
const AT = [0.02, 0.25, 0.5, 0.75, 0.98];

/** Kind, its archetype and its roof group. */
const HOUSES = [
  ...TRADES.map((kind) => ({ kind, arch: FARM.includes(kind) ? farmHouses : harvestHouses, group: ROOF_OF[kind], gable: GABLED.includes(kind) })),
  ...Object.values(ATELIER2_TRADES).map((t) => ({ kind: t.kind, arch: atelier2, group: t.group, gable: t.own?.end === "gable" })),
  ...Object.values(ATELIER3_TRADES).map((t) => ({ kind: t.kind, arch: atelier3, group: t.group, gable: t.own?.end === "gable" })),
  ...([1, 2, 3, 4, 6] as StoreAge[]).flatMap((age) => STORE_TRADES[age].map((t) => ({ kind: t.kind, arch: STOREHOUSES[age], group: t.roof, gable: t.end === "gable" }))),
];

Deno.test("houses two wide: roof heights meet along the shared edges of a roof group", () => {
  const seen = new Map<string, { from: string; heights: number[] }>();
  let edges = 0;
  for (const { kind, arch, group, gable } of HOUSES) {
    for (let cell = 0; cell < SLIM_CELL_COUNT; cell++) {
      const shape = slimShape(cell, "H");
      const params = { ...arch.defaults, kind: kind === "sower" ? "reaper" : kind, scythe: kind !== "sower", album: true, cell };
      // the slopes of the group's section, and its lantern (whose hulls are open to z = 9): what a trade lays on them is its own
      const section = slopeHulls(roofTile(shape, group, cell < 4 && gable), "").map((h) => JSON.stringify(h.planes));
      const all = arch.generate(params, shape, { seed: cell + 3 } as never).filter((p): p is HullPrim => p.shape === "hull");
      const slopes = all.filter((h) => section.includes(JSON.stringify(h.planes)));
      assert(slopes.length >= section.length, `${kind} cell ${cell}: another section than its group's`);
      const hulls = [...slopes, ...all.filter((h) => h.planes.some(([x, y, c, d]) => !x && !y && c === 1 && d === 9))];
      for (let s = 0; s < 4; s++) {
        if (shape.sides[s] !== "along") continue;
        // where the outline is on this side: at its start, at its end, or nowhere (the side under the ridge)
        const start = shape.sides[(s + 3) % 4] !== "along" || shape.notches.includes((s + 3) % 4);
        const end = shape.sides[(s + 1) % 4] !== "along" || shape.notches.includes(s);
        const heights = AT.map((t) => top(hulls, ...on(s, end ? 1 - t : t)));
        // the two corners of an end are always of one trade, that may close it with a gable: compared within the trade
        const own = cell < 4 && s === (cell % 2 ? 3 : 1);
        const id = own ? `${group} ${kind} end` : `${group} ${start || end ? "slope" : "ridge"}`, from = `${kind} cell ${cell} side ${s}`;
        assert(heights.every(Number.isFinite), `${from}: no roof`);
        const other = seen.get(id);
        if (!other) seen.set(id, { from, heights });
        else heights.forEach((h, i) => assert(Math.abs(h - other.heights[i]) < 1e-3, `${from} at ${AT[i]}: ${h}, ${other.from}: ${other.heights[i]}`));
        edges++;
      }
    }
  }
  assert(HOUSES.length === TRADES.length + 15 + 12 && seen.size === 40 + HOUSES.length && edges > 600, `${seen.size} profiles, ${edges} edges`);
});

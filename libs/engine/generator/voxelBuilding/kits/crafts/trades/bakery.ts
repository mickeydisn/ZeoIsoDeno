/**
 * The great bakery of age 3 (kind bakery): bread ovens bulging from arches of pale stone, a cream half-timbered storey
 * with wide windows, golden attics on the terrace, a grain silo at the corner, a double chimney, a giant loaf on the front.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, moved, type Rng, sack } from "../../drawing/hameauOutils.ts";
import { turnPrim } from "../../../model/parts.ts";
import { outers } from "../../houses/slimRoofs.ts";
import type { AtelierTrade } from "./walls.ts";
import { arch, bigStack, FLOOR, glazing, groundFloor, jib, marquee, quoins, storey } from "./industry.ts";
import { dyed, saddle } from "./shapes.ts";

const stone = (prims: Primitive[]): Primitive[] => dyed(prims, { cut: "bakeStone", cutTop: "bakeStoneTop" });
const TOP = 1.74;
/** The silo's middle. */
const SILO = -0.2;
/** A bread oven swelling out of its arch: a dome of brick, its mouth on the fire. */
const oven = (): Primitive[] => [
  { shape: "lathe", sides: 12, role: "brickA", pos: [0, -0.5, 0], profile: [[0.3, 0], [0.3, 0.3], [0.24, 0.47], [0.13, 0.58], [0, 0.61]] }, cyl("brickPale", 0.32, 0.05, 0, -0.5, 0.27, 12),
  ...arch(0, 0.05, 0.22, 0.22, "brickPale", -0.805, "wGlow", 6), box("wGlowHi", 0.12, 0.02, 0.07, 0, -0.825, 0.06),
];
const loaves = (x: number, y: number, z: number, rng: Rng): Primitive[] => [-0.17, 0, 0.17].map((d, i) => rock(i % 2 ? "bakery_breadHi" : "bakery_bread", x + d, y, z + 0.05, 0.085, 0.07, 0.065, rng, 0.06, 0));

export const BAKERY: AtelierTrade = {
  kind: "bakery",
  group: "brick3",
  palette: {
    tint_bakery: "#c28a3e", bakery_bread: "#d08a3a", bakery_breadHi: "#efbe72", bakery_crust: "#a9642a", bakeStone: "#c9bd9f", bakeStoneTop: "#e2d8bc", bakeWall: "#f0dfb6", bakeBeam: "#7a4a2a", atticGold: "#d9982f", atticGoldB: "#b97a20", bakeDeck: "#b9a583", bakeDeckB: "#a8946f", siloWood: "#c08a50", siloWoodB: "#a87440",
  },
  goods: () => oven(),
  works: (rng) => [
    // the counter: loaves in rows, sacks of flour at its foot
    box("bakeBeam", 0.7, 0.2, 0.34, -0.08, -0.58, 0), box("siloWood", 0.78, 0.26, 0.05, -0.08, -0.58, 0.34), ...loaves(-0.2, -0.6, 0.39, rng), ...loaves(0.0, -0.66, 0.06, rng).slice(2), rock("bakery_breadHi", 0.16, -0.6, 0.45, 0.13, 0.08, 0.07, rng, 0.06, 0), sack("linen", 0.36, -0.62, 0, 0.26, rng),
  ],
  own: {
    look: { base: "bakeDeck", parapet: ["bakeWall", "bakeStoneTop"], trim: { band: "bakeBeam", gutter: "bakeStoneTop", ridge: "bakeBeam" }, cover: (t) => Array.from({ length: 9 }, (_, i) => box(i % 2 ? "bakeDeckB" : "bakeStone", 0.31, 0.31, 0.012, -0.333 + (i % 3) * 0.333, -0.333 + Math.floor(i / 3) * 0.333, t.z1 + 0.05)) },
    wall: (how) => stone(groundFloor("cut", how === "blank" ? "window" : how, [], how === "blank")),
    // the storey: cream plaster in its timber, a wide window lit between the braces
    upper: () => [
      ...dyed(storey("bakeWall", "bakeBeam", TOP, []), {}), box("bakeBeam", 1.02, 0.09, 0.08, 0, -0.49, FLOOR + 0.02), box("bakeBeam", 1.02, 0.09, 0.08, 0, -0.49, TOP - 0.08),
      ...[-1, 1].flatMap((s) => [rod([s * 0.42, -0.51, FLOOR + 0.1], [s * 0.3, -0.51, TOP - 0.1], 0.03, 0.03, "bakeBeam", 4)]), ...dyed(glazing(0, FLOOR + 0.22, 0.46, 0.42, "bakeStoneTop", -0.53, "wLamp"), { wIron: "bakeBeam" }),
    ],
    open: () => stone(groundFloor("cut", "bay", oven())),
    stall: (rng) => [...stone(groundFloor("cut", "bay")), box("trodden", 0.94, 0.3, 0.02, 0, -0.62, 0), ...BAKERY.works(rng), ...marquee("atticGold")],
    corner: () => [...stone(quoins("cut", "cutTop", FLOOR)), box("bakeBeam", 0.17, 0.17, TOP - FLOOR, -0.48, -0.48, FLOOR)],
    top: (cell, t, rng) => {
      const z = t.z1 + 0.05, out: Primitive[] = [];
      for (const s of outers(t.shape)) out.push(...[-0.36, -0.12, 0.12, 0.36].map((x) => turnPrim(box("bakeBeam", 0.05, 0.13, 0.16, x, -0.5, t.z1 + 0.02), s)));
      if (cell === 7) return out;
      if (cell === 0) {
        // the grain silo: staves hooped with iron on the corner, its golden cone, the hatch and its hoist
        const c = SILO, r = 0.33, h = 0.72;
        out.push(cyl("bakeStoneTop", r + 0.05, 0.1, c, c, z, 14), ...[0, 1, 2, 3].map((i): Primitive => cyl(i % 2 ? "siloWoodB" : "siloWood", r, h / 4, c, c, z + 0.1 + (i * h) / 4, 14)), ...[0.16, 0.36, 0.58].map((d) => cyl("wIron", r + 0.015, 0.04, c, c, z + 0.1 + d, 14)));
        out.push({ shape: "lathe", sides: 14, role: "atticGold", pos: [c, c, z + 0.1 + h], profile: [[r + 0.1, -0.04], [r + 0.1, 0.02], [0.2, 0.28], [0.05, 0.52], [0, 0.54]] }, cyl("atticGoldB", 0.32, 0.04, c, c, z + 0.1 + h + 0.13, 14, 0.29), cyl("atticGoldB", 0.17, 0.04, c, c, z + 0.1 + h + 0.34, 14, 0.145), rock("bakery_breadHi", c, c, z + 0.1 + h + 0.57, 0.07, 0.07, 0.09, rng, 0.05, 1));
        for (const s of [0, 3]) out.push(...moved([box("bakeBeam", 0.26, 0.06, 0.34, 0, -r, z + 0.3), box(s ? "wPit" : "atticGold", 0.17, 0.08, 0.24, 0, -r - 0.005, z + 0.35)].map((p) => turnPrim(p, s)), c, c));
        out.push(...jib(0, 0, 0.62, "linen").map((p) => turnPrim({ ...p, pos: [p.pos![0] + 0.28, p.pos![1], p.pos![2] + z + 0.3] } as Primitive, 3)));
      } else if (cell === 1 || cell === 3) {
        // the double chimney of the ovens
        const at = cell === 1 ? 0.24 : 0.1;
        out.push(box("brickA", 0.56, 0.34, 0.5, 0.1, at, z), box("brickPale", 0.64, 0.42, 0.07, 0.1, at, z + 0.5));
        if (cell === 1) for (const d of [-0.06, 0.26]) out.push(...bigStack(d, at, z + 0.57, 0.62, 0.14, rng, d > 0, 1));
        else for (const d of [-0.04, 0.24]) out.push(cyl("brickPale", 0.08, 0.18, d, at, z + 0.57, 8, 0.065));
      } else {
        // a low attic: golden slopes, its gable to the street
        const w = 0.36, h = 0.22;
        out.push(box("bakeWall", 2 * w, 0.8, h, 0, 0.04, z), saddle("bakeWall", 0, w, -0.36, 0.44, z + h, 0.3), ...[-1, 1].map((s): Primitive => { const k = 0.34 / 0.42; return { shape: "hull", role: "atticGold", pos: [0, 0, z + h - 0.03], planes: [[s * k, 0, 1, 0.4], [-s * k, 0, -1, -0.32], [s * -1, 0, 0, 0], [s, 0, 0, w + 0.08], [0, 1, 0, 0.46], [0, -1, 0, 0.42]] }; }));
        out.push(rod([0, -0.43, z + h + 0.38], [0, 0.46, z + h + 0.38], 0.03, 0.03, "atticGoldB", 5), box("wLamp", 0.24, 0.04, 0.2, 0, -0.355, z + 0.08), ...[-0.12, 0, 0.12].map((x) => box("bakeBeam", 0.03, 0.06, 0.2, x, -0.355, z + 0.08)));
      }
      return out;
    },
    tipAt: [0.5, -0.32],
    // the giant loaf on its stand over the front, its crust slashed
    tip: () => {
      const z = 0.86, out: Primitive[] = [box("bakeStoneTop", 0.7, 0.32, 0.5, 0, 0, 0), box("bakeBeam", 0.8, 0.4, 0.08, 0, 0, 0.5)];
      out.push({ shape: "blob", detail: 2, role: "bakery_bread", jitter: 0.02, seed: 3, pos: [0, 0, z], rot: [0, 0, 0], scale: [0.54, 0.31, 0.31] }, { shape: "blob", detail: 1, role: "bakery_crust", jitter: 0.02, seed: 4, pos: [0, 0, z - 0.05], rot: [0, 0, 0], scale: [0.545, 0.32, 0.26] });
      // the slashes, laid over the top of the crust
      for (const x of [-0.27, 0, 0.27]) {
        const k = Math.sqrt(1 - (x / 0.56) ** 2);
        out.push({ shape: "blob", detail: 1, role: "bakery_breadHi", jitter: 0, seed: 5, pos: [x, 0, z + 0.02], rot: [0, 0, 0.35], scale: [0.07, 0.31 * k, 0.32 * k] });
      }
      return out;
    },
  },
};

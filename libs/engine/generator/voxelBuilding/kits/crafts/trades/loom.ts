/**
 * The weaver's house (kind loom): pale plaster in a blue frame under grey-blue shingles, a great glazed dormer over the
 * front with its cloths hung out, lengths of cloth drying along the side, a giant roll of cloth on the ridge, falling over both slopes.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box } from "../../drawing/hameauOutils.ts";
import { plate } from "../../houses/slimParts.ts";
import { ragged, roofPatch, type RoofTile } from "../../houses/slimRoofs.ts";
import { awning } from "../../houses/slimHouse.ts";
import { type AtelierTrade, door, floor, window } from "./walls.ts";
import { bay, dyed, halfTimber, saddle } from "./shapes.ts";

/** A roll of cloth lying along x, its pale core. */
const roll = (role: string, x: number, y: number, z: number, r = 0.1, l = 0.24): Primitive[] => [rod([x - l / 2, y, z], [x + l / 2, y, z], r, r, role, 10), ...[-1, 1].map((s) => rod([x + s * l / 2, y, z], [x + s * (l / 2 + 0.012), y, z], r * 0.4, r * 0.4, "linen", 6))];
/** A length of red cloth, striped, laid down the side slope of a corner tile of the end, from the ridge to the eave. */
const drape = (t: RoofTile): Primitive[] => {
  const lay = (role: string, y0: number, y1: number, a: number, b: number, lift: number) => roofPatch(t, role, [-0.7, 0.7, y0, y1], a, b, lift);
  return [...lay("weaveRed", -0.02, 0.44, 0.1, 1.06, 0.075), ...[0.17, 0.72].flatMap((a) => lay("linen", -0.02, 0.44, a, a + 0.05, 0.085)), ...[0.29, 0.52].flatMap((a) => lay("weaveOchre", -0.02, 0.44, a, a + 0.09, 0.085)), ...lay("weaveBlue", -0.02, 0.44, 0.42, 0.48, 0.085), ...lay("linen", -0.02, 0.44, 0.03, 0.1, 0.07)];
};
const CLOTHS = ["weaveRed", "linen", "weaveBlue", "weaveOchre"];

export const LOOM: AtelierTrade = {
  kind: "loom",
  group: "timber2",
  palette: { tint_loom: "#4a7fb0", weaveRed: "#c8443a", weaveBlue: "#3f74b0", weaveOchre: "#e0a83c", loomWall: "#eadfc6", loomBeam: "#4f6274", slateBlue: "#64798c", slateBluePale: "#8398aa", slateBlueDark: "#495b6c", shuttleWood: "#dca55c", shuttleDark: "#7a4a24" },
  goods: () => [...[-0.24, 0.06].flatMap((x, i) => roll(CLOTHS[i * 2], x, -0.52, 0.11)), ...roll("weaveOchre", -0.09, -0.52, 0.28), ...roll("linen", 0.3, -0.52, 0.09, 0.09, 0.16), ...[-0.26, -0.02, 0.22].map((x, i) => box(CLOTHS[(i + 1) % 4], 0.18, 0.03, 0.3, x, -0.42, 0.44))],
  works: () => [
    // the hand loom: its frame, the warp, the cloth coming out
    ...[-0.34, 0.2].map((x) => box("shuttleDark", 0.06, 0.06, 0.62, x, -0.6, 0)), box("shuttleDark", 0.62, 0.07, 0.06, -0.07, -0.6, 0.58), box("shuttleDark", 0.62, 0.07, 0.06, -0.07, -0.6, 0.12),
    box("linen", 0.44, 0.03, 0.4, -0.07, -0.6, 0.18), ...[0.2, 0.3].map((z, i) => box(i ? "weaveOchre" : "weaveRed", 0.45, 0.04, 0.07, -0.07, -0.6, z)), box("shuttleWood", 0.2, 0.05, 0.05, -0.1, -0.64, 0.42),
    ...roll("weaveBlue", 0.36, -0.6, 0.08, 0.08, 0.14),
  ],
  mark: () => [box("weaveRed", 0.2, 0.03, 0.44, 0.27, -0.53, 0.42), box("weaveOchre", 0.205, 0.035, 0.07, 0.27, -0.53, 0.54), box("loomBeam", 0.28, 0.06, 0.04, 0.27, -0.53, 0.86)],
  own: {
    look: {
      base: "slateBlue", trim: { band: "loomBeam", gutter: "loomBeam", ridge: "slateBlueDark", thick: 0.045 },
      cover: (t) => [...ragged(t, ["slateBlueDark"], 0.02, 0.2, 0.03), ...ragged(t, ["slateBluePale", "slateBlue"], 0.33, 0.52, 0.03), ...ragged(t, ["slateBluePale", "slateBlueDark"], 0.68, 0.86, 0.03)],
    },
    wall: (how, rng) => [...halfTimber("loomWall", "loomBeam"), ...(how === "door" ? dyed(door("loomBeam"), { door: "tint_loom" }) : how === "window" ? window("loomBeam", rng() < 0.5 ? -0.14 : 0.14) : [])],
    open: (rng) => [...bay("loomWall", "loomBeam"), ...LOOM.goods(rng)],
    stall: (rng) => [...bay("loomWall", "loomBeam"), floor("trodden"), ...LOOM.works(rng), ...awning(["weaveBlue", "linen"])],
    corner: () => [box("loomBeam", 0.14, 0.14, 1, -0.45, -0.45, 0)],
    // the weaver's window: a wide glazed dormer, two lengths of cloth hung from its sill
    front: (tail) => {
      const w = 0.44, y = -0.6, z = 1.0, top = 1.53, out: Primitive[] = [
        box("loomWall", 2 * w, 0.6, top - z, 0, y + 0.3, z), saddle("loomWall", 0, w, y, 0.1, top, 0.32), saddle("slateBlueDark", 0, w + 0.1, y - 0.07, 0.2, top - 0.04, 0.42),
        box("wLamp", 2 * w - 0.16, 0.03, 0.4, 0, y - 0.01, z + 0.1), box("loomBeam", 2 * w + 0.06, 0.12, 0.08, 0, y, z + 0.06), box("loomBeam", 2 * w + 0.04, 0.1, 0.08, 0, y, top - 0.06),
        ...[-w + 0.04, -0.2, 0, 0.2, w - 0.04].map((x) => box("loomBeam", 0.06, 0.08, top - z, x, y - 0.01, z)), box("loomBeam", 2 * w, 0.06, 0.035, 0, y - 0.01, z + 0.3),
        plate("loomWall", 0.1, [[-w + 0.04, top + 0.03], [0, top + 0.3], [w - 0.04, top + 0.03]], y - 0.03),
      ];
      if (tail) return out;
      // the weavers' sign: a shuttle and its thread
      out.push(plate("shuttleWood", 0.1, [[-0.24, top + 0.13], [-0.12, top + 0.19], [0.12, top + 0.19], [0.24, top + 0.13], [0.12, top + 0.07], [-0.12, top + 0.07]], y - 0.09), box("weaveRed", 0.16, 0.12, 0.05, 0, y - 0.09, top + 0.105));
      return out;
    },
    // the cloths drying on their pole under the eave
    feature: () => [
      ...[-0.36, 0.38].map((y) => rod([-0.46, y, 1.06], [-0.84, y, 1.06], 0.03, 0.03, "loomBeam", 5)), rod([-0.8, -0.46, 1.08], [-0.8, 0.46, 1.08], 0.025, 0.025, "shuttleDark", 5),
      ...[["weaveRed", -0.29, 0.72], ["linen", 0, 0.56], ["weaveOchre", 0.29, 0.78]].flatMap(([c, y, h]) => [box(c as string, 0.035, 0.26, h as number, -0.8, y as number, 1.1 - (h as number)), box(c === "linen" ? "weaveRed" : "linen", 0.045, 0.26, 0.06, -0.8, y as number, 1.18 - (h as number))]),
    ],
    top: (cell, t) => cell < 2 ? drape(t) : cell === 5 || cell === 4 ? [...roofPatch(t, "loomBeam", [-0.2, 0.2, -0.7, 0.7], 0.3, 0.66, 0.045), ...roofPatch(t, "wLamp", [-0.15, 0.15, -0.7, 0.7], 0.35, 0.61, 0.06)] : [],
    tipAt: [0.5, 0.2],
    // the giant roll of cloth along the ridge, whose lengths fall over the two slopes (`drape`)
    tip: () => {
      const z = 0.3, r = 0.29, ring = (k: number, d: number, role: string): Primitive => rod([0, -d, z], [0, d, z], r * k, r * k, role, 14);
      return [
        ...[-0.4, 0.3].map((y) => box("loomBeam", 0.44, 0.07, y < 0 ? 0.62 : 0.2, 0, y, y < 0 ? -0.6 : -0.12)), ring(1, 0.49, "weaveRed"), ...[-0.4, 0.4].map((y) => rod([0, y - 0.035, z], [0, y + 0.035, z], r + 0.012, r + 0.012, "linen", 14)), rod([0, -0.07, z], [0, 0.07, z], r + 0.012, r + 0.012, "weaveOchre", 14),
        ring(0.82, 0.5, "linen"), ring(0.64, 0.51, "weaveRed"), ring(0.44, 0.52, "linen"), ring(0.26, 0.61, "shuttleDark"),
      ];
    },
  },
};

/**
 * The tar maker's house (kind tarpit): a low shed of black tarred boards, half of its end open on the vat over its fire,
 * the retort and its iron pipe on the side, a giant barrel overflowing with tar astride the ridge.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { barrel, box, cyl, moved } from "../../drawing/hameauOutils.ts";
import { ribs, roofPatch } from "../../houses/slimRoofs.ts";
import { awning } from "../../houses/slimHouse.ts";
import { type AtelierTrade, floor, groundWall } from "./walls.ts";
import { bay, dyed } from "./shapes.ts";

const cask = (x: number, y: number, h: number, r: number, full = true): Primitive[] => [...barrel(x, y, h, r, "caskWood", "wIron"), ...(full ? [cyl("tar", r * 0.74, 0.02, x, y, h, 10)] : [])];
const wall = (how: "door" | "window" | "blank", rng: () => number): Primitive[] => dyed(groundWall("timber2", how, rng), { wall_timber2: "pitchWall", beamDark: "pitchBeam", door: "caskWood", glass: "wLamp" });

export const TARPIT: AtelierTrade = {
  kind: "tarpit",
  group: "fire2",
  palette: { tint_tarpit: "#c8822e", pitchWall: "#4b4039", pitchBeam: "#2a221d", pitchRoof: "#38322f", pitchRoofB: "#2b2624", pitchRoofC: "#4a423d", pitchEdge: "#8f6236", caskWood: "#a8703c", caskPale: "#c08a4e", pitchSmoke: "#7b746e", hearthStone: "#8b8278" },
  goods: () => [...cask(-0.25, -0.56, 0.34, 0.14), ...cask(0.06, -0.56, 0.34, 0.14), ...cask(0.32, -0.6, 0.22, 0.095), ...moved(cask(-0.1, -0.54, 0.3, 0.13), 0, 0, 0.35)],
  works: () => [
    // the pitch pot on its fire, the ladle, the barrels to fill
    ...[-0.32, -0.14].map((x) => box("hearthStone", 0.1, 0.24, 0.13, x, -0.6, 0)), box("wGlow", 0.12, 0.2, 0.05, -0.23, -0.6, 0.02), { shape: "lathe", sides: 10, role: "wIron", pos: [-0.23, -0.6, 0.13], profile: [[0.12, 0], [0.18, 0.1], [0.17, 0.22], [0.19, 0.24], [0, 0.24]] }, cyl("tar", 0.155, 0.012, -0.23, -0.6, 0.37, 10), rod([-0.2, -0.6, 0.38], [-0.02, -0.64, 0.62], 0.02, 0.02, "caskPale", 5),
    ...cask(0.12, -0.58, 0.3, 0.12), ...cask(0.35, -0.6, 0.3, 0.12, false),
  ],
  mark: () => [box("caskWood", 0.24, 0.03, 0.26, 0.26, -0.53, 0.5), box("wIron", 0.26, 0.04, 0.035, 0.26, -0.53, 0.55), box("wIron", 0.26, 0.04, 0.035, 0.26, -0.53, 0.68), box("tar", 0.09, 0.045, 0.2, 0.22, -0.535, 0.56)],
  own: {
    end: "gable",
    look: {
      base: "pitchRoof", gable: { role: "pitchWall" }, trim: { band: "pitchBeam", gutter: "pitchEdge", ridge: "pitchBeam", thick: 0.05 },
      // long tarred boards lapped down the slope, some newer than others
      cover: (t) => [...Array.from({ length: 25 }, (_, k) => [k % 5, Math.floor(k / 5)]).filter(([i, j]) => (i * 2 + j * 3) % 5 < 2).flatMap(([i, j]) => roofPatch(t, (i + j) % 2 ? "pitchRoofC" : "pitchRoofB", [-0.6 + i * 0.24, -0.38 + i * 0.24, -0.6 + j * 0.24, -0.38 + j * 0.24], 0, 1, 0.014)), ...ribs(t, "pitchRoofB", 6, 0.035, 0.035)],
    },
    wall,
    open: (rng) => [...bay("pitchWall", "pitchBeam"), ...TARPIT.goods(rng)],
    stall: (rng) => [...bay("pitchWall", "pitchBeam"), floor("trodden"), ...TARPIT.works(rng), ...awning(["tint_tarpit", "linen"])],
    corner: () => [box("pitchBeam", 0.15, 0.15, 1, -0.45, -0.45, 0)],
    head: (cell) => cell === 1 ? null : [
      // the open half: the vat bubbling on its hearth, boards behind it
      box("trodden", 1.04, 1.02, 0.025, -0.02, -0.02, 0), box("pitchWall", 1, 0.08, 1, 0, 0.44, 0), box("pitchWall", 0.08, 0.9, 1, 0.45, 0, 0), ...[-0.2, 0.05, 0.3].map((x) => box("pitchBeam", 0.02, 0.02, 1, x, 0.39, 0)),
      ...[[-0.46, -0.46], [-0.46, 0.42], [0.45, -0.46]].map(([x, y]) => box("pitchBeam", 0.13, 0.13, 1, x, y, 0)), rod([-0.46, -0.4, 0.68], [-0.46, -0.14, 0.98], 0.04, 0.04, "pitchBeam", 4), rod([-0.4, -0.46, 0.68], [-0.14, -0.46, 0.98], 0.04, 0.04, "pitchBeam", 4),
      cyl("hearthStone", 0.4, 0.2, -0.04, -0.06, 0, 12), cyl("wGlow", 0.36, 0.09, -0.04, -0.06, 0.18, 12), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return box("hearthStone", 0.1, 0.1, 0.1, -0.04 + Math.cos(a) * 0.35, -0.06 + Math.sin(a) * 0.35, 0.18, a); }),
      { shape: "lathe", sides: 14, role: "wPlate", pos: [-0.04, -0.06, 0.27], profile: [[0.3, 0], [0.4, 0.1], [0.4, 0.3], [0.43, 0.32], [0.43, 0.37], [0, 0.37]] }, cyl("tar", 0.37, 0.015, -0.04, -0.06, 0.64, 14), ...[[-0.14, -0.14, 0.07], [0.08, 0, 0.05], [-0.1, 0.1, 0.045]].map(([x, y, r]) => cyl("tarHi", r, 0.03, x, y, 0.65, 7, r * 0.5)),
    ],
    front: (tail) => {
      const y = -0.56;
      return [box("pitchEdge", 2.1, 0.07, 0.1, 0, y, 1.06), ...[-0.55, -0.28, 0, 0.28, 0.55].map((x) => box("pitchBeam", 0.03, 0.04, 0.56 - Math.abs(x) * 0.6, x, -0.49, 1.14)), box("pitchBeam", 0.3, 0.05, 0.3, 0, -0.5, 1.22), box(tail ? "wPit" : "wGlow", 0.22, 0.07, 0.22, 0, -0.5, 1.26), box("pitchBeam", 0.03, 0.09, 0.22, 0, -0.5, 1.26)];
    },
    // the pipe of the vat, out by the side and up: its elbow, its cowl, the heavy smoke
    feature: (rng) => {
      const x = -0.68, y = 0.26;
      return [
        cyl("hearthStone", 0.2, 0.14, x, y, 0, 10), { shape: "lathe", sides: 12, role: "wPlateB", pos: [x, y, 0.14], profile: [[0.17, 0], [0.2, 0.14], [0.17, 0.32], [0.09, 0.42], [0, 0.42]] }, cyl("wIron", 0.205, 0.04, x, y, 0.27, 12),
        rod([x, y, 0.5], [x, y, 2.3], 0.085, 0.085, "wPlateB", 10), ...[0.9, 1.45, 1.95].map((z) => cyl("wIron", 0.105, 0.05, x, y, z, 10)), cyl("wIron", 0.17, 0.12, x, y, 2.4, 10, 0.03), ...[0, 1, 2].map((i) => rod([x + 0.07 * Math.cos(i * 2.1), y + 0.07 * Math.sin(i * 2.1), 2.28], [x + 0.09 * Math.cos(i * 2.1), y + 0.09 * Math.sin(i * 2.1), 2.42], 0.012, 0.012, "wIron", 4)),
        ...[0, 1, 2].map((i) => rock("pitchSmoke", x + 0.03 * i, y + 0.05 * i, 2.62 + i * 0.2, 0.11 + i * 0.035, 0.11 + i * 0.035, 0.08 + i * 0.02, rng, 0.2, 0)),
      ];
    },
    tipAt: [0.5, -0.1],
    // the giant barrel, brimming: the tar runs down its staves on every side
    tip: () => {
      const r = 0.36, h = 0.86, z = -0.14, out: Primitive[] = [
        box("pitchBeam", 0.8, 0.62, 0.12, 0, 0, -0.26),
        { shape: "lathe", sides: 14, role: "caskWood", pos: [0, 0, z], profile: [[r * 0.8, 0], [r, h * 0.35], [r * 1.05, h * 0.52], [r, h * 0.7], [r * 0.84, h], [0, h]] },
        cyl("wIron", r * 0.94, 0.07, 0, 0, z + h * 0.16, 14, r * 0.98), cyl("wIron", r * 1.01, 0.07, 0, 0, z + h * 0.72, 14, r * 0.97),
        { shape: "lathe", sides: 14, role: "tar", pos: [0, 0, z + h - 0.02], profile: [[r * 0.92, 0], [r * 0.93, 0.06], [r * 0.6, 0.12], [0, 0.13]] },
      ];
      for (const [i, l] of [0.5, 0.24, 0.62, 0.3, 0.46, 0.2, 0.56, 0.34].entries()) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        out.push(rod([Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, z + h + 0.02], [Math.cos(a) * r * (l > 0.4 ? 1.03 : 0.95), Math.sin(a) * r * (l > 0.4 ? 1.03 : 0.95), z + h - l], 0.055, 0.075, "tar", 6));
      }
      return out;
    },
  },
};

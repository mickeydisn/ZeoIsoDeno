/**
 * The workshops of age 2 (grow_craft2): cells of a house. Walls, door and roof are the house kit's own;
 * what tells the trade is its roof tint, the wide openings on its walls (on every side, the view turns) and,
 * on the one cell of a block named "<craft>Sign" (`sign`), an open corner with the trade's big object, taken
 * from the single building of that trade, and an emblem standing above the roof.
 */
import { pick, sub, subRng } from "../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim, wallAlongN, wallParams } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rod } from "./camp.ts";
import { beam, glowWindow, stack, wheel } from "./forgedParts.ts";
import { hameau } from "./hameau.ts";
import { barrel, box, cyl, grown, heap, moved, sack, turned, type Rng } from "./hameauOutils.ts";
import { house, HOUSE_DEFAULTS, roofPrims } from "./house.ts";
import type { KitContext } from "./kit.ts";

// ---------- the trade's object on the signed cell: the whole cell, open to the sky, its outer corner at (-, -) ----------

const CLOTHS = ["clothRed", "clothBlue", "clothOchre", "linen"];
/** A log along y, its end with the rings toward the front. */
export const bigLog = (x: number, y0: number, y1: number, z: number, r: number): Primitive[] => [
  rod([x, y0, z], [x, y1, z], r, r, "wTimberB", 11), rod([x, y0 - 0.015, z], [x, y0, z], r * 0.85, r * 0.85, "wEnd", 11), rod([x, y0 - 0.025, z], [x, y0 - 0.015, z], r * 0.4, r * 0.4, "wTimber", 9),
];
/** A vat of staves and hoops, filled with `top`. */
export const vat = (x: number, y: number, r: number, h: number, top: string): Primitive[] => [
  cyl("wTimber", r * 0.86, h, x, y, 0, 12, r), cyl("wIron", r * 0.93, 0.05, x, y, h * 0.2, 12), cyl("wIron", r * 1.02, 0.05, x, y, h * 0.8, 12), cyl(top, r * 0.86, 0.02, x, y, h, 12),
];

function works(kind: string): Primitive[] {
  const out: Primitive[] = [];
  switch (kind) {
    case "carpenter": {
      // the great frame saw over its log, the driving wheel, sawn planks
      out.push(...bigLog(-0.1, -0.72, 0.4, 0.44, 0.34));
      for (const y of [-0.5, 0.25]) out.push(box("woodDark", 0.8, 0.14, 0.14, -0.08, y, 0));
      for (const x of [-0.55, 0.39]) out.push(...beam([x, -0.2, 0], [x, -0.2, 2.0], 0.085));
      out.push(...beam([-0.68, -0.2, 2.02], [0.52, -0.2, 2.02], 0.08));
      out.push(box("wSawn", 0.82, 0.1, 0.12, -0.08, -0.2, 1.68), box("wSawn", 0.82, 0.1, 0.12, -0.08, -0.2, 0.62), box("wPlateHi", 0.42, 0.04, 0.98, -0.08, -0.2, 0.72));
      for (let i = 0; i < 6; i++) out.push(rod([0.12, -0.2, 0.84 + i * 0.14], [0.31, -0.2, 0.77 + i * 0.14], 0.08, 0.008, "wPlateHi", 4));
      out.push(...wheel(-0.68, 0.04, 0.55, 0.5, "wOchre", "wTimber", { thick: 0.1, spokes: 6, teeth: 12 }));
      for (let i = 0; i < 7; i++) out.push(box(i % 2 ? "wEnd" : "wSawn", 0.3, 0.8, 0.08, 0.34, 0.08, 0.02 + i * 0.1));
      break;
    }
    case "kiln": {
      // the great dome and its fire doors, bricks drying round it
      const prof: [number, number][] = [[0.64, 0], [0.64, 0.42], [0.57, 0.76], [0.42, 1.02], [0.2, 1.18], [0, 1.22]];
      out.push({ shape: "lathe", sides: 14, role: "kilnBrick", pos: [-0.08, -0.08, 0.04], profile: prof });
      out.push(cyl("wStoneB", 0.7, 0.16, -0.08, -0.08, 0, 14), cyl("wIron", 0.665, 0.09, -0.08, -0.08, 0.42, 14), cyl("kilnBrickB", 0.55, 0.08, -0.08, -0.08, 0.82, 14), cyl("wPit", 0.16, 0.08, -0.08, -0.08, 1.24, 10));
      for (const q of [0, 3]) {
        const door = [box("kilnBrickB", 0.52, 0.2, 0.52, 0, -0.62, 0), ...moved(turned(glowWindow(0, 0, 0.1, 0.3, 0.32, 2), Math.PI), 0, -0.73)];
        out.push(...moved(door.map((p) => turnPrim(p, q)), -0.08, -0.08));
      }
      for (let i = 0; i < 12; i++) out.push(box(i % 3 ? "wRed" : "wBrick", 0.17, 0.13, 0.09, 0.2 + (i % 2) * 0.18, -0.66, 0.02 + Math.floor(i / 2) * 0.095));
      break;
    }
    case "loom": {
      // the great upright loom facing the front, long cloths hung on the other side
      for (const x of [-0.5, 0.46]) out.push(...beam([x, -0.34, 0], [x, -0.34, 2.15], 0.08));
      out.push(rod([-0.64, -0.34, 2.1], [0.6, -0.34, 2.1], 0.085, 0.085, "wTimber", 9), rod([-0.52, -0.42, 0.72], [0.48, -0.42, 0.72], 0.035, 0.035, "wTimber", 6));
      ["clothRed", "linen", "clothBlue", "clothOchre", "clothRed", "linen", "clothBlue"].forEach((c, i) => out.push(box(c, 0.84, 0.05, 0.155, -0.02, -0.39, 0.96 + i * 0.155)));
      for (let i = 0; i < 10; i++) out.push(box("linen", 0.026, 0.026, 0.72, -0.4 + i * 0.085, -0.4, 0.26), box("stonePale", 0.065, 0.065, 0.13, -0.4 + i * 0.085, -0.4, 0.13));
      out.push(rod([-0.68, -0.16, 1.5], [-0.68, 0.46, 1.5], 0.035, 0.035, "wTimber", 6));
      ["clothBlue", "clothOchre", "clothRed"].forEach((c, i) => out.push(box(c, 0.05, 0.18, 1.0 - (i % 2) * 0.2, -0.68, -0.05 + i * 0.2, 0.5 + (i % 2) * 0.2)));
      out.push(...vat(0.3, -0.66, 0.16, 0.24, "clothRed"));
      break;
    }
    case "ropewalk": {
      // the giant rope reel on its trestles
      for (const x of [-0.56, 0.34]) out.push(...beam([x, -0.66, 0], [x, -0.14, 0.8], 0.08), ...beam([x, 0.38, 0], [x, -0.14, 0.8], 0.08));
      out.push(rod([-0.68, -0.14, 0.76], [0.46, -0.14, 0.76], 0.07, 0.07, "wIron", 8), rod([-0.42, -0.14, 0.76], [0.2, -0.14, 0.76], 0.4, 0.4, "wRope", 14));
      for (let i = 0; i < 6; i++) out.push(rod([-0.4 + i * 0.11, -0.14, 0.76], [-0.375 + i * 0.11, -0.14, 0.76], 0.42, 0.42, "ropeDark", 14));
      for (const x of [-0.46, 0.24]) out.push(rod([x - 0.035, -0.14, 0.76], [x + 0.035, -0.14, 0.76], 0.58, 0.58, "wTimber", 12), rod([x - 0.045, -0.14, 0.76], [x + 0.045, -0.14, 0.76], 0.16, 0.16, "wOchre", 8));
      out.push(...beam([0.34, 0.34, 0], [0.34, 0.34, 1.9], 0.07), rod([-0.1, -0.14, 1.16], [0.34, 0.34, 1.86], 0.035, 0.035, "wRope", 6));
      out.push(cyl("wRope", 0.19, 0.16, -0.4, -0.6, 0, 10, 0.16), cyl("wPit", 0.06, 0.012, -0.4, -0.6, 0.16, 8), cyl("wRope", 0.16, 0.13, 0.0, -0.66, 0, 10, 0.13));
      break;
    }
    case "stonecutter": {
      // the crane with its hanging block over the cut stones
      out.push(...beam([0.22, 0.22, 0], [0.22, 0.22, 2.4], 0.11), ...beam([0.22, 0.22, 2.3], [-0.45, -0.45, 2.2], 0.08), ...beam([0.22, 0.22, 1.5], [-0.18, -0.18, 2.2], 0.055, "wTimber", false));
      out.push(rod([-0.4, -0.4, 2.2], [-0.4, -0.4, 1.55], 0.025, 0.025, "wRope", 5), box("stonePale", 0.5, 0.5, 0.4, -0.4, -0.4, 1.15), box("wIron", 0.53, 0.08, 0.43, -0.4, -0.4, 1.14));
      out.push(box("stonePale", 0.44, 0.34, 0.3, -0.45, -0.5, 0), box("stoneMid", 0.42, 0.34, 0.3, 0.06, -0.56, 0), box("stonePale", 0.4, 0.3, 0.26, -0.22, -0.52, 0.3), box("stoneMid", 0.3, 0.46, 0.3, -0.54, 0.02, 0), box("stonePale", 0.26, 0.34, 0.24, -0.54, 0.02, 0.3));
      out.push(...wheel(0.22, 0.08, 0.75, 0.34, "wOchre", "wTimber", { thick: 0.09, spokes: 6 }));
      break;
    }
    case "engraver": {
      // bright painted boards standing high, and the colour vats
      const bands = ["paintRed", "paintOchre", "paintBlue", "barkPale", "paintRed", "paintOchre"];
      for (const x of [-0.16, 0.44]) out.push(...beam([x, 0.14, 0], [x, 0.14, 2.1], 0.06, "wTimber", false));
      bands.forEach((c, i) => out.push(box(c, 0.56, 0.08, 0.2, 0.14, 0.1, 0.7 + i * 0.21)));
      for (const y of [-0.2, 0.44]) out.push(...beam([-0.6, y, 0], [-0.6, y, 1.6], 0.055, "wTimber", false));
      ["paintBlue", "barkPale", "paintRed", "paintOchre"].forEach((c, i) => out.push(box(c, 0.08, 0.56, 0.2, -0.57, 0.12, 0.66 + i * 0.21)));
      out.push(...vat(-0.38, -0.5, 0.27, 0.42, "paintRed"), ...vat(0.14, -0.56, 0.24, 0.36, "paintBlue"), ...vat(0.14, -0.2, 0.22, 0.52, "paintOchre"));
      out.push(rod([-0.4, -0.5, 0.35], [-0.2, -0.62, 0.95], 0.028, 0.028, "wSawn", 5));
      break;
    }
    case "grinder": {
      // the great millstone running in its basin
      out.push(cyl("stoneMid", 0.66, 0.3, -0.08, -0.08, 0, 14), cyl("stonePale", 0.6, 0.06, -0.08, -0.08, 0.3, 14), cyl("wPit", 0.42, 0.012, -0.08, -0.08, 0.362, 14));
      out.push(rod([-0.08, -0.34, 0.9], [-0.08, -0.08, 0.9], 0.54, 0.54, "stonePale", 14), rod([-0.08, -0.355, 0.9], [-0.08, -0.34, 0.9], 0.4, 0.4, "stoneMid", 14), rod([-0.08, -0.37, 0.9], [-0.08, -0.355, 0.9], 0.11, 0.11, "wPit", 8));
      out.push(...beam([0.1, -0.08, 0.3], [0.1, -0.08, 1.95], 0.085), ...beam([0.45, -0.2, 0.92], [-0.68, -0.2, 0.92], 0.05, "wTimber", false), box("woodDark", 0.5, 0.14, 0.14, 0.1, -0.08, 1.9));
      out.push(sack("fibre", 0.34, -0.6, 0, 0.24, () => 0.5), sack("fibre", -0.52, -0.58, 0, 0.2, () => 0.3));
      break;
    }
    case "tarpit": {
      // the great boiling vat of tar on its hearth, barrels piled high
      out.push(cyl("stonePale", 0.54, 0.24, -0.16, -0.16, 0, 12), ...moved(turned(glowWindow(0, 0, 0.03, 0.26, 0.16, 1), Math.PI), -0.16, -0.72));
      out.push(cyl("wIron", 0.4, 0.55, -0.16, -0.16, 0.24, 14, 0.56), cyl("wIronHi", 0.6, 0.08, -0.16, -0.16, 0.77, 14), cyl("tar", 0.52, 0.03, -0.16, -0.16, 0.84, 14));
      for (const [x, y, r] of [[-0.3, -0.25, 0.13], [0.02, -0.04, 0.09], [-0.05, -0.34, 0.07]]) out.push(cyl("tarHi", r, 0.07, x, y, 0.86, 8, r * 0.4));
      out.push(rod([-0.16, -0.16, 0.8], [0.3, -0.5, 1.6], 0.04, 0.04, "wSawn", 6));
      out.push(...barrel(0.3, 0.26, 0.5, 0.2), ...moved(barrel(0.3, 0.26, 0.46, 0.18), 0, 0, 0.5), ...moved(barrel(0.3, 0.26, 0.4, 0.15), 0, 0, 0.96), ...barrel(-0.18, 0.36, 0.46, 0.18));
      break;
    }
    default: {
      // the tall bloomery, glowing on the two front faces
      out.push({ shape: "lathe", sides: 12, role: "kilnBrick", pos: [-0.08, -0.08, 0], profile: [[0.6, 0], [0.6, 0.3], [0.46, 1.1], [0.34, 1.75], [0.4, 1.9], [0, 1.9]] });
      for (const [z, r] of [[0.3, 0.62], [1.0, 0.5], [1.6, 0.39]]) out.push(cyl("wIron", r, 0.1, -0.08, -0.08, z, 12));
      out.push(cyl("wGlow", 0.3, 0.06, -0.08, -0.08, 1.9, 10), cyl("wLamp", 0.18, 0.22, -0.08, -0.08, 1.94, 6, 0.02));
      for (const q of [0, 3]) out.push(...moved([box("wStoneB", 0.5, 0.18, 0.56, 0, -0.56, 0), ...moved(turned(glowWindow(0, 0, 0.08, 0.32, 0.36, 1), Math.PI), 0, -0.66)].map((p) => turnPrim(p, q)), -0.08, -0.08));
      for (let i = 0; i < 6; i++) out.push(box("wPlateHi", 0.11, 0.26, 0.09, 0.14 + (i % 3) * 0.14, -0.64, 0.01 + Math.floor(i / 3) * 0.095));
    }
  }
  return out;
}

/** A smaller object of the trade against the wall of a longer block (a block of two units or more), along N. */
function extra(kind: string): Primitive[] {
  const out: Primitive[] = [], y = -0.66;
  switch (kind) {
    case "carpenter":
      for (const [x, z] of [[-0.3, 0.13], [-0.04, 0.13], [0.22, 0.13], [-0.17, 0.36], [0.09, 0.36], [-0.04, 0.59]]) out.push(...bigLog(x, y - 0.12, y + 0.14, z, 0.13));
      break;
    case "kiln":
      for (const x of [-0.42, 0.42]) out.push(box("woodDark", 0.06, 0.06, 0.86, x, y, 0));
      for (let k = 0; k < 3; k++) {
        out.push(box("plankB", 0.92, 0.24, 0.04, 0, y, 0.12 + k * 0.28));
        for (let i = 0; i < 5; i++) out.push(box(k ? "wRed" : "clay", 0.13, 0.18, 0.12, -0.34 + i * 0.17, y, 0.16 + k * 0.28));
      }
      break;
    case "loom":
      for (const x of [-0.44, 0.44]) out.push(box("woodDark", 0.06, 0.06, 1.2, x, y, 0));
      out.push(box("wTimber", 0.96, 0.05, 0.05, 0, y, 1.18));
      CLOTHS.forEach((c, i) => out.push(box(c, 0.18, 0.05, 0.82 - (i % 2) * 0.2, -0.3 + i * 0.2, y, 0.36 + (i % 2) * 0.2)));
      break;
    case "ropewalk":
      for (const x of [-0.2, 0.22]) out.push(rod([x, y - 0.06, 0.34], [x, y + 0.06, 0.34], 0.3, 0.3, "wRope", 12), rod([x, y - 0.075, 0.34], [x, y + 0.075, 0.34], 0.09, 0.09, "woodDark", 8));
      break;
    case "stonecutter":
      for (const [x, z, w] of [[-0.24, 0, 0.36], [0.16, 0, 0.36], [-0.04, 0.26, 0.34], [0.34, 0.26, 0.2], [-0.04, 0.5, 0.26]]) out.push(box(z === 0.26 ? "stoneMid" : "stonePale", w, 0.24, 0.24, x, y, z));
      break;
    case "engraver":
      out.push(...vat(-0.22, y, 0.2, 0.36, "paintBlue"), ...vat(0.22, y, 0.2, 0.46, "paintRed"));
      break;
    case "grinder":
      out.push(rod([0, y - 0.07, 0.4], [0, y + 0.07, 0.4], 0.4, 0.4, "stonePale", 14), rod([0, y - 0.085, 0.4], [0, y - 0.07, 0.4], 0.09, 0.09, "wPit", 8));
      break;
    case "tarpit":
      out.push(...barrel(-0.24, y, 0.42, 0.17), ...barrel(0.14, y, 0.42, 0.17), ...moved(barrel(-0.05, y, 0.4, 0.16), 0, 0, 0.42));
      break;
    default:
      out.push(...heap(["wRust", "wRustHi"], -0.16, y, 0.22, 0.14, 9, 0.12, 0.26, () => 0.5), ...heap(["wSoot", "wPit"], 0.26, y, 0.18, 0.12, 7, 0.1, 0.22, () => 0.4));
  }
  return out;
}

/** The wall that closes the neighbours' roof where the signed cell has none: under their slope, along x = +0.45. */
export const gableEnd = (role: string): Primitive => ({ shape: "hull", role, planes: [[1, 0, 0, 0.5], [-1, 0, 0, -0.4], [0, 1, 0, 0.5], [0, -1, 0, 0.5], [0, 0, -1, -1], [0, 0, 1, 1.66], [0, -1, 1, 1.72]] });

/** What stands above the roof of a block, to be seen from the four sides. */
function emblem(kind: string): Primitive[] {
  const mast = (h: number) => box("post", 0.1, 0.1, h - 0.9, 0, 0, 0.9);
  const jib = (z: number) => [box("post", 0.8, 0.08, 0.08, -0.2, 0, z), box("post", 0.08, 0.8, 0.08, 0, -0.2, z)];
  const rope = (x: number, y: number, z0: number, z1: number) => rod([x, y, z0], [x, y, z1], 0.018, 0.018, "wRope", 5);
  switch (kind) {
    case "kiln":
      return stack(0, 0, 0.8, 1.55, 0.23, "kilnBrickB", 7, "smokeB");
    case "smelter":
      return [...stack(0, 0, 0.8, 1.95, 0.26, "wSoot", 11, "wSoot"), cyl("wGlow", 0.19, 0.06, 0, 0, 2.82, 8)];
    case "tarpit":
      return [cyl("tar", 0.15, 1.3, 0, 0, 0.8, 8), cyl("wIron", 0.24, 0.07, 0, 0, 2.1, 8), ...[0, 1, 2].map((i) => cyl("tarSmoke", 0.13 + i * 0.05, 0.14, 0.05 * i, 0.04 * i, 2.26 + i * 0.22, 7, 0.09 + i * 0.05))];
    case "carpenter":
      return [mast(2.25), ...jib(2.15), rope(-0.55, 0, 1.82, 2.16), rod([-0.55, -0.36, 1.74], [-0.55, 0.36, 1.74], 0.13, 0.13, "wTimber", 9), ...[-0.375, 0.375].map((y) => rod([-0.55, y - 0.01, 1.74], [-0.55, y + 0.01, 1.74], 0.11, 0.11, "wEnd", 9))];
    case "stonecutter":
      return [mast(2.3), ...jib(2.2), rope(0, -0.55, 1.92, 2.2), box("stonePale", 0.36, 0.36, 0.28, 0, -0.55, 1.64), rope(-0.55, 0, 1.92, 2.2), box("stonePale", 0.26, 0.26, 0.22, -0.55, 0, 1.7)];
    case "ropewalk":
      return [mast(2.05), ...wheel(0, -0.09, 2.05, 0.36, "wRope", "wTimber", { thick: 0.1, spokes: 6 }), ...wheel(-0.09, 0, 2.05, 0.36, "wRope", "wTimber", { thick: 0.1, spokes: 6 }).map((p) => turnPrim(p, 0))];
    case "grinder":
      return [mast(1.75), cyl("stonePale", 0.4, 0.17, 0, 0, 1.75, 12), cyl("wPit", 0.09, 0.03, 0, 0, 1.92, 8), box("post", 1.0, 0.08, 0.08, 0.12, 0, 1.94)];
    case "engraver":
    case "loom": {
      const [a, b] = kind === "loom" ? ["clothBlue", "linen"] : ["clothRed", "clothOchre"];
      return [mast(2.5), ...jib(2.38), box(a, 0.55, 0.04, 0.6, -0.33, 0, 1.78), box(b, 0.04, 0.55, 0.6, 0, -0.33, 1.78), box(b, 0.55, 0.045, 0.12, -0.33, 0, 1.98), box(a, 0.045, 0.55, 0.12, 0, -0.33, 1.98)];
    }
    default:
      return [];
  }
}

/** The frame of a wide opening along the N side: posts, lintel in the wall's colour, the dark inside. */
export function openingFrame(kind: string): Primitive[] {
  const y = -0.46;
  return [
    ...[-0.46, 0.46].map((x) => box("post", 0.09, 0.12, 1, x, y, 0)),
    box(`wall_${kind}`, 1, 0.1, 0.22, 0, y, 0.78), box("post", 1, 0.14, 0.07, 0, y - 0.02, 0.72),
    box("wPit", 0.84, 0.03, 0.74, 0, -0.3, 0),
    ...[-0.42, 0.42].map((x) => box("base", 0.03, 0.18, 0.72, x, -0.38, 0)),
  ];
}

/** The wide opening of a trade, along the N side. */
function opening(kind: string, rng: Rng): Primitive[] {
  const y = -0.46, out = openingFrame(kind);
  switch (kind) {
    case "kiln":
      out.push(box("base", 0.86, 0.1, 0.72, 0, y + 0.02, 0));
      for (const x of [-0.21, 0.21]) out.push(...moved(turned(glowWindow(0, 0, 0.2, 0.22, 0.26, 1), Math.PI), x, y - 0.05));
      for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "wRed" : "wBrick", 0.16, 0.1, 0.09, -0.32 + i * 0.16, -0.58, 0.01));
      break;
    case "smelter":
      out.push(box("base", 0.86, 0.1, 0.72, 0, y + 0.02, 0), ...moved(turned(glowWindow(0, 0, 0.14, 0.5, 0.42, 3), Math.PI), 0, y - 0.05));
      for (let i = 0; i < 4; i++) out.push(box("wPlateHi", 0.13, 0.22, 0.08, -0.25 + i * 0.17, -0.64, 0.01));
      break;
    case "loom":
      ["clothRed", "linen", "clothBlue", "clothOchre"].forEach((c, i) => out.push(box(c, 0.18, 0.04, 0.5 - (i % 2) * 0.12, -0.3 + i * 0.2, y - 0.04, 0.22 + (i % 2) * 0.12)));
      out.push(rod([-0.42, y - 0.04, 0.72], [0.42, y - 0.04, 0.72], 0.02, 0.02, "wTimber", 6));
      for (const x of [-0.2, 0.22]) out.push(cyl("wicker", 0.12, 0.18, x, -0.62, 0, 9, 0.15), cyl(x < 0 ? "clothOchre" : "clothRed", 0.12, 0.05, x, -0.62, 0.18, 8, 0.05));
      break;
    case "carpenter":
      for (let i = 0; i < 6; i++) out.push(box(i % 3 ? "wEnd" : "wSawn", 0.1, 0.05, 0.6 + (rng() - 0.5) * 0.14, -0.32 + i * 0.13, -0.38, 0));
      out.push(box("wSawn", 0.66, 0.2, 0.07, 0, -0.6, 0.3), ...[-0.27, 0.27].map((x) => box("wTimber", 0.06, 0.16, 0.3, x, -0.6, 0)));
      out.push(box("wIronHi", 0.3, 0.02, 0.09, 0.05, -0.6, 0.37));
      break;
    case "ropewalk":
      for (const z of [0.3, 0.46, 0.62]) out.push(rod([-0.44, -0.58, z], [0.44, -0.58, z], 0.025, 0.025, "wRope", 5));
      for (const x of [-0.42, 0.42]) out.push(box("wTimber", 0.06, 0.06, 0.66, x, -0.58, 0));
      for (const x of [-0.18, 0.2]) out.push(cyl("wRope", 0.14, 0.1, x, -0.62, 0, 9, 0.11), cyl("wPit", 0.05, 0.012, x, -0.62, 0.1, 8));
      break;
    case "stonecutter":
      out.push(box("stonePale", 0.3, 0.2, 0.2, -0.24, -0.62, 0), box("stonePale", 0.3, 0.2, 0.2, 0.1, -0.62, 0), box("stoneMid", 0.3, 0.2, 0.18, -0.08, -0.62, 0.2), box("stoneMid", 0.18, 0.18, 0.16, 0.34, -0.6, 0));
      break;
    case "engraver":
      ["clothRed", "clothBlue", "clothOchre"].forEach((c, i) => out.push(box("linen", 0.22, 0.04, 0.34, -0.26 + i * 0.26, y - 0.04, 0.3), box(c, 0.13, 0.05, 0.2, -0.26 + i * 0.26, y - 0.04, 0.37)));
      for (const [x, c] of [[-0.25, "clothRed"], [0, "clothOchre"], [0.25, "clothBlue"]] as const) out.push(cyl("wicker", 0.09, 0.14, x, -0.62, 0, 8, 0.11), cyl(c, 0.09, 0.02, x, -0.62, 0.14, 8));
      break;
    case "grinder":
      out.push(...wheel(-0.14, -0.6, 0.3, 0.3, "stonePale", "stoneMid", { thick: 0.1, spokes: 4 }), sack("fibre", 0.24, -0.6, 0, 0.2, rng), sack("fibre", 0.36, -0.64, 0, 0.15, rng));
      break;
    default:
      out.push(...barrel(-0.24, -0.62, 0.34, 0.14), ...barrel(0.08, -0.62, 0.34, 0.14), ...barrel(-0.08, -0.62, 0.3, 0.12).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.34] as [number, number, number] })), ...heap(["tar"], 0.34, -0.6, 0.1, 0.08, 4, 0.1, 0.1, rng));
  }
  return out;
}

/** The house's roof in the trade's tint; in a notch it starts at the eave's height, as its neighbours do. */
export function roof(params: ParamTree, shape: TileShape, height: number, seed: number, relief: number, role: string): Primitive[] {
  const prims = roofPrims(sub(params, "roof"), shape, height, seed, relief);
  const notch = shape.notches.length > 0 && !shape.sides.some(isOuter);
  const tree = sub(params, "roof"), lift = pick(tree.pitch, subRng(seed, "n"), 1) * pick(tree.eave, subRng(seed, "n"), 0.06);
  return prims.map((p) => {
    if (p.role !== "roof") return p;
    if (!notch || p.shape !== "hull") return { ...p, role };
    const planes = (p as HullPrim).planes.map(([a, b, c, d]) => [a, b, c, c === 1 && (a || b) ? d + lift : d] as [number, number, number, number]);
    return { ...p, role, planes };
  });
}

/** Trodden earth, flat: nothing stands on it, people walk here. */
export function path(v: number): Primitive[] {
  const out: Primitive[] = [box("trodden", 1, 1, 0.022, 0, 0, 0)];
  for (const [x, y, r] of [[-0.22, 0.14, 0.2], [0.2, -0.2, 0.17], [0.12, 0.28, 0.11]]) out.push(cyl("troddenPale", r, 0.004, x * (v ? -1 : 1), y, 0.022, 7));
  for (const [x, y] of [[-0.3, -0.28], [0.34, 0.1], [0.02, -0.02]]) out.push(box("stoneMid", 0.07, 0.05, 0.012, x, y * (v ? -1 : 1), 0.022, x * 5));
  out.push(box("tuft", 0.03, 0.09, 0.03, v ? 0.36 : -0.38, 0.36, 0.022, 0.6), box("tuft", 0.03, 0.08, 0.03, v ? 0.4 : -0.34, 0.33, 0.022, -0.5));
  return out;
}

/** A round of flat stones or boards under a piece of decor, proud of the ground. */
export const pad = (role: string, r: number): Primitive => cyl(role, r, 0.025, 0, 0, 0, 9);
export const stool = (x: number, y: number): Primitive[] => [cyl("wTimber", 0.075, 0.03, x, y, 0.13, 8), ...[-0.04, 0.04].map((d) => box("woodDark", 0.025, 0.025, 0.13, x + d, y, 0))];
export const mug = (x: number, y: number, z: number): Primitive[] => [cyl("clay", 0.028, 0.06, x, y, z, 7), cyl("linen", 0.022, 0.008, x, y, z + 0.06, 7)];
/** A pole with a small pennant: what a worker's place was bought by is seen from far. */
const pennant = (x: number, y: number, h: number, cloth: string): Primitive[] => [
  box("woodDark", 0.035, 0.035, h, x, y, 0), box(cloth, 0.2, 0.02, 0.07, x + 0.11, y, h - 0.09), box(cloth, 0.11, 0.022, 0.05, x + 0.07, y, h - 0.14),
];
export const crate = (x: number, y: number, z: number, s: number, rz = 0): Primitive[] => [
  box("plankPale", s, s, s * 0.8, x, y, z, rz), box("woodDark", s + 0.015, s + 0.015, 0.03, x, y, z + s * 0.8 - 0.03, rz), box("woodDark", s + 0.015, s + 0.015, 0.03, x, y, z + 0.02, rz),
];

/** One worker's place: low things of the trades, no house; six of them. Cloths in the crafts' roof tints. */
export function decor(n: number): Primitive[] {
  const tint = `roof_${["loom", "carpenter", "engraver", "ropewalk", "kiln", "loom"][n]}`;
  const out: Primitive[] = [pad(n % 2 ? "plankB" : "stoneMid", 0.46)];
  switch (n) {
    case 0: // a workbench and its tools under a cloth awning
      for (const [x, z] of [[-0.34, 0.66], [0.34, 0.66]]) for (const [y, h] of [[-0.26, z - 0.12], [0.26, z]]) out.push(box("woodDark", 0.045, 0.045, h, x, y, 0));
      for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "linen" : tint, 0.156, 0.62, 0.03, -0.31 + i * 0.156, 0, 0.6, 0, 0.23));
      out.push(box("wSawn", 0.58, 0.24, 0.05, 0, -0.02, 0.24), ...[-0.24, 0.24].map((x) => box("wTimber", 0.06, 0.2, 0.24, x, -0.02, 0)));
      out.push(box("wIronHi", 0.18, 0.02, 0.07, -0.14, -0.05, 0.3), box("woodDark", 0.14, 0.03, 0.03, 0.08, -0.06, 0.29), box("wIron", 0.06, 0.08, 0.05, 0.16, -0.06, 0.29), cyl("clay", 0.05, 0.1, 0.22, 0.06, 0.29, 7), ...stool(0.05, -0.34));
      break;
    case 1: { // a loaded handcart
      out.push(box("plank", 0.6, 0.36, 0.05, 0, 0, 0.22), ...[-0.18, 0.18].map((y) => box("wTimber", 0.6, 0.035, 0.12, 0, y, 0.27)));
      for (const y of [-0.23, 0.23]) out.push(rod([0, y - 0.025, 0.19], [0, y + 0.025, 0.19], 0.19, 0.19, "woodDark", 12), rod([0, y - 0.035, 0.19], [0, y + 0.035, 0.19], 0.05, 0.05, "wOchre", 8));
      for (const y of [-0.13, 0.13]) out.push(rod([0.3, y, 0.25], [0.56, y, 0.06], 0.022, 0.022, "wTimber", 5));
      out.push(...crate(-0.14, -0.05, 0.27, 0.2, 0.2), sack("fibre", 0.12, 0.05, 0.27, 0.2, () => 0.5), sack("linen", 0.1, -0.1, 0.3, 0.14, () => 0.2), box(tint, 0.24, 0.3, 0.05, -0.1, 0.02, 0.45), ...pennant(-0.36, 0.3, 0.7, tint));
      break;
    }
    case 2: // the trestle table with its stools and mugs
      out.push(box("wSawn", 0.56, 0.34, 0.045, 0, 0, 0.24), box(tint, 0.2, 0.36, 0.012, 0, 0, 0.285), ...[-0.2, 0.2].map((x) => box("wTimber", 0.05, 0.28, 0.24, x, 0, 0)));
      out.push(...mug(-0.18, -0.07, 0.285), ...mug(0.17, 0.08, 0.285), ...mug(0.2, -0.09, 0.285), cyl("straw", 0.08, 0.05, -0.02, 0.01, 0.295, 8, 0.05), cyl("clay", 0.055, 0.13, -0.14, 0.09, 0.285, 8, 0.03));
      out.push(...stool(-0.18, -0.3), ...stool(0.18, -0.3), ...stool(0.38, 0.04), ...stool(-0.05, 0.3), ...pennant(-0.34, 0.28, 0.72, tint));
      break;
    case 3: // the tool rack and the grindstone
      for (const x of [-0.34, 0.2]) out.push(box("woodDark", 0.05, 0.05, 0.66, x, 0.22, 0));
      out.push(box("wTimber", 0.62, 0.04, 0.05, -0.07, 0.22, 0.6), box("wTimber", 0.62, 0.04, 0.04, -0.07, 0.22, 0.3));
      [-0.26, -0.14, -0.02, 0.1].forEach((x, i) => out.push(box("plankPale", 0.025, 0.025, 0.46, x, 0.18, 0.16), box(i % 2 ? "wIron" : "wIronHi", i % 2 ? 0.1 : 0.07, 0.04, i % 2 ? 0.06 : 0.14, x, 0.18, i % 2 ? 0.58 : 0.12)));
      out.push(rod([0.14, -0.2, 0.27], [0.26, -0.2, 0.27], 0.2, 0.2, "stonePale", 12), rod([0.1, -0.2, 0.27], [0.3, -0.2, 0.27], 0.03, 0.03, "wIron", 6), ...[0.1, 0.3].map((x) => box("wTimber", 0.035, 0.09, 0.27, x, -0.2, 0)));
      out.push(...stool(-0.2, -0.24), box(tint, 0.16, 0.025, 0.24, 0.2, 0.19, 0.34), ...pennant(0.36, 0.22, 0.82, tint));
      break;
    case 4: // crates, barrels and a lantern
      out.push(...crate(-0.2, 0.1, 0.02, 0.28), ...crate(-0.2, 0.1, 0.245, 0.2, 0.4), ...crate(0.08, -0.22, 0.02, 0.2, -0.3), ...barrel(0.2, 0.12, 0.38, 0.15), ...barrel(-0.28, -0.22, 0.28, 0.11));
      out.push(box(tint, 0.3, 0.3, 0.02, 0.2, 0.12, 0.4, 0.5), box("woodDark", 0.035, 0.035, 0.72, 0.34, -0.22, 0), box("woodDark", 0.14, 0.03, 0.03, 0.28, -0.22, 0.7), cyl("wIron", 0.055, 0.02, 0.22, -0.22, 0.66, 6), cyl("wLamp", 0.045, 0.1, 0.22, -0.22, 0.56, 6), cyl("wIron", 0.055, 0.02, 0.22, -0.22, 0.54, 6));
      break;
    default: // the brazier and its benches
      out.push(cyl("wStoneB", 0.17, 0.05, 0, 0, 0.02, 10), ...[-0.07, 0.07].map((x) => box("wIron", 0.025, 0.025, 0.2, x, 0, 0.05)), cyl("wIron", 0.09, 0.13, 0, 0, 0.22, 9, 0.15), cyl("wGlow", 0.13, 0.02, 0, 0, 0.35, 9), cyl("fire", 0.08, 0.2, 0, 0, 0.36, 6, 0.01), cyl("flame", 0.045, 0.16, 0.02, 0.01, 0.36, 5, 0.005));
      for (const [x, y, w, d] of [[0, 0.32, 0.5, 0.13], [-0.32, -0.02, 0.13, 0.46]] as const) out.push(box("wSawn", w, d, 0.05, x, y, 0.13), box("woodDark", w * 0.8, d * 0.8, 0.13, x, y, 0), box(tint, w * 0.55, d * 0.9, 0.015, x, y, 0.18));
      out.push(...mug(0.14, 0.32, 0.18), rod([0.2, -0.28, 0.07], [0.42, -0.14, 0.07], 0.06, 0.06, "wTimberB", 8), rod([0.24, -0.34, 0.07], [0.44, -0.24, 0.07], 0.055, 0.055, "wTimber", 8), ...pennant(0.34, 0.24, 0.72, tint));
  }
  return out;
}

/** A stone well under its timber canopy. */
export function wellCanopy(): Primitive[] {
  const out: Primitive[] = [cyl("stoneMid", 0.5, 0.03, 0, 0, 0, 10), cyl("stonePale", 0.34, 0.36, 0, 0, 0.02, 10), cyl("stoneMid", 0.38, 0.07, 0, 0, 0.38, 10), cyl("wPit", 0.26, 0.01, 0, 0, 0.45, 10), cyl("water", 0.24, 0.006, 0, 0, 0.46, 10)];
  for (const x of [-0.34, 0.34]) out.push(...beam([x, 0, 0], [x, 0, 1.38], 0.055, "wTimber", false), ...beam([x, -0.3, 1.1], [x, 0, 0.88], 0.028, "wTimber", false), ...beam([x, 0.3, 1.1], [x, 0, 0.88], 0.028, "wTimber", false));
  // the windlass, its rope and bucket
  out.push(rod([-0.34, 0, 0.98], [0.34, 0, 0.98], 0.055, 0.055, "wTimber", 9), rod([-0.12, 0, 0.98], [0.1, 0, 0.98], 0.08, 0.08, "wRope", 9), rod([0.34, 0, 0.98], [0.5, 0, 0.98], 0.018, 0.018, "wIron", 5), box("wIron", 0.025, 0.025, 0.13, 0.5, 0, 0.86));
  out.push(rod([0, -0.07, 0.96], [0, -0.07, 0.72], 0.012, 0.012, "wRope", 5), cyl("wTimber", 0.07, 0.12, 0, -0.07, 0.6, 8, 0.09), cyl("wIron", 0.092, 0.018, 0, -0.07, 0.7, 8));
  // the canopy: two shingled slopes, their ridge and gable boards
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      out.push(box(i % 2 ? "roof_carpenter" : "roof", 1.0, 0.16, 0.04, 0, s * 0.5 * (1 - t), 1.34 + 0.26 * t + 0.006 * i, 0, -s * 0.48));
    }
    for (const x of [-0.49, 0.49]) out.push(rod([x, s * 0.53, 1.33], [x, 0, 1.63], 0.028, 0.028, "woodDark", 4));
  }
  out.push(box("woodDark", 1.06, 0.07, 0.07, 0, 0, 1.6), cyl("wOchre", 0.04, 0.11, -0.5, 0, 1.66, 7, 0.005), cyl("wOchre", 0.04, 0.11, 0.5, 0, 1.66, 7, 0.005));
  return out;
}

/** The heart of the yard: the well, the guild's sign and its pennants of all trades. */
function well(): Primitive[] {
  const out = wellCanopy();
  // beside the canopy, clear of it: the guild's sign with its hammer (left), a mast of pennants in the trades' tints (right)
  const sx = -0.55, sy = 0.6;
  out.push(box("woodDark", 0.07, 0.07, 1.45, sx, sy, 0), box("woodDark", 0.44, 0.04, 0.04, sx - 0.16, sy, 1.38), box("wSawn", 0.34, 0.04, 0.3, sx - 0.22, sy, 0.98), box("woodDark", 0.36, 0.025, 0.035, sx - 0.22, sy, 1.27));
  out.push(box("wIron", 0.17, 0.06, 0.07, sx - 0.22, sy - 0.01, 1.14), box("woodDark", 0.045, 0.06, 0.15, sx - 0.22, sy - 0.01, 0.99));
  const mx = 0.5, my = -0.56;
  out.push(box("woodDark", 0.055, 0.055, 1.75, mx, my, 0), cyl("wOchre", 0.045, 0.1, mx, my, 1.75, 7, 0.005));
  ["kiln", "loom", "ropewalk", "engraver", "carpenter"].forEach((k, i) => {
    const z = 1.62 - i * 0.2;
    out.push(box(`roof_${k}`, 0.24, 0.02, 0.1, mx + 0.14, my, z), box(`roof_${k}`, 0.13, 0.022, 0.07, mx + 0.085, my, z - 0.07));
  });
  out.push(...barrel(0.34, 0.34, 0.3, 0.12));
  return out;
}

export function craftCell(params: ParamTree, shape: TileShape, ctx: KitContext, v: number, rng: Rng): Primitive[] {
  const kind = String(params.kind);
  if (kind === "path") return path(v);
  // no house on the single tiles: the start's well, the workers' things (three by the door shape, three without)
  if (kind === "worker") return decor(v + (shape.sides.includes("door") ? 3 : 0));
  if (kind === "base") return well();
  return houseCell(params, shape, ctx, v, {
    kind,
    opening: () => opening(kind, rng),
    extra: () => extra(kind),
    // the emblem stands in the middle of the block, on the roofs
    sign: () => [...works(kind), ...moved(grown(emblem(kind), 1.3), 0.52, 0.52, -0.25)],
  });
}

/** What tells a trade's house from another, with its colours `wall_<kind>` and `roof_<kind>`. */
export interface Trade {
  kind: string;
  /** The wide opening, along the N side. */
  opening(): Primitive[];
  /** Something more against the wall of a longer block, along N. */
  extra(): Primitive[];
  /** The signed cell's object (outer corner at (-, -)) and its emblem. */
  sign(): Primitive[];
}

/** A cell of a trade's house. */
export function houseCell(params: ParamTree, shape: TileShape, ctx: KitContext, v: number, trade: Trade): Primitive[] {
  const { kind } = trade;
  const w = wallParams(sub(params, "wall"), subRng(ctx.seed, "wall"));
  const height = 1, out: Primitive[] = [];
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const wallRole = (p: Primitive) => (p.role === "wall" ? { ...p, role: `wall_${kind}` } : p);
  const plainWall = (s: number, more: Partial<typeof w> = {}, door = false) =>
    wallAlongN({ ...w, ...more }, height, door || shape.sides[s] === "door", subRng(ctx.seed, `windows${s}`)).map((p) => turnPrim(wallRole(p), s));
  // the quarter turns that bring sides 3 and 0, where the corner is drawn, onto two outside sides
  const q = [0, 1, 2, 3].find((s) => outer.includes(s) && outer.includes((s + 3) % 4)) ?? (outer[0] ?? 0);
  if (params.sign === true) {
    out.push(box("base", 1, 1, 0.02, 0, 0, 0));
    for (let n = 0; n < 4; n++) if (!outer.includes(n)) out.push(...plainWall(n, { windows: 0, details: 0 }));
    const end = gableEnd(`wall_${kind}`) as HullPrim;
    // on +x as drawn; mirrored onto +y
    const other: Primitive = { ...end, planes: end.planes.map(([a, b, c, d]) => [b, a, c, d] as [number, number, number, number]) };
    // a dark rafter along each cut slope
    const rafters = [rod([0.43, -0.53, 1.19], [0.43, 0.5, 1.73], 0.05, 0.05, "post", 4), rod([-0.53, 0.43, 1.19], [0.5, 0.43, 1.73], 0.05, 0.05, "post", 4)];
    out.push(...[end, other, ...rafters].map((p) => turnPrim(p, q)));
    out.push(...trade.sign().map((p) => turnPrim(p, q)));
    return out;
  }
  for (const s of outer) {
    // the plain look has a door: on the first side it shows the camera, else its first
    const door = v === 1 ? (outer.includes(0) ? 0 : outer.includes(3) ? 3 : outer[0]) : -1;
    // two looks in three open the wall to the trade; the third is the house's
    if (shape.sides[s] === "door" || v === 1) out.push(...plainWall(s, {}, s === door));
    else out.push(...trade.opening().map((p) => turnPrim(p, s)));
    // a wall only comes with two units: something more of the trade
    if (outer.length === 1 && v !== 1) out.push(...trade.extra().map((p) => turnPrim(p, s)));
  }
  out.push(...roof(params, shape, height, ctx.seed, w.relief, `roof_${kind}`));
  return out;
}

/** The house's timber colours, and for each trade its walls and its roof. */
const WALLS = { carpenter: "#b98a5a", ropewalk: "#c9a273", loom: "#c9a273", engraver: "#c2a477", grinder: "#b59a72", stonecutter: "#918b80", kiln: "#857b72", smelter: "#6f6b68", tarpit: "#6a5240" };
const ROOFS = { carpenter: "#9c5a30", ropewalk: "#a8873c", stonecutter: "#7b7570", engraver: "#8a434c", loom: "#56687c", kiln: "#6e3428", grinder: "#a0916c", tarpit: "#4a3b33", smelter: "#46464e" };

export const CRAFT_HOUSE_DEFAULTS: ParamTree = { ...HOUSE_DEFAULTS, sign: false, wall: { ...(HOUSE_DEFAULTS.wall as ParamTree), panels: [2, 3], seam: 0.02, windows: [0.3, 0.6], details: [0.3, 0.6] }, roof: { ...(HOUSE_DEFAULTS.roof as ParamTree), pitch: 1, cap: 0.5, eave: 0.06 } };

export const CRAFT_HOUSE_PALETTE: Record<string, string> = {
  ...hameau.palette,
  ...house.palette,
  wall: "#b98a5a", base: "#5b4330", band: "#7a5636", trim: "#8c6844", post: "#6e5035", pipe: "#7d6a58", glass: "#34404a", door: "#4a2f1c", roof: "#9c4f34", roofBase: "#6e5035",
  clothRed: "#b4483a", clothBlue: "#4f7396", clothOchre: "#c9a24a", stonePale: "#b9b4a8", stoneMid: "#8f8a80", kilnBrick: "#5a2e26", kilnBrickB: "#4a2a24", tarSmoke: "#55504c", trodden: "#b89e6c", troddenPale: "#c6ae7e", tuft: "#6d8a42", water: "#5f8ea0", straw: "#c9a85a", ropeDark: "#8f7444", paintRed: "#d0483a", paintOchre: "#e8b23c", paintBlue: "#4f86b8", barkPale: "#e3d3ac",
  ...Object.fromEntries(Object.entries(WALLS).map(([k, c]) => [`wall_${k}`, c])),
  ...Object.fromEntries(Object.entries(ROOFS).map(([k, c]) => [`roof_${k}`, c])),
};

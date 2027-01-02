/**
 * The "craft3" kit: the single tiles of the manufacture of age 3 (the growing building grow_craft3): the gate tower of
 * its start, its paved yard, way and decoration. Its workshops are houses two tiles wide (atelierHouses.ts).
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { turnPrim } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { rod } from "../camp/camp.ts";
import { bourg, wallBeams } from "../village/bourg.ts";
import { craft2, lookOf } from "./craft.ts";
import { decor, mug } from "./craftHouse.ts";
import { wheel } from "../forged/forgedParts.ts";
import { barrel, box, cyl, moved, sack, type Rng } from "../drawing/hameauOutils.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

// ---------- what the gate tower is made of ----------


/** An arched opening along N: dark inside, a ring of voussoirs. */
function arch(x: number, z: number, w: number, h: number, ring: string, y = -0.52, fill = "dark"): Primitive[] {
  const r = w / 2, spring = z + h - r;
  const out: Primitive[] = [box(fill, w, 0.03, h - r, x, y, z), rod([x, y - 0.014, spring], [x, y + 0.014, spring], r, r, fill, 14)];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    out.push(box(ring, 0.07, 0.055, 0.1, x - Math.cos(a) * (r + 0.02), y - 0.012, spring + Math.sin(a) * (r + 0.02) - 0.05, 0, 0, a - Math.PI / 2));
  }
  return out;
}

const guildSign = (x: number, y: number): Primitive[] => [
  box("woodDark", 0.08, 0.08, 1.5, x, y, 0), box("wIron", 0.42, 0.04, 0.04, x - 0.16, y, 1.42), box("wSawn", 0.34, 0.05, 0.3, x - 0.22, y, 1.0),
  ...wheel(x - 0.22, y - 0.04, 1.15, 0.09, "wIron", "wIron", { thick: 0.03, spokes: 4, teeth: 8 }),
];

const PAVE_TONES = ["pave", "paveB", "paveC"];

/** A paved floor of setts over x0..x1, y0..y1. */
function paving(x0 = -0.5, x1 = 0.5, y0 = -0.5, y1 = 0.5, shift = 0): Primitive[] {
  const nx = 5, ny = 5, w = (x1 - x0) / nx, d = (y1 - y0) / ny;
  const out: Primitive[] = [box("mortar", x1 - x0, y1 - y0, 0.016, (x0 + x1) / 2, (y0 + y1) / 2, 0)];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) out.push(box(PAVE_TONES[(i * 2 + j * 3 + shift + ((i * j) % 2)) % 3], w - 0.018, d - 0.018, 0.008, x0 + w * (i + 0.5), y0 + d * (j + 0.5), 0.016));
  }
  return out;
}

// ---------- the single tiles ----------

/** The court's gate tower: an arch of cut stone over the well's way, the clock, the slate spire and the guild's sign. */
function heart(): Primitive[] {
  const out: Primitive[] = [...paving()];
  for (let s = 0; s < 4; s++) {
    const face = [
      ...[-0.3, 0.3].map((x) => box("cut", 0.2, 0.18, 0.86, x, -0.31, 0)), ...[-0.3, 0.3].map((x) => box("cutTop", 0.23, 0.21, 0.07, x, -0.31, 0.72)),
      box("cut", 0.8, 0.14, 0.34, 0, -0.31, 1.0), ...arch(0, 0.6, 0.42, 0.42, "cutTop", -0.39),
      box("brick", 0.66, 0.12, 0.68, 0, -0.27, 1.34), ...wallBeams([-0.33, -0.34], [0.33, -0.34], [0, -1], 1.34, 0.68, 0.34),
      rod([0, -0.4, 1.7], [0, -0.37, 1.7], 0.17, 0.17, "plaster", 14), box("dark", 0.022, 0.012, 0.13, 0, -0.41, 1.7), box("dark", 0.09, 0.012, 0.022, 0.035, -0.41, 1.69),
    ];
    out.push(...face.map((p) => turnPrim(p, s)));
  }
  out.push(box("cutTop", 0.84, 0.84, 0.08, 0, 0, 1.3), box("cutTop", 0.76, 0.76, 0.08, 0, 0, 2.02));
  out.push({ shape: "lathe", sides: 4, phase: Math.PI / 4, role: "slate", pos: [0, 0, 2.1], profile: [[0.56, 0], [0.34, 0.3], [0, 0.95]] });
  out.push(rod([0, 0, 3.0], [0, 0, 3.3], 0.014, 0.01, "wIron", 4), box("copper", 0.26, 0.02, 0.09, 0.12, 0, 3.18));
  out.push(cyl("cut", 0.16, 0.24, 0, 0, 0, 10), cyl("water", 0.12, 0.006, 0, 0, 0.24, 10), ...guildSign(-0.3, 0.44));
  return out;
}

/** The yard: a tree in a stone planter, or goods waiting, or a lamp post. */
function yard(v: number, rng: Rng, params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const out = paving(-0.5, 0.5, -0.5, 0.5, v);
  if (v === 0) out.push(box("cut", 0.62, 0.62, 0.13, -0.08, -0.08, 0), box("soil", 0.5, 0.5, 0.012, -0.08, -0.08, 0.13), ...moved(craft2.generate({ ...params, kind: "yard" }, shape, ctx), 0, 0, 0.12));
  else if (v === 1) out.push(...barrel(-0.18, -0.16, 0.34, 0.13), ...barrel(0.08, -0.24, 0.28, 0.11), box("plankPale", 0.26, 0.26, 0.2, 0.18, 0.14, 0.024, 0.3), sack("fibre", -0.22, 0.2, 0.02, 0.18, rng));
  else out.push(box("cut", 0.16, 0.16, 0.14, 0.18, -0.18, 0), box("wIron", 0.045, 0.045, 0.85, 0.18, -0.18, 0.14), box("wLamp", 0.09, 0.09, 0.12, 0.18, -0.18, 0.99), box("wIron", 0.15, 0.15, 0.04, 0.18, -0.18, 1.11));
  return out;
}

function generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const kind = String(params.kind);
  let s = ctx.seed | 0;
  const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
  const v = lookOf(ctx.seed);
  if (kind === "yard") return yard(v, rng, params, shape, ctx);
  if (kind === "path") return [...paving(-0.5, 0.5, -0.5, 0.5, v), box("paveC", 0.16, 1.0, 0.006, v === 1 ? 0.2 : -0.2, 0, 0.022)];
  // decoration: the things of the workshops' age 2 squares, on a paved square
  if (kind === "worker") return [...paving(-0.47, 0.47, -0.47, 0.47, v), ...moved(decor(v + (shape.sides.includes("door") ? 3 : 0)).slice(1), 0, 0, 0.022), ...(v === 2 ? mug(0.3, -0.3, 0.02) : [])];
  return heart();
}

export const craft3: BuildingArchetype = {
  id: "craft3",
  label: "Growing manufactory of age 3: a tile of a workshop court (kind)",
  defaults: { ...craft2.defaults },
  palette: {
    ...bourg.palette,
    ...craft2.palette,
    cut: "#a8a395", cutTop: "#c2bdae", brick: "#96503c", brickB: "#84442f", brickPale: "#b4735a", dark: "#1d1510", slate: "#4b5663", slateB: "#3e4854", soil: "#5b4631",
    mortar: "#645f55", pave: "#97928a", paveB: "#89847a", paveC: "#a5a096", fibre: "#c9ae62",
    // the workers' cloths wear the trades' tints
    roof_loom: "#4f7468", roof_carpenter: "#7a3f36", roof_engraver: "#5a4038", roof_ropewalk: "#c28a3e", roof_kiln: "#3f4956",
  },
  materials: {
    ...craft2.materials,
    ...bourg.materials,
    slate: "tiles", slateB: "tiles", cut: "rock", cutTop: "rock", pave: "rock", paveB: "rock", paveC: "rock",
  },
  generate,
};

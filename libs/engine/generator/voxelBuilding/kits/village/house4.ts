/**
 * The "house4" kit: the stone storey of the growing house ("Étage de pierre", age 4), drawn for the same tiles as the
 * tall half-timbered storey of house3: three storeys of honey stone between cream bands, a slate roof of the same slope
 * and height, so that the two meet on one ridge.
 */
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../model/edges.ts";
import { turnPrim } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { rock, rod } from "../camp/camp.ts";
import { lookOf } from "../crafts/craft.ts";
import { beam, box, cyl, type Rng } from "../drawing/hameauOutils.ts";
import type { Profile } from "../tiles/house.ts";
import { courses, crest, type Ends, house3, notchCorners, outerSides, ridgeLine, rngOf, roofOver, slab } from "./house3.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { endsOf } from "../tiles/house.ts";

/** The walls' face, the roof over them: those of the tall half-timbered storey. */
const F = 0.48, Z = 3, PITCH = 1.25, EAVE = 0.11, CAP = PITCH * (1 + EAVE);

/** The dressed stones of a corner, long and short by turns. */
const quoins = (): Primitive[] =>
  Array.from({ length: 18 }, (_, i) => box("cream", i % 2 ? 0.14 : 0.21, i % 2 ? 0.21 : 0.14, 0.12, -F + (i % 2 ? 0.055 : 0.09), -F + (i % 2 ? 0.09 : 0.055), 0.2 + i * 0.152));

/** A tall window in a cream frame, round-headed if asked; shutters, a box of flowers. */
function pane4(x: number, z: number, w: number, h: number, rng: Rng, more: { arch?: boolean; shutter?: boolean; flowers?: boolean } = {}): Primitive[] {
  const y = -F - 0.015, lit = rng() < 0.3 ? "lit" : "glass";
  const out: Primitive[] = [box("cream", w + 0.08, 0.035, h + 0.07, x, y, z - 0.03), box(lit, w, 0.035, h, x, y - 0.008, z), box("cream", w + 0.13, 0.08, 0.04, x, y - 0.02, z - 0.05)];
  if (more.arch) out.push(rod([x, y + 0.01, z + h], [x, y - 0.018, z + h], w / 2 + 0.04, w / 2 + 0.04, "cream", 12), rod([x, y, z + h], [x, y - 0.026, z + h], w / 2, w / 2, lit, 12));
  out.push(box("cream", 0.016, 0.03, h, x, y - 0.018, z), box("cream", w, 0.03, 0.016, x, y - 0.018, z + h * 0.55));
  if (more.shutter) out.push(...[-1, 1].map((s) => box("shutter4", w * 0.44, 0.03, h + 0.02, x + s * (w * 0.74 + 0.045), y - 0.008, z - 0.01)));
  if (more.flowers) {
    out.push(box("iron", w + 0.08, 0.09, 0.06, x, y - 0.05, z - 0.04));
    for (let i = 0; i < 4; i++) out.push(rock(["flowerR", "leafB", "flowerR", "leafC"][i], x - w / 2 + (w * i) / 3, y - 0.055, z + 0.035, 0.045, 0.04, 0.035, rng, 0.25, 0));
  }
  return out;
}

/** The town door: two steps, a round arch of cream stones, a lamp beside it. */
const door4 = (): Primitive[] => {
  const y = -F - 0.02;
  return [
    box("cream", 0.46, 0.05, 0.6, 0, y, 0.06), rod([0, y + 0.02, 0.64], [0, y - 0.025, 0.64], 0.23, 0.23, "cream", 14),
    box("door4", 0.32, 0.05, 0.58, 0, y - 0.012, 0.06), rod([0, y, 0.64], [0, y - 0.037, 0.64], 0.16, 0.16, "door4", 14),
    box("iron", 0.012, 0.02, 0.6, 0, y - 0.034, 0.08), box("gold", 0.035, 0.03, 0.035, 0.05, y - 0.045, 0.36),
    box("cream", 0.6, 0.24, 0.05, 0, -F - 0.1, 0), box("cream", 0.5, 0.14, 0.05, 0, -F - 0.06, 0.05),
    box("lit", 0.07, 0.07, 0.1, -0.35, -F - 0.09, 0.62), box("iron", 0.1, 0.1, 0.025, -0.35, -F - 0.09, 0.72),
  ];
};

/** A shop window under its striped awning. */
const shop = (): Primitive[] => [
  box("cream", 0.66, 0.04, 0.58, 0, -F - 0.012, 0.2), box("lit", 0.56, 0.04, 0.44, 0, -F - 0.022, 0.28), ...[-0.1, 0.1].map((x) => box("cream", 0.025, 0.03, 0.44, x, -F - 0.034, 0.28)),
  ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? "cream" : "awning", 0.115, 0.27, 0.025, -0.2875 + i * 0.115, -F - 0.13, 0.76, 0, 0.5)),
];

/** The balcony of the first floor: a slab on two corbels, an iron rail. */
const balcony = (): Primitive[] => [
  box("cream", 0.74, 0.2, 0.05, 0, -F - 0.1, 1.08), ...[-0.26, 0.26].map((x) => box("creamD", 0.07, 0.13, 0.09, x, -F - 0.06, 0.99)),
  box("iron", 0.72, 0.02, 0.025, 0, -F - 0.19, 1.34), ...Array.from({ length: 9 }, (_, i) => box("iron", 0.014, 0.014, 0.22, -0.352 + i * 0.088, -F - 0.19, 1.13)),
  ...[-0.35, 0.35].map((x) => box("iron", 0.02, 0.2, 0.025, x, -F - 0.1, 1.34)),
];

/** One wall, along N, from the ground to the eaves. */
function side(v: number, way: boolean, ends: Ends, rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("honey4", 0, Z, F, ends), slab("creamD", 0, 0.16, F + 0.03, ends, 0.11), slab("cream", 1, 1.07, F + 0.025, ends, 0.11), slab("cream", 2, 2.05, F + 0.02, ends, 0.11), slab("cream", 2.9, 3, F + 0.05, ends, 0.13)];
  for (let i = 0; i < 9; i++) out.push(box(i % 2 ? "honey4B" : "honey4C", 0.12, 0.012, 0.07, rng() * 0.7 - 0.35, -F - 0.003 - i * 0.0002, 0.22 + rng() * 2.6));
  if (ends.w) out.push(...quoins());
  if (way) out.push(...door4());
  else if (v === 1) out.push(...shop());
  else out.push(...[-0.2, 0.2].flatMap((x) => pane4(x, 0.36, 0.18, 0.36, rng, { arch: true })));
  if (v === 0 || way) out.push(...pane4(0, 1.16, 0.26, 0.56, rng, { shutter: true }), ...balcony());
  else out.push(...[-0.2, 0.2].flatMap((x) => pane4(x, 1.3, 0.18, 0.46, rng, { flowers: v === 1 })));
  out.push(...(v === 2 ? pane4(0, 2.26, 0.24, 0.42, rng, { shutter: true, flowers: true }) : [-0.2, 0.2].flatMap((x) => pane4(x, 2.26, 0.17, 0.38, rng, { arch: true }))));
  return out;
}

/** A gable of stone steps over the wall along N, its own slates running back into the roof. */
function stepped(): Primitive[] {
  const y = -0.56, w = 0.46, h = 0.84, z = Z - 0.02;
  const back: HullPrim = { shape: "hull", role: "slate4", planes: [[0, -1, 0, -y], [0, 1, 0, y + 0.5], [0, 0, -1, -z], [h / w, 0, 1, z + h], [-h / w, 0, 1, z + h]] };
  const out: Primitive[] = [back];
  for (let i = 0; i < 5; i++) {
    const half = w * (1 - i / 5) + 0.02, at = z + (i * h) / 5;
    out.push(box("honey4", half * 2, 0.1, h / 5 + 0.05, 0, y, at), ...[-1, 1].map((s) => box("cream", 0.13, 0.14, 0.045, s * (half - 0.05), y, at + h / 5 + 0.05)));
  }
  return [...out, box("cream", 0.2, 0.03, 0.28, 0, y - 0.05, z + 0.26), box("lit", 0.13, 0.03, 0.2, 0, y - 0.062, z + 0.3), box("cream", 0.16, 0.14, 0.05, 0, y, z + h + 0.09)];
}

/** A dormer on the slope of side N, under a little slate gable. */
function dormer4(rng: Rng): Primitive[] {
  const z = Z + PITCH * 0.2, y = -0.4, w = 0.2, h = 0.2, top = z + 0.32;
  const cover: HullPrim = { shape: "hull", role: "slate4R", planes: [[0, -1, 0, -y + 0.05], [0, 1, 0, y + 0.42], [0, 0, -1, -top], [h / w, 0, 1, top + h], [-h / w, 0, 1, top + h]] };
  return [box("cream", 0.3, 0.34, 0.33, 0, y + 0.17, z), box(rng() < 0.5 ? "lit" : "glass", 0.18, 0.03, 0.22, 0, y - 0.006, z + 0.07), box("cream", 0.016, 0.03, 0.22, 0, y - 0.014, z + 0.07), cover];
}

const chimney4 = (x: number, y: number, z: number, h: number): Primitive[] => [
  box("rosy4", 0.26, 0.19, h, x, y, z), box("cream", 0.32, 0.25, 0.06, x, y, z + h), ...[-0.07, 0.07].map((d) => cyl("rosy4", 0.04, 0.1, x + d, y, z + h + 0.06, 6, 0.032)),
];

function stoneTile(shape: TileShape, v: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [], outer = outerSides(shape), profile: Profile = [[PITCH, 0]];
  for (const s of outer) out.push(...side((v + s) % 3, shape.sides[s] === "door", endsOf(shape, s), rng).map((p) => turnPrim(p, s)));
  // an inner corner: the two walls meet, their bands too
  for (const [a, b] of notchCorners(shape)) {
    const fill = (role: string, f: number, z0: number, z1: number) => box(role, 0.58 - f, 0.58 - f, z1 - z0, a * (f + 0.42 + 0.0) / 2 + a * 0.04, b * (f + 0.42) / 2 + b * 0.04, z0);
    out.push(fill("honey4", F, 0, Z), fill("creamD", F - 0.03, 0, 0.16), fill("cream", F - 0.025, 1, 1.07), fill("cream", F - 0.02, 2, 2.05), fill("cream", F - 0.05, 2.9, 3));
  }
  out.push(...roofOver(shape, profile, Z, CAP, EAVE, "slate4", "creamD"), ...courses(shape, profile, Z, CAP, EAVE, "slate4C", 8), ...ridgeLine(shape, PITCH, CAP, EAVE, Z, "slate4R"));
  for (const s of outer) {
    const e = endsOf(shape, s), x0 = e.w ? -0.5 - EAVE : -0.5, x1 = e.e ? 0.5 + EAVE : 0.5;
    out.push(turnPrim(box("cream", x1 - x0, 0.05, 0.06, (x0 + x1) / 2, -0.5 - EAVE, Z - 0.04), s));
    if (!e.w) continue;
    const d = outer.length > 2 || e.e ? 0.5 + EAVE : 1 + EAVE, c = -0.5 - EAVE;
    out.push(turnPrim(beam("slate4R", [c, c, Z + 0.02], [c + d, c + d, Z + Math.min(CAP, d * PITCH) + 0.02], 0.055), s));
  }
  if (!outer.length) return notchCorners(shape).length ? out : [...out, ...crest(Z + CAP - 0.02, "slate4", "slate4R")];
  const way = shape.sides.indexOf("door"), s0 = [0, 3, 1, 2].find((s) => isOuter(shape.sides[s]))!, s = way >= 0 ? way : s0;
  if (way >= 0 || v === 0) out.push(...stepped().map((p) => turnPrim(p, s)));
  else out.push(...dormer4(rng).map((p) => turnPrim(p, s)));
  if (v === 1) out.push(...chimney4(0.26, 0.06, Z + 0.6, 0.85).map((p) => turnPrim(p, s)));
  return out;
}

export const house4: BuildingArchetype = {
  id: "house4",
  label: "The stone storey of the growing house, age 4: honey stone, cream bands, slates",
  defaults: { shade: { faceJitter: 0.03, heightAO: 0.12 } },
  palette: {
    ...house3.palette,
    honey4: "#d8bd86", honey4B: "#c9ab72", honey4C: "#e3cd9e", cream: "#efe6cf", creamD: "#b9ad93", rosy4: "#b9704f", slate4: "#4b5060", slate4C: "#3a3e4c", slate4R: "#333743",
    door4: "#4a2234", shutter4: "#4a6a86", awning: "#a8403a", iron: "#2d2f36",
  },
  materials: { ...house3.materials, honey4: "masonry", honey4B: "masonry", honey4C: "masonry", cream: "rock", creamD: "rock", rosy4: "masonry", slate4: "tiles", slate4C: "tiles", slate4R: "tiles", door4: "wood", shutter4: "wood" },
  generate: (_params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] => stoneTile(shape, lookOf(ctx.seed), rngOf(ctx.seed)),
};

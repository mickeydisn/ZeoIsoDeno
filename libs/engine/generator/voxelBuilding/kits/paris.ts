/**
 * The town of pale stone (kit "paris"): apartment blocks standing side by side (3 x 3, front to the south,
 * shared side walls), the corner block with its cut corner, and the things of the square and pavements.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { BuildingArchetype } from "./kit.ts";
import { dormer, facade } from "./facade.ts";
import { SIZE } from "./scaleTable.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";
import { pieceArchetype, type Piece, rod } from "./worksParts.ts";
import { WORKS_MATERIALS, WORKS_PALETTE } from "./worksPalette.ts";

const SHUTTERS = ["shutGreen", "shutGrey", "shutBrown", "shutBlue", "shutPale"];
const CLOTHS = ["clothRed", "clothGreen", "clothOchre", "clothBlue", "clothCream"];
const STONES = ["stoneA", "stoneB", "stoneC", "stoneD", "stoneE"];
const pick = <T>(rng: Rng, list: T[]) => list[Math.floor(rng() * list.length) % list.length];

/** A solid over the ground plan `walls` (planes [nx, ny, d]), from z0 to z1, its chosen sides leaning in by `lean`. */
function solid(role: string, walls: [number, number, number, boolean][], z0: number, z1: number, lean = 0): Primitive {
  const h = z1 - z0;
  return {
    shape: "hull", role,
    planes: [[0, 0, 1, z1], [0, 0, -1, -z0], ...walls.map(([nx, ny, d, slope]): [number, number, number, number] => slope && lean ? [nx * h, ny * h, lean, d * h + lean * z0] : [nx, ny, 0, d])],
  };
}

/** A brick chimney stack across the roof, with its row of clay pots. */
function chimney(x: number, y: number, z: number, len: number, h: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("brickOld", 0.13, len, h, x, y, z), box("sill", 0.17, len + 0.04, 0.035, x, y, z + h)];
  for (let v = -len / 2 + 0.06; v < len / 2 - 0.02; v += 0.1) out.push(cyl("clay", 0.042, 0.11 + rng() * 0.07, x, y + v, z + h + 0.035, 6, 0.033));
  return out;
}

/** The roof of zinc: the steep mansard, the flat top with its seams, a lantern or a hatch. */
function roof(walls: [number, number, number, boolean][], z: number, rng: Rng, terrace = false): Primitive[] {
  if (terrace) { // a flat roof behind its stone parapet, with a skylight and vent pipes
    const out: Primitive[] = [solid("sill", walls, z, z + 0.1), solid("tar", walls.map(([nx, ny, d, s]) => [nx, ny, d - 0.1, s]), z + 0.1, z + 0.12), box("glass", 0.5, 0.36, 0.08, -0.4, 0.1, z + 0.12)];
    for (const x of [0.4, 0.7, 1]) out.push(cyl("zincPale", 0.05, 0.2 + rng() * 0.1, x, -0.4, z + 0.12, 6));
    return out;
  }
  const inner = walls.map(([nx, ny, d, s]): [number, number, number, boolean] => [nx, ny, s ? d - 0.24 : d, s]);
  const out: Primitive[] = [solid(pick(rng, ["zinc", "zinc", "zincPale", "slate", "slateWarm"]), walls, z, z + 0.46, 0.24), solid("zincPale", inner, z + 0.46, z + 0.62, 0.55)];
  for (let x = -1; x <= 0.6; x += 0.4) out.push(box("zinc", 0.025, 0.75, 0.02, x, 0, z + 0.625));
  out.push(box("zincPale", 0.34, 0.26, 0.08, -0.6 + rng(), -0.25 + rng() * 0.3, z + 0.62), box("glass", 0.24, 0.18, 0.02, -0.5 + rng() * 0.8, 0.15, z + 0.63));
  return out;
}

const FRONT = 1.24, BACK = -1.22;

/** One apartment block; `kind` sets its height and bays, the chance its colours and shops. */
const block = (kind: number): Piece => (rng) => {
  // storeys at a person's size (kits/scaleTable.ts): few of them, tall, so the block keeps its height
  const floors = [2, 3, 2, 2, 3][kind], bays = [5, 4, 4, 5, 5][kind], ground = SIZE.shopStorey, step = SIZE.storey;
  const stone = kind === 3 ? "stoneBrick" : STONES[(kind + Math.floor(rng() * 2)) % 5], shutter = pick(rng, SHUTTERS), z = ground + floors * step;
  const shops = [pick(rng, CLOTHS), rng() < 0.35 ? "" : pick(rng, CLOTHS), ...(kind % 2 ? [] : [rng() < 0.5 ? "" : pick(rng, CLOTHS)])];
  // the paved plot: no grass between a house and its pavement or its courtyard
  const out: Primitive[] = [box("yardStone", 3, 3, 0.04, 0, 0, 0), box(stone, 3, FRONT - BACK, z, 0, (FRONT + BACK) / 2, 0)];
  out.push(...facade({ a: [-1.48, FRONT], b: [1.48, FRONT], ground, step, floors, bays, shutter, balconies: floors > 2 ? [2, floors] : [2], shops }));
  // the street door, in the middle of the front, in its stone frame
  out.push(box("sill", 0.46, 0.05, SIZE.door + 0.09, 0, FRONT + 0.035, 0.02), box("shopWood", 0.36, 0.05, SIZE.door, 0, FRONT + 0.055, 0.02), box("iron", 0.012, 0.012, SIZE.door - 0.04, 0, FRONT + 0.085, 0.02));
  out.push(...facade({ a: [1.45, BACK], b: [-1.45, BACK], ground, step, floors, bays: 5, shutter }));
  // the end walls have their few windows too: they show at the end of a row
  for (let k = 0; k < floors; k++) {
    for (const x of [-1.487, 1.487]) for (const y of [-0.55, 0.45]) out.push(box("sill", 0.014, 0.25, 0.56, x, y, ground + k * step + 0.08), box("glass", 0.022, 0.19, 0.5, x, y, ground + k * step + 0.11));
  }
  const terrace = rng() < 0.18;
  out.push(...roof([[0, 1, FRONT, true], [0, -1, -BACK, true], [1, 0, 1.5, false], [-1, 0, 1.5, false]], z, rng, terrace));
  if (!terrace) for (let i = 0; i < bays; i += kind === 1 ? 1 : 2) {
    const u = (i + (kind === 1 ? 0.5 : 1)) * (2.96 / bays);
    out.push(...dormer([-1.48, FRONT], [1.48, FRONT], Math.min(2.8, u), 0.12, z + 0.08));
  }
  if (!terrace) for (const u of [0.6, 1.5, 2.3]) out.push(...dormer([1.48, BACK], [-1.48, BACK], u, 0.12, z + 0.08));
  // the party walls rise over the roof, with the stacks on them
  for (const x of [-1.41, 1.41]) out.push(box(stone, 0.12, 1.5, 0.52, x, 0.02, z), box("sill", 0.14, 1.54, 0.03, x, 0.02, z + 0.52), ...chimney(x, -0.3 + rng() * 0.6, z + 0.5, 0.45 + rng() * 0.25, 0.22 + rng() * 0.14, rng));
  out.push(...chimney(-0.7 + rng() * 0.5, -0.45, z + 0.55, 0.3 + rng() * 0.3, 0.22, rng));
  if (rng() < 0.7) out.push(...chimney(0.3 + rng() * 0.6, -0.1 - rng() * 0.3, z + 0.55, 0.3, 0.2, rng));
  if (rng() < 0.6) out.push(box("skylight", 0.3, 0.22, 0.05, -0.2 + rng() * 0.5, 0.35, z + 0.62));
  return out;
};

/** The corner block: two street fronts (south and east) and the cut corner between them. */
const corner: Piece = (rng) => {
  const floors = 3, ground = SIZE.shopStorey, step = SIZE.storey, z = ground + floors * step, stone = pick(rng, STONES), shutter = pick(rng, SHUTTERS), cloth = pick(rng, CLOTHS);
  const F = 1.24, C = 0.6, k = Math.SQRT1_2;
  const walls: [number, number, number, boolean][] = [[0, 1, F, true], [1, 0, F, true], [k, k, (F + C) * k, true], [-1, 0, 1.5, false], [0, -1, 1.5, false]];
  const out: Primitive[] = [box("yardStone", 3, 3, 0.04, 0, 0, 0), solid(stone, walls, 0, z), ...roof(walls, z, rng)];
  const sides: [[number, number], [number, number], number][] = [[[-1.48, F], [C, F], 3], [[C, F], [F, C], 1], [[F, C], [F, -1.48], 3]];
  for (const [a, b, bays] of sides) {
    out.push(...facade({ a, b, ground, step, floors, bays, shutter, balconies: [2, 3], shops: bays > 2 ? [cloth, pick(rng, CLOTHS)] : [cloth] }));
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < bays; i += 2) out.push(...dormer(a, b, (i + 0.5) * len / bays, 0.12, z + 0.08));
  }
  // the little dome of the corner
  out.push(cyl("zinc", 0.3, 0.22, 0.72, 0.72, z + 0.42, 10), { shape: "lathe", sides: 10, role: "zinc", pos: [0.72, 0.72, z + 0.64], profile: [[0.34, 0], [0.27, 0.18], [0.12, 0.3], [0.03, 0.36], [0, 0.55]] });
  for (const x of [-1.41]) out.push(box(stone, 0.12, 2, 0.52, x, 0, z), ...chimney(x, 0.2, z + 0.5, 0.6, 0.3, rng));
  out.push(...chimney(-0.45, -0.8, z + 0.55, 0.55, 0.25, rng), ...chimney(0.35, -0.55, z + 0.55, 0.4, 0.22, rng));
  return out;
};

/** The fountain of the square: a round stone basin (a ring, so its water shows), two bowls, a bronze figure. */
const fountain: Piece = () => {
  const out: Primitive[] = [box("paveStone", 2, 2, 0.085, 0, 0, 0), cyl("basinStone", 0.99, 0.1, 0, 0, 0, 24), cyl("water", 0.84, 0.012, 0, 0, 0.13, 24)];
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, c = Math.cos(a), s = Math.sin(a);
    out.push(box("basinStone", 0.13, 0.245, 0.24, c * 0.86, s * 0.86, 0, a), box("basinRim", 0.17, 0.262, 0.04, c * 0.865, s * 0.865, 0.24, a));
  }
  out.push(
    cyl("basinStone", 0.2, 0.55, 0, 0, 0.1, 10, 0.13), cyl("basinRim", 0.16, 0.1, 0, 0, 0.62, 12, 0.48), cyl("water", 0.43, 0.012, 0, 0, 0.72, 16),
    cyl("basinStone", 0.09, 0.42, 0, 0, 0.68, 8), cyl("basinRim", 0.08, 0.07, 0, 0, 1.08, 10, 0.24), cyl("bronze", 0.09, 0.3, 0, 0, 1.15, 7, 0.03),
    { shape: "blob", detail: 0, role: "bronze", pos: [0, 0, 1.52], scale: [0.06, 0.06, 0.07] }, rod([0, 0, 1.38], [0.18, 0.04, 1.55], 0.018, 0.012, "bronze", 5),
  );
  return out;
};

/** A newspaper kiosk: dark green, a dome of zinc. */
const kiosk: Piece = () => [
  cyl("kiosk", 0.3, 0.5, 0, 0, 0, 8), cyl("lamp", 0.305, 0.16, 0, 0, 0.24, 8), cyl("kiosk", 0.46, 0.05, 0, 0, 0.5, 8, 0.4),
  { shape: "lathe", sides: 8, role: "zinc", pos: [0, 0, 0.55], profile: [[0.38, 0], [0.28, 0.16], [0.08, 0.26], [0, 0.4]] },
  box("paper", 0.34, 0.06, 0.05, 0, 0.33, 0.22), box("clothCream", 0.2, 0.012, 0.18, -0.05, 0.305, 0.04),
];

/** The advertising column: posters, a green cap. */
const column: Piece = (rng) => {
  const out: Primitive[] = [cyl("kiosk", 0.2, 0.1, 0, 0, 0, 10), cyl("poster", 0.17, 0.72, 0, 0, 0.1, 10), cyl("kiosk", 0.23, 0.05, 0, 0, 0.82, 10),
    { shape: "lathe", sides: 10, role: "kiosk", pos: [0, 0, 0.87], profile: [[0.21, 0], [0.13, 0.12], [0.03, 0.18], [0, 0.3]] }];
  for (let i = 0; i < 6; i++) out.push(box(pick(rng, CLOTHS), 0.11, 0.012, 0.2 + rng() * 0.14, Math.cos(i * 1.05) * 0.172, Math.sin(i * 1.05) * 0.172, 0.2 + rng() * 0.3, i * 1.05 + Math.PI / 2));
  return out;
};

/** A carriage with its horse, standing along x. */
const carriage: Piece = () => {
  const out: Primitive[] = [box("shopWood", 0.72, 0.4, 0.26, -0.35, 0, 0.2), box("iron", 0.5, 0.42, 0.32, -0.38, 0, 0.46), box("dark", 0.56, 0.46, 0.04, -0.38, 0, 0.78), box("glass", 0.16, 0.425, 0.2, -0.38, 0, 0.53)];
  for (const x of [-0.62, -0.08]) for (const y of [-0.23, 0.23]) out.push(rod([x, y - 0.02, 0.17], [x, y + 0.02, 0.17], 0.17, 0.17, "dark", 9), rod([x, y - 0.03, 0.17], [x, y + 0.03, 0.17], 0.04, 0.04, "brass", 6));
  out.push(box("horse", 0.45, 0.17, 0.2, 0.52, 0, 0.27), rod([0.7, 0, 0.42], [0.84, 0, 0.66], 0.065, 0.05, "horse", 6), box("horse", 0.18, 0.09, 0.09, 0.88, 0, 0.62), rod([0, -0.1, 0.3], [0.4, -0.1, 0.35], 0.012, 0.012, "iron", 4));
  for (const x of [0.36, 0.68]) for (const y of [-0.06, 0.06]) out.push(box("horse", 0.045, 0.045, 0.29, x, y, 0));
  return out;
};

/** Café tables on the pavement, with their chairs and a parasol. */
const cafe: Piece = (rng) => {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.25, -0.2], [0.22, 0.05], [-0.15, 0.28]]) {
    out.push(cyl("iron", 0.015, 0.2, x, y, 0, 5), cyl("sill", 0.1, 0.02, x, y, 0.2, 9));
    for (const s of [-1, 1]) out.push(box("shopWood", 0.08, 0.08, 0.12, x + s * 0.15, y, 0), box("shopWood", 0.02, 0.08, 0.13, x + s * 0.19, y, 0.11));
  }
  out.push(cyl("iron", 0.012, 0.55, 0.22, 0.05, 0.2, 4), cyl(pick(rng, CLOTHS), 0.27, 0.12, 0.22, 0.05, 0.62, 8, 0.02));
  return out;
};

/** A street tree in its iron grate: a full dull crown (the street trims some square, see streetSheet). */
const tree: Piece = (rng) => {
  const out: Primitive[] = [box("earthDark", 0.44, 0.44, 0.012, 0, 0, 0), cyl("log", 0.06, 0.66, 0, 0, 0, 6, 0.038)];
  // the iron grid at the foot: its frame and bars
  for (let v = -0.18; v <= 0.19; v += 0.09) out.push(box("iron", 0.018, 0.44, 0.01, v, 0, 0.012));
  for (const y of [-0.22, 0.22]) out.push(box("iron", 0.46, 0.022, 0.014, 0, y, 0.012));
  const leaf = () => (rng() < 0.5 ? "foliage" : "foliageB");
  const clump = (x: number, y: number, z: number, rx: number, rz: number) =>
    out.push({ shape: "blob", detail: 1, role: leaf(), pos: [x, y, z], scale: [rx, rx, rz], jitter: 0.26, seed: Math.floor(rng() * 999) });
  clump(0, 0, 0.98, 0.42, 0.36);
  for (let i = 0; i < 6; i++) clump(Math.cos(i * 1.05) * 0.245, Math.sin(i * 1.05) * 0.245, 0.82 + rng() * 0.3, 0.23, 0.19);
  for (let i = 0; i < 9; i++) clump(Math.cos(i * 0.7 + 0.4) * 0.3 * rng(), Math.sin(i * 0.7 + 0.4) * 0.3, 1.02 + rng() * 0.22, 0.14, 0.12);
  clump(0.03, -0.03, 1.27, 0.25, 0.2);
  return out;
};

/** A cast iron street lamp. */
const lamp: Piece = () => [
  cyl("kiosk", 0.07, 0.12, 0, 0, 0, 8, 0.045), cyl("kiosk", 0.032, 1.15, 0, 0, 0.12, 6, 0.022), box("kiosk", 0.24, 0.025, 0.025, 0, 0, 1.1),
  cyl("lamp", 0.06, 0.17, 0, 0, 1.27, 6, 0.11), cyl("kiosk", 0.14, 0.09, 0, 0, 1.44, 6, 0.01),
];

/** A bench of wood slats on iron feet, facing south. */
const bench: Piece = () => [
  box("shopWood", 0.6, 0.16, 0.03, 0, 0, 0.14), box("shopWood", 0.6, 0.03, 0.12, 0, -0.09, 0.19),
  ...[-0.25, 0.25].flatMap((x) => [box("iron", 0.03, 0.18, 0.14, x, 0, 0), box("iron", 0.03, 0.02, 0.2, x, -0.09, 0.12)]),
];

export const PARIS_PIECES: Record<string, Piece> = {
  immeuble_a: block(0), immeuble_b: block(1), immeuble_c: block(2), immeuble_d: block(3), immeuble_e: block(4), immeuble_coin: corner,
  fontaine_paris: fountain, kiosque: kiosk, colonne_affiches: column, caleche: carriage, cafe_terrasse: cafe,
  arbre_rue: tree, reverbere: lamp, banc_rue: bench,
};

const PALETTE: Record<string, string> = {
  ...WORKS_PALETTE,
  stoneA: "#b9ae94", stoneB: "#a99d84", stoneC: "#c3bba6", stoneD: "#b0a08a", stoneE: "#948b7c", stoneBrick: "#9c7a64", yardStone: "#77726a", sill: "#c6bfac", cut: "#b2a890", cutB: "#958b76",
  zinc: "#525a60", zincPale: "#656b6e", slate: "#3d444d", skylight: "#9aa4a6", brickOld: "#83503f", clay: "#a8583a", glass: "#2c3a42", iron: "#2b2e2f", shopWood: "#45362a",
  shutGreen: "#56665a", shutGrey: "#8a8c87", shutBrown: "#6a5040", shutBlue: "#566675", shutPale: "#a8a495",
  clothRed: "#7e4438", clothGreen: "#4c5e47", clothOchre: "#9a7b45", clothBlue: "#465766", clothCream: "#b2a586",
  bronze: "#4f6558", water: "#6b979c", basinStone: "#c4bca9", basinRim: "#d8d1bf", paveStone: "#8d887c", slateWarm: "#4a4340", tar: "#3a3936", shopGlass: "#2c3a42", kiosk: "#2f4035", poster: "#a89c80", horse: "#4a3426", foliage: "#6a7440", foliageB: "#56632f",
};

const base = pieceArchetype("paris", "Town of pale stone", PARIS_PIECES, false);
export const paris: BuildingArchetype = {
  ...base,
  palette: PALETTE,
  materials: {
    ...WORKS_MATERIALS,
    stoneA: "plaster", stoneB: "plaster", stoneC: "plaster", stoneD: "plaster", stoneE: "plaster", stoneBrick: "brickwork", yardStone: "concrete", sill: "plain", cut: "concrete", cutB: "concrete",
    zinc: "zinc", zincPale: "zinc", slate: "slate", slateWarm: "slate", tar: "asphalt", shopGlass: "shopglass", water: "plain", basinStone: "concrete", basinRim: "plain", paveStone: "concrete", brickOld: "brickwork", clay: "plain", glass: "glass", shopWood: "wood", foliage: "leaf", foliageB: "leaf",
  },
};

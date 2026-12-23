/**
 * The town of pale stone (kit "paris"): apartment blocks standing side by side (3 x 3, front to the south,
 * shared side walls), the corner block with its cut corner, and the things of the square and pavements.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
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

/** A newspaper kiosk, a shop of the street: tall and wide on its cell, a red awning, a zinc dome. */
const kiosk: Piece = () => [
  cyl("kiosk", 0.38, 0.95, 0, 0, 0, 8), cyl("lamp", 0.385, 0.34, 0, 0, 0.4, 8), cyl("clothRed", 0.49, 0.14, 0, 0, 0.9, 8, 0.4), cyl("kiosk", 0.4, 0.1, 0, 0, 1.04, 8),
  { shape: "lathe", sides: 8, role: "zinc", pos: [0, 0, 1.14], profile: [[0.42, 0], [0.32, 0.26], [0.1, 0.44], [0, 0.66]] },
  box("paper", 0.46, 0.08, 0.09, 0, 0.4, 0.4), box("clothCream", 0.3, 0.02, 0.34, -0.06, 0.385, 0.03), cyl("brass", 0.06, 0.12, 0, 0, 1.78, 6, 0.01),
];

/** The theatre column, a shop of the street: thick and tall, bright posters, a green cap with a gold tip. */
const column: Piece = (rng) => {
  const out: Primitive[] = [cyl("kiosk", 0.4, 0.16, 0, 0, 0, 10), cyl("poster", 0.32, 1.25, 0, 0, 0.16, 10), cyl("clothRed", 0.44, 0.12, 0, 0, 1.41, 10),
    { shape: "lathe", sides: 10, role: "kiosk", pos: [0, 0, 1.53], profile: [[0.4, 0], [0.26, 0.22], [0.07, 0.34], [0, 0.56]] }, cyl("brass", 0.06, 0.12, 0, 0, 2.03, 6, 0.01)];
  for (let i = 0; i < 6; i++) out.push(box(pick(rng, CLOTHS), 0.22, 0.02, 0.45 + rng() * 0.3, Math.cos(i * 1.05) * 0.325, Math.sin(i * 1.05) * 0.325, 0.32 + rng() * 0.3, i * 1.05 + Math.PI / 2));
  return out;
};

/** A horse in harness along x, its feet at `x`: barrel, chest and rump, arched neck, long head, mane and tail. */
const horse = (x: number, coat: string): Primitive[] => {
  const mass = (dx: number, z: number, rx: number, ry: number, rz: number): Primitive => ({ shape: "blob", detail: 1, role: coat, pos: [x + dx, 0, z], scale: [rx, ry, rz], jitter: 0.03, seed: 3 });
  const out: Primitive[] = [mass(0, 0.38, 0.23, 0.1, 0.105), mass(-0.15, 0.4, 0.12, 0.105, 0.115), mass(0.16, 0.39, 0.1, 0.095, 0.115)];
  out.push(rod([x + 0.18, 0, 0.42], [x + 0.31, 0, 0.6], 0.08, 0.05, coat, 8), rod([x + 0.29, 0, 0.62], [x + 0.43, 0, 0.51], 0.052, 0.034, coat, 8));
  for (const y of [-0.025, 0.025]) out.push(rod([x + 0.29, y, 0.64], [x + 0.3, y, 0.7], 0.014, 0.004, coat, 5));
  out.push(rod([x + 0.13, 0, 0.5], [x + 0.27, 0, 0.67], 0.028, 0.024, "mane", 6), rod([x - 0.25, 0, 0.44], [x - 0.33, 0, 0.18], 0.028, 0.018, "mane", 6));
  // the legs, two of them in a step
  for (const [dx, y, step] of [[0.17, 0.055, 0.06], [0.17, -0.055, -0.02], [-0.17, 0.055, -0.05], [-0.17, -0.055, 0.03]]) {
    out.push(rod([x + dx, y, 0.34], [x + dx + step * 0.4, y, 0.17], 0.042, 0.024, coat, 6), rod([x + dx + step * 0.4, y, 0.17], [x + dx + step, y, 0.03], 0.022, 0.018, coat, 6), cyl("dark", 0.028, 0.035, x + dx + step, y, 0, 6, 0.022));
  }
  out.push(rod([x + 0.17, -0.085, 0.3], [x + 0.12, -0.07, 0.52], 0.02, 0.02, "leather", 5), rod([x + 0.17, 0.085, 0.3], [x + 0.12, 0.07, 0.52], 0.02, 0.02, "leather", 5));
  for (const y of [-0.12, 0.12]) out.push(rod([x - 0.36, y, 0.3], [x + 0.18, y, 0.36], 0.012, 0.012, "shopWood", 5));
  return out;
};

/** A carriage with its horse and its coachman, standing along x: painted body, pale roof, spoked wheels, lamps. */
const carriage: Piece = (rng) => {
  const paint = pick(rng, ["coachRed", "coachGreen", "coachBlue"]), coat = pick(rng, ["horse", "horseBay", "horseGrey"]);
  const out: Primitive[] = [box("shopWood", 0.98, 0.3, 0.04, -0.42, 0, 0.22), box(paint, 0.56, 0.4, 0.2, -0.56, 0, 0.27), box(paint, 0.62, 0.42, 0.05, -0.56, 0, 0.47), box("brass", 0.63, 0.43, 0.014, -0.56, 0, 0.46)];
  // the cab: posts, windows all round, a pale roof that stands out from above
  out.push(box("glass", 0.54, 0.37, 0.24, -0.56, 0, 0.52));
  for (const x of [-0.83, -0.56, -0.29]) for (const y of [-0.195, 0.195]) out.push(box(paint, 0.05, 0.03, 0.25, x, y, 0.52));
  out.push(box("coachRoof", 0.68, 0.48, 0.035, -0.56, 0, 0.77), box("coachRoof", 0.54, 0.36, 0.03, -0.56, 0, 0.805), box("brass", 0.69, 0.49, 0.012, -0.56, 0, 0.765));
  for (const y of [-0.215, 0.215]) out.push(box("brass", 0.03, 0.012, 0.012, -0.5, y, 0.42), cyl("lamp", 0.028, 0.07, -0.25, y * 1.08, 0.55, 6), cyl("brass", 0.034, 0.02, -0.25, y * 1.08, 0.62, 6, 0.01));
  // the coachman on his seat, the reins in his hands
  out.push(box("leather", 0.16, 0.34, 0.05, -0.14, 0, 0.44), box(paint, 0.2, 0.34, 0.18, -0.13, 0, 0.26));
  out.push({ shape: "lathe", sides: 9, role: "coachCloak", pos: [-0.14, 0, 0.48], profile: [[0.1, 0], [0.095, 0.12], [0.075, 0.22], [0.03, 0.27], [0, 0.28]] });
  out.push({ shape: "blob", detail: 1, role: "coachSkin", pos: [-0.13, 0, 0.8], scale: [0.05, 0.048, 0.058], jitter: 0, seed: 1 }, cyl("dark", 0.075, 0.014, -0.13, 0, 0.835, 9), cyl("dark", 0.048, 0.09, -0.13, 0, 0.845, 9, 0.052));
  for (const y of [-0.07, 0.07]) out.push(rod([-0.12, y, 0.66], [0.02, y * 0.6, 0.6], 0.028, 0.02, "coachCloak", 6), rod([0.02, y * 0.6, 0.6], [0.86, y * 0.5, 0.56], 0.005, 0.005, "leather", 4));
  // the wheels: rim, spokes, hub; the back pair is the larger
  for (const [x, r] of [[-0.74, 0.2], [-0.12, 0.15]]) for (const y of [-0.235, 0.235]) {
    const rim = (i: number): Vec3 => [x + Math.cos(i * Math.PI / 6) * r, y, r + 0.012 + Math.sin(i * Math.PI / 6) * r];
    for (let i = 0; i < 12; i++) out.push(rod(rim(i), rim(i + 1), 0.018, 0.018, "wheel", 5), ...(i % 2 ? [] : [rod([x, y, r + 0.012], rim(i), 0.009, 0.009, "wheel", 4)]));
    out.push(rod([x, y - 0.025, r + 0.012], [x, y + 0.025, r + 0.012], 0.035, 0.035, "brass", 7));
  }
  return out.concat(horse(0.52, coat));
};

/** The café terrace, a shop of the street: two big parasols over its tables and chairs, filling the cell. */
const cafe: Piece = (rng) => {
  const out: Primitive[] = [box("shopWood", 0.96, 0.96, 0.03, 0, 0, 0)];
  for (const [x, y] of [[-0.22, -0.22], [0.24, 0.24], [-0.24, 0.26]]) {
    out.push(cyl("iron", 0.025, 0.3, x, y, 0, 5), cyl("clothCream", 0.15, 0.03, x, y, 0.3, 9));
    for (const s of [-1, 1]) out.push(box("shopWood", 0.09, 0.11, 0.18, x + s * 0.18, y, 0), box("shopWood", 0.03, 0.11, 0.2, x + s * 0.22, y, 0.16));
  }
  for (const [x, y, z] of [[-0.19, -0.19, 1], [0.19, 0.19, 0.85]]) out.push(cyl("iron", 0.02, z, x, y, 0, 5), cyl(pick(rng, CLOTHS), 0.3, 0.2, x, y, z - 0.08, 8, 0.02));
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

/** The same tree trimmed as along the avenues: a crown with straight sides, made of many small tufts. */
const trimmedTree: Piece = (rng, hr, fill) => {
  const out: Primitive[] = tree(rng, hr, fill).filter((p) => p.shape !== "blob");
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 0; k < 3; k++) {
    if (!i && !j && k < 2) continue;
    const corner = i && j ? 0.92 : 1;
    out.push({ shape: "blob", detail: 1, role: rng() < 0.55 ? "foliage" : "foliageB", pos: [i * 0.2 * corner + (rng() - 0.5) * 0.04, j * 0.2 * corner + (rng() - 0.5) * 0.04, 0.84 + k * 0.17 + rng() * 0.03], scale: [0.15, 0.15, 0.13], jitter: 0.3, seed: Math.floor(rng() * 999) });
  }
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
  arbre_rue: tree, arbre_taille: trimmedTree, reverbere: lamp, banc_rue: bench,
};

const PALETTE: Record<string, string> = {
  ...WORKS_PALETTE,
  stoneA: "#b9ae94", stoneB: "#a99d84", stoneC: "#c3bba6", stoneD: "#b0a08a", stoneE: "#948b7c", stoneBrick: "#9c7a64", yardStone: "#77726a", sill: "#c6bfac", cut: "#b2a890", cutB: "#958b76",
  zinc: "#525a60", zincPale: "#656b6e", slate: "#3d444d", skylight: "#9aa4a6", brickOld: "#83503f", clay: "#a8583a", glass: "#2c3a42", iron: "#2b2e2f", shopWood: "#45362a",
  shutGreen: "#56665a", shutGrey: "#8a8c87", shutBrown: "#6a5040", shutBlue: "#566675", shutPale: "#a8a495",
  clothRed: "#7e4438", clothGreen: "#4c5e47", clothOchre: "#9a7b45", clothBlue: "#465766", clothCream: "#b2a586",
  bronze: "#4f6558", water: "#6b979c", basinStone: "#c4bca9", basinRim: "#d8d1bf", paveStone: "#8d887c", slateWarm: "#4a4340", tar: "#3a3936", shopGlass: "#2c3a42", kiosk: "#2f4035", poster: "#a89c80", horse: "#7d5233", horseBay: "#5e3a24", horseGrey: "#a39c90", mane: "#2e231c", leather: "#4a3022", coachRed: "#a8402f", coachGreen: "#4d7a61", coachBlue: "#4c6c93", coachRoof: "#8b7b62", coachCloak: "#55483a", coachSkin: "#c08a64", wheel: "#a5813f", foliage: "#6a7440", foliageB: "#56632f",
};

const base = pieceArchetype("paris", "Town of pale stone", PARIS_PIECES, false);
export const paris: BuildingArchetype = {
  ...base,
  palette: PALETTE,
  materials: {
    ...WORKS_MATERIALS,
    stoneA: "plaster", stoneB: "plaster", stoneC: "plaster", stoneD: "plaster", stoneE: "plaster", stoneBrick: "brickwork", yardStone: "concrete", sill: "plain", cut: "concrete", cutB: "concrete",
    zinc: "zinc", zincPale: "zinc", slate: "slate", slateWarm: "slate", tar: "asphalt", shopGlass: "shopglass", water: "plain", basinStone: "concrete", basinRim: "plain", paveStone: "concrete", brickOld: "brickwork", clay: "plain", glass: "glass", shopWood: "wood", foliage: "leaf", foliageB: "leaf", mane: "plain", horse: "plain", horseBay: "plain", horseGrey: "plain", coachRed: "wood", coachGreen: "wood", coachBlue: "wood", coachRoof: "hide", coachCloak: "hide", coachSkin: "plain", wheel: "plain", leather: "hide",
  },
};

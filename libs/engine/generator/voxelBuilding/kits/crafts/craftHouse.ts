/**
 * The timber house of age 2: its cells (`houseCell`, the farm's trades), the frame of a wide opening, and the single
 * tiles of grow_craft2 (the well of its start, its squares of decoration, its way).
 */
import { pick, sub, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../model/edges.ts";
import { turnPrim, wallAlongN, wallParams } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { rod } from "../camp/camp.ts";
import { beam } from "../forged/forgedParts.ts";
import { hameau } from "../village/hameau.ts";
import { barrel, box, cyl, sack } from "../drawing/hameauOutils.ts";
import { house, HOUSE_DEFAULTS, roofPrims } from "../tiles/house.ts";
import type { KitContext } from "../kit.ts";

// ---------- shared small things ----------

/** A log along y, its end with the rings toward the front. */
export const bigLog = (x: number, y0: number, y1: number, z: number, r: number): Primitive[] => [
  rod([x, y0, z], [x, y1, z], r, r, "wTimberB", 11), rod([x, y0 - 0.015, z], [x, y0, z], r * 0.85, r * 0.85, "wEnd", 11), rod([x, y0 - 0.025, z], [x, y0 - 0.015, z], r * 0.4, r * 0.4, "wTimber", 9),
];
/** A vat of staves and hoops, filled with `top`. */
export const vat = (x: number, y: number, r: number, h: number, top: string): Primitive[] => [
  cyl("wTimber", r * 0.86, h, x, y, 0, 12, r), cyl("wIron", r * 0.93, 0.05, x, y, h * 0.2, 12), cyl("wIron", r * 1.02, 0.05, x, y, h * 0.8, 12), cyl(top, r * 0.86, 0.02, x, y, h, 12),
];

/** The wall that closes the neighbours' roof where the signed cell has none: under their slope, along x = +0.45. */
export const gableEnd = (role: string): Primitive => ({ shape: "hull", role, planes: [[1, 0, 0, 0.5], [-1, 0, 0, -0.4], [0, 1, 0, 0.5], [0, -1, 0, 0.5], [0, 0, -1, -1], [0, 0, 1, 1.66], [0, -1, 1, 1.72]] });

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
/** A pole with a small pennant: a square of decoration is seen from far. */
const pennant = (x: number, y: number, h: number, cloth: string): Primitive[] => [
  box("woodDark", 0.035, 0.035, h, x, y, 0), box(cloth, 0.2, 0.02, 0.07, x + 0.11, y, h - 0.09), box(cloth, 0.11, 0.022, 0.05, x + 0.07, y, h - 0.14),
];
export const crate = (x: number, y: number, z: number, s: number, rz = 0): Primitive[] => [
  box("plankPale", s, s, s * 0.8, x, y, z, rz), box("woodDark", s + 0.015, s + 0.015, 0.03, x, y, z + s * 0.8 - 0.03, rz), box("woodDark", s + 0.015, s + 0.015, 0.03, x, y, z + 0.02, rz),
];

/** One worker's place: low things of the trades, no house (decoration); six of them. Cloths in the crafts' roof tints. */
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

/** The single tiles of age 2: the way, a square of decoration, else the start's well. */
export function craftCell(params: ParamTree, shape: TileShape, v: number): Primitive[] {
  const kind = String(params.kind);
  if (kind === "path") return path(v);
  // no house on the single tiles: the start's well, the decoration (three by the door shape, three without)
  if (kind === "worker") return decor(v + (shape.sides.includes("door") ? 3 : 0));
  return well();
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

/** The house's timber colours, and the roof tints of the trades (the cloths of the single tiles). */
const ROOFS = { carpenter: "#9c5a30", ropewalk: "#a8873c", stonecutter: "#7b7570", engraver: "#8a434c", loom: "#56687c", kiln: "#6e3428", grinder: "#a0916c", tarpit: "#4a3b33", smelter: "#46464e" };

export const CRAFT_HOUSE_DEFAULTS: ParamTree = { ...HOUSE_DEFAULTS, sign: false, wall: { ...(HOUSE_DEFAULTS.wall as ParamTree), panels: [2, 3], seam: 0.02, windows: [0.3, 0.6], details: [0.3, 0.6] }, roof: { ...(HOUSE_DEFAULTS.roof as ParamTree), pitch: 1, cap: 0.5, eave: 0.06 } };

export const CRAFT_HOUSE_PALETTE: Record<string, string> = {
  ...hameau.palette,
  ...house.palette,
  wall: "#b98a5a", base: "#5b4330", band: "#7a5636", trim: "#8c6844", post: "#6e5035", pipe: "#7d6a58", glass: "#34404a", door: "#4a2f1c", roof: "#9c4f34", roofBase: "#6e5035",
  clothRed: "#b4483a", clothBlue: "#4f7396", clothOchre: "#c9a24a", stonePale: "#b9b4a8", stoneMid: "#8f8a80", kilnBrick: "#5a2e26", kilnBrickB: "#4a2a24", tarSmoke: "#55504c", trodden: "#b89e6c", troddenPale: "#c6ae7e", tuft: "#6d8a42", water: "#5f8ea0", straw: "#c9a85a", ropeDark: "#8f7444", paintRed: "#d0483a", paintOchre: "#e8b23c", paintBlue: "#4f86b8", barkPale: "#e3d3ac",
  ...Object.fromEntries(Object.entries(ROOFS).map(([k, c]) => [`roof_${k}`, c])),
};

/**
 * The trading post (Comptoir) of the storage quarters: where the merchants leave from and come back to. One drawing per
 * age (`TRADE_POSTS`), three tiles along its front by two: a weighing house whose wide gate opens on the way (-y), its
 * stall under a striped awning, a yard at its side with the pack donkey, and over the porch the giant scales that say
 * "trade" from afar. Age 2: the oak, the gold paint and the slates of the granary, the clay and the cloths of the reserve.
 * Age 3 (three by three): the gabled house of a guild, blond stone below, timber above, its hoist and its horse cart.
 * Age 4 (four by three): a guildhall of brick and ochre stone with a belfry, stalls on both sides, a covered wagon.
 * Age 5 (four by three): an exchange under a vault of zinc and glass between two pavilions, wagons on their rails.
 * One album a kind, as "age1court"; the kit of each age is named in grow/quarters/store*.json. Pure.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { lookOf } from "./craft.ts";
import { rope } from "./camp.ts";
import { beam, box, cyl, flat, type Model, moved, type Primitive, rock, rod, type Rng, sheet, turned, type Vec3 } from "./homesTools.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { fromAlbum } from "./research.ts";
import { cellPrims, polysOf } from "./researchTools.ts";
import { arch } from "./atelierTrades/industry.ts";
import { barrel } from "./store5Old.ts";
import { crate as crate5, CRAFTS5_PALETTE, gateDoor, rails, wagon } from "./crafts5Tools.ts";
import { ELECTRIC_PALETTE } from "./electricTools.ts";
import { grown } from "./hameauOutils.ts";
import { bar, plate } from "./slimParts.ts";
import { GRANARY, RESERVE2 } from "./storeTrades/age2.ts";
import { BARN, cartwheel, TIMBER } from "./storeTrades/age3.ts";
import { MARKET, WARE } from "./storeTrades/age4.ts";
import { boards, cask, crate, lying, roll, sackOf } from "./storeTrades/common.ts";

/** The roles of the later ages first: where two ages share a name, that of age 2 stays. */
const PALETTE: Record<string, string> = {
  ...ELECTRIC_PALETTE, ...CRAFTS5_PALETTE, ...MARKET.palette, ...WARE.palette, ...TIMBER.palette, ...BARN.palette,
  frame3: "#4a3222", frame3B: "#5f4330", fill3: "#ecdcb4", fill3B: "#dfcb9c", horse: "#a2623a", horseD: "#7d4728", horseB: "#c9b79c", horseBD: "#9c8b72", hair: "#33261f",
  ...RESERVE2.palette, ...GRANARY.palette,
  cobble3: "#a29a8c", cobble3B: "#948c7f", cobble3C: "#b0a899", cobble3D: "#7c7468", sett4: "#b3a68c", sett4B: "#a3967d", sett4C: "#c1b59c", sett4D: "#8a7f69",
  earth: "#a98255", earthPale: "#ba9566", earthDark: "#8d6a43", grass: "#7fa648", grassDark: "#62883a",
  wPit: "#2b211b", wIron: "#4a4744", wRope: "#c9ab74", red: "#c8432f", redD: "#96301f", linen: "#f2e6c8", linenD: "#d9c9a2", blue: "#4a7196",
  brass: "#f0b93a", brassD: "#b67d1f", brassL: "#ffd873", coat: "#9a8c80", coatD: "#6f635a", muzzle: "#e6dccb", mane: "#4a4039", hoof: "#3a322c",
};

// ---------- small things ----------

/** A flat face seen from above, whatever the order of its corners. */
const face = (role: string, pts: Vec3[], thick = 0.03): Primitive[] => {
  const [a, b, c] = pts, up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0, s = sheet(role, up ? pts : [...pts].reverse(), thick);
  return s ? [s] : [];
};
const SLATE = (i: number, k: number): string => k === 0 ? "slateB" : ["slateA", "slateB", "slateC", "slateA"][(i * 3 + k * 5 + ((i * k) % 3)) % 4];
/** A slope from its eave (a to b) up to its ridge (c over a, d over b), in slates: `nu` along it, `nk` courses. */
function slates(a: Vec3, b: Vec3, c: Vec3, d: Vec3, nu: number, nk: number, base = "slateD", pick: (u: number, k: number) => string = SLATE): Primitive[] {
  const mix = (p: Vec3, q: Vec3, t: number): Vec3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const at = (u: number, v: number, lift: number): Vec3 => { const p = mix(mix(a, b, u), mix(c, d, u), v); return [p[0], p[1], p[2] + lift]; };
  const out = face(base, [at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)], 0.05);
  for (let k = 0; k < nk; k++) for (let i = 0; i < nu; i++) {
    const s = k % 2 ? 0.5 : 0, u0 = Math.max(0, (i - s + 0.05) / nu), u1 = Math.min(1, (i + 1 - s - 0.05) / nu), role = pick(i, k);
    out.push(...face(role, [at(u0, k / nk, 0.035), at(u1, k / nk, 0.035), at(u1, (k + 0.94) / nk, 0.022), at(u0, (k + 0.94) / nk, 0.022)], 0.03));
    if (s && i === nu - 1) out.push(...face(pick(nu, k), [at(u1 + 0.1 / nu, k / nk, 0.035), at(1, k / nk, 0.035), at(1, (k + 0.94) / nk, 0.022), at(u1 + 0.1 / nu, (k + 0.94) / nk, 0.022)], 0.03));
  }
  return out;
}
const OAK = ["oakA", "oakB", "oakC", "oakA", "oakC", "oakB"];
/** Upright boards along x, from x0 to x1, their face at y. */
const planks = (x0: number, x1: number, y: number, z0: number, z1: number, shift = 0): Primitive[] => {
  const n = Math.round((x1 - x0) / 0.14), w = (x1 - x0) / n;
  return Array.from({ length: n }, (_, i) => box(OAK[(i + shift) % 6], w - 0.012, 0.05, z1 - z0, x0 + (i + 0.5) * w, y, z0));
};
const jar = (x: number, y: number, z: number, k: number, role = "clayA", band = "clayBand"): Primitive[] => [
  { shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[0.09 * k, 0], [0.16 * k, 0.12 * k], [0.15 * k, 0.24 * k], [0.08 * k, 0.31 * k], [0.1 * k, 0.36 * k], [0, 0.36 * k]] }, cyl(band, 0.166 * k, 0.04 * k, x, y, z + 0.13 * k, 10),
];
/** A soft block, its edges worn off: `w` by `d` by `h`, seen between `x0` and `x1` of its length only. */
const soft = (role: string, x: number, y: number, z: number, w: number, d: number, h: number, x0 = -w / 2, x1 = w / 2, grow = 0): Primitive => {
  const cut = 0.05 - grow, planes: [number, number, number, number][] = [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, d / 2 + grow], [0, -1, 0, d / 2 + grow], [0, 0, 1, h + grow], [0, 0, -1, 0]];
  for (const s of [-1, 1]) planes.push([s, 0, 1, h + w / 2 - cut], [0, s, 1, h + d / 2 - cut], [s, 1, 0, (w + d) / 2 - cut], [s, -1, 0, (w + d) / 2 - cut]);
  return { shape: "hull", role, pos: [x, y, z], planes };
};
/** A bale in its sacking, two cords round it, a band of the cloth it holds between them. */
const bale = (x: number, y: number, z: number, w: number, d: number, h: number, role: string): Primitive[] => [
  soft("jute", x, y, z, w, d, h), soft(role, x, y, z, w, d, h, -0.17 * w, 0.17 * w, 0.004),
  ...[-0.25, 0.25].map((k) => soft("juteB", x, y, z, w, d, h, k * w - 0.013, k * w + 0.013, 0.01)),
];

/** The pack donkey, its head to +x, its feet about the origin: a red blanket, a pannier on each side, a roll across. */
function donkey(): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.2, -0.08], [-0.2, 0.08], [0.19, -0.08], [0.19, 0.08]]) out.push(rod([x, y, 0.05], [x, y, 0.36], 0.032, 0.05, "coat", 6), cyl("hoof", 0.042, 0.06, x, y, 0, 6, 0.034));
  out.push(
    rod([-0.31, 0, 0.45], [-0.2, 0, 0.45], 0.09, 0.145, "coat", 8), rod([-0.2, 0, 0.45], [0.2, 0, 0.44], 0.145, 0.14, "coat", 8), rod([0.2, 0, 0.44], [0.3, 0, 0.47], 0.14, 0.09, "coat", 8),
    rod([0.2, 0, 0.48], [0.4, 0, 0.72], 0.105, 0.075, "coat", 7), beam("mane", [0.14, 0, 0.58], [0.34, 0, 0.82], 0.05),
    // the head, its pale muzzle a little down, the long ears
    rod([0.35, 0, 0.77], [0.52, 0, 0.67], 0.085, 0.06, "coat", 7), rod([0.51, 0, 0.675], [0.6, 0, 0.625], 0.062, 0.052, "muzzle", 7),
    ...[-1, 1].flatMap((s) => [rod([0.33, s * 0.045, 0.82], [0.29, s * 0.1, 0.95], 0.026, 0.036, "coatD", 5), rod([0.29, s * 0.1, 0.95], [0.275, s * 0.12, 1.04], 0.036, 0.006, "coatD", 5), box("hoof", 0.025, 0.012, 0.03, 0.44, s * 0.072, 0.735)]),
    rod([-0.3, 0, 0.5], [-0.38, 0, 0.26], 0.018, 0.014, "coatD", 5), rock("mane", -0.385, 0, 0.22, 0.03, 0.03, 0.06, () => 0.5, 0, 0),
    // the halter
    box("red", 0.03, 0.145, 0.13, 0.485, 0, 0.625, 0, 0, 0.5),
  );
  // blanket, panniers, load
  out.push(box("red", 0.34, 0.31, 0.025, 0, 0, 0.585), ...[-1, 1].flatMap((s) => [
    box("red", 0.34, 0.025, 0.24, 0, s * 0.155, 0.36), box("brass", 0.34, 0.03, 0.035, 0, s * 0.155, 0.36),
    cyl("jute", 0.105, 0.24, -0.0, s * 0.255, 0.33, 9, 0.135), cyl("juteB", 0.143, 0.035, 0, s * 0.255, 0.55, 9), rock(s < 0 ? "grainA" : "clayA", 0, s * 0.255, 0.575, 0.115, 0.115, 0.07, () => 0.5, 0, 1),
  ]), rod([0, -0.2, 0.69], [0, 0.2, 0.69], 0.085, 0.085, "blue", 9), rod([0, -0.21, 0.69], [0, 0.21, 0.69], 0.06, 0.06, "linen", 9), ...[-0.1, 0.1].map((y) => rod([0, y - 0.015, 0.69], [0, y + 0.015, 0.69], 0.092, 0.092, "wRope", 9)));
  return out;
}

/** The giant scales, their foot at the origin, the beam along x and a little down on the side of the grain. */
function scales(loads?: readonly [Primitive[], Primitive[]]): Primitive[] {
  const h = 1.0, r = 0.62, dip = 0.07, out: Primitive[] = [
    box("oakD", 0.3, 0.3, 0.24, 0, 0, -0.2), box("gold", 0.36, 0.36, 0.05, 0, 0, 0.03), cyl("brassD", 0.1, 0.08, 0, 0, 0.08, 10, 0.06), rod([0, 0, 0.14], [0, 0, h + 0.02], 0.05, 0.038, "brass", 8), cyl("brassD", 0.066, 0.04, 0, 0, 0.55, 8),
    beam("brass", [0, 0, h], [-r, 0, h - dip], 0.075), beam("brass", [0, 0, h], [r, 0, h + dip], 0.075),
    rock("brassL", 0, 0, h + 0.03, 0.085, 0.085, 0.085, () => 0.5, 0, 1), rod([0, 0, h + 0.09], [0, 0, h + 0.27], 0.03, 0.004, "brassL", 6),
  ];
  for (const s of [-1, 1]) {
    const x = s * r, top = h + s * dip, z = top - 0.6;
    out.push(rock("brassL", x, 0, top + 0.02, 0.05, 0.05, 0.05, () => 0.5, 0, 0));
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; out.push(rod([x, 0, top], [x + Math.cos(a) * 0.25, Math.sin(a) * 0.25, z + 0.1], 0.011, 0.011, "brassD", 4)); }
    out.push({ shape: "lathe", sides: 14, role: "brass", pos: [x, 0, z], profile: [[0, 0], [0.16, 0.015], [0.26, 0.09], [0.275, 0.11], [0.24, 0.1], [0, 0.07]] });
    out.push(...(loads ? moved(loads[s < 0 ? 0 : 1], x, 0, z + 0.07) : s < 0
      ? [cyl("grainA", 0.2, 0.16, x, 0, z + 0.07, 10, 0.05), cyl("grainB", 0.22, 0.03, x, 0, z + 0.06, 10)]
      : [...moved(jar(0, 0, 0, 0.72), x - 0.07, 0.05, z + 0.06), ...moved(turned(roll(0, 0, 0, 0.065, 0.26, "blue", "linen"), 0.5), x + 0.09, -0.06, z + 0.07)]));
  }
  return out;
}

/** Trodden earth over the footprint, its edge ragged, a few tufts where nobody walks. */
function ground(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("earth", 2.66, 1.66, 0.012, 0, 0, 0)], rim: [number, number][] = [];
  for (let i = 0; i < 13; i++) { const x = -1.32 + i * 0.22; rim.push([x, -0.8], [x, 0.8]); }
  for (let i = 1; i < 8; i++) { const y = -0.8 + i * 0.2; rim.push([-1.32, y], [1.32, y]); }
  rim.forEach(([x, y], i) => out.push(flat("earth", 0.11 + rng() * 0.06, 0.0121 + i * 0.00001, 0, 9, x, y)));
  for (let i = 0; i < 16; i++) out.push(flat(i % 3 ? "earthPale" : "earthDark", 0.05 + rng() * 0.09, 0.016 + i * 0.00001, 0, 8, (rng() - 0.5) * 2.5, (rng() - 0.5) * 1.6));
  for (const [x, y] of [[1.38, 0.2], [-1.4, 0.92], [0.55, 0.93], [1.36, -0.88]]) for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + rng();
    out.push(rod([x + Math.cos(a) * 0.02, y + Math.sin(a) * 0.02, 0], [x + Math.cos(a) * 0.07, y + Math.sin(a) * 0.05, 0.1 + rng() * 0.08], 0.018, 0.004, i % 2 ? "grass" : "grassDark", 4));
  }
  return out;
}

// ---------- age 2 ----------

/** The house from X0 to X1 and Y0 to Y1, its floor, its eaves, its ridge along x. */
const X0 = -1.36, X1 = 0.6, Y0 = -0.36, Y1 = 0.84, FLOOR = 0.13, EAVE = 1.2, RIDGE = 1.93, MIDY = (Y0 + Y1) / 2;

function house2(): Primitive[] {
  const cx = (X0 + X1) / 2, w = X1 - X0, d = Y1 - Y0, out: Primitive[] = [];
  // the stone foot, the dark inside, the boards, the timbers
  out.push(box("graniteA", w + 0.08, d + 0.08, FLOOR, cx, MIDY, 0), box("wPit", w - 0.1, d - 0.1, EAVE - FLOOR, cx, MIDY, FLOOR));
  for (let i = 0; i < 9; i++) out.push(box(i % 2 ? "graniteB" : "graniteA", 0.17 + (i % 3) * 0.02, 0.05, FLOOR + 0.02, X0 + 0.1 + i * 0.22, Y1 + 0.03, 0));
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "graniteA" : "graniteB", 0.05, 0.17 + (i % 3) * 0.02, FLOOR + 0.02, X0 - 0.03, Y0 + 0.1 + i * 0.2, 0));
  const side = (len: number, shift: number) => planks(-len / 2, len / 2, 0, FLOOR, EAVE, shift);
  out.push(...moved(planks(X0, X1, 0, FLOOR, EAVE, 2), 0, Y1 - 0.03), ...moved(turned(side(d, 1), -Math.PI / 2), X0 + 0.03, MIDY), ...moved(turned(side(d, 4), Math.PI / 2), X1 - 0.03, MIDY));
  // the front: a low wall under the stall, boards beside the gate
  out.push(...planks(X0, -0.42, Y0 + 0.03, FLOOR, 0.5), ...planks(0.4, X1, Y0 + 0.03, FLOOR, EAVE, 3));
  for (const [x, y] of [[X0, Y0], [X0, Y1], [X1, Y0], [X1, Y1], [-0.42, Y0]]) out.push(box("oakD", 0.13, 0.13, EAVE - FLOOR + 0.02, x, y, FLOOR));
  for (const y of [Y0, Y1]) out.push(box("oakD", w + 0.12, 0.12, 0.1, cx, y, EAVE - 0.08));
  for (const x of [X0, X1]) out.push(box("oakD", 0.12, d + 0.1, 0.1, x, MIDY, EAVE - 0.08), box("oakD", 0.1, d, 0.08, x, MIDY, 0.62));
  out.push(box("oakD", w, 0.1, 0.08, cx, Y1, 0.62));
  // shutters of gold, on the gable side and at the back
  const shutter = (): Primitive[] => [box("goldD", 0.44, 0.05, 0.36, 0, 0, 0.74), box("wPit", 0.2, 0.06, 0.26, 0, -0.004, 0.79), ...[-1, 1].flatMap((s) => [box("gold", 0.13, 0.04, 0.3, s * 0.17, -0.03, 0.77), box("goldD", 0.13, 0.02, 0.03, s * 0.17, -0.055, 0.9)])];
  out.push(...moved(turned(shutter(), -Math.PI / 2), X0 - 0.01, MIDY), ...[-0.95, 0.2].flatMap((x) => moved(turned(shutter(), Math.PI), x, Y1 + 0.01)));
  // the two gables of the house, the roof
  const over = 0.13, hy = d / 2 + over, k = (RIDGE - EAVE) / hy, tri = (x: number) => turned([plate("oakB", 0.06, [[-hy + 0.08, EAVE], [0, RIDGE - 0.05], [hy - 0.08, EAVE]])], Math.PI / 2).map((p) => ({ ...p, pos: [x, MIDY, 0] as Vec3 }));
  out.push(...tri(X0), ...tri(X1));
  for (const x of [X0 - 0.045]) for (const y of [-0.42, -0.21, 0, 0.21, 0.42]) out.push(box("oakD", 0.03, 0.035, RIDGE - EAVE - 0.1 - Math.abs(y) * k, x, MIDY + y, EAVE));
  out.push(...moved(turned([box("goldD", 0.28, 0.05, 0.28, 0, 0, 1.33), box("wPit", 0.2, 0.06, 0.2, 0, -0.005, 1.37)], -Math.PI / 2), X0 - 0.05, MIDY));
  const xa = X0 - 0.14, xb = X1 + 0.14, ya = MIDY - hy, yb = MIDY + hy;
  out.push(...slates([xa, ya, EAVE], [xb, ya, EAVE], [xa, MIDY, RIDGE], [xb, MIDY, RIDGE], 14, 6), ...slates([xb, yb, EAVE], [xa, yb, EAVE], [xb, MIDY, RIDGE], [xa, MIDY, RIDGE], 14, 6));
  out.push(beam("goldD", [xa - 0.02, MIDY, RIDGE + 0.03], [xb + 0.02, MIDY, RIDGE + 0.03], 0.09));
  for (const x of [xa, xb]) for (const y of [ya - 0.02, yb + 0.02]) out.push(beam("gold", [x, y, EAVE - 0.02], [x, MIDY, RIDGE + 0.02], 0.075));
  for (const y of [ya, yb]) out.push(box("oakD", xb - xa, 0.06, 0.06, (xa + xb) / 2, y, EAVE - 0.06));
  return out;
}

/** The porch over the wide gate, its two leaves open, its ridge toward the way. */
function porch2(): Primitive[] {
  const front = -0.7, half = 0.56, e = 1.2, top = 1.84, out: Primitive[] = [];
  // the sill and its ramp, the goods seen in the dark
  out.push(box("graniteB", 0.86, 0.2, FLOOR, 0, Y0 - 0.08, 0), box("graniteA", 0.8, 0.16, 0.065, 0, Y0 - 0.25, 0), box("wPit", 0.74, 0.02, EAVE - FLOOR, 0, Y0 + 0.02, FLOOR));
  out.push(...bale(-0.17, Y0 + 0.02, FLOOR, 0.3, 0.12, 0.24, "blue"), ...bale(0.16, Y0 + 0.02, FLOOR, 0.3, 0.12, 0.28, "clothRed"), ...bale(-0.12, Y0 + 0.02, FLOOR + 0.25, 0.28, 0.1, 0.22, "linen"));
  // the leaves, turned back at a right angle
  for (const s of [-1, 1]) out.push(...moved(turned([box("gold", 0.34, 0.05, 0.86, 0, 0, 0), ...[0.05, 0.4, 0.76].map((z) => box("goldD", 0.34, 0.075, 0.06, 0, 0, z)), bar("goldD", 0.075, [-0.15, 0.1], [0.15, 0.76], 0.05)], Math.PI / 2), s * 0.4, Y0 - 0.17, FLOOR + 0.02));
  // the posts, the tie beam in gold, the braces
  for (const s of [-1, 1]) out.push(box("graniteB", 0.17, 0.17, 0.1, s * 0.47, front + 0.08, 0), box("oakD", 0.11, 0.11, e - 0.1, s * 0.47, front + 0.08, 0.1), beam("oakC", [s * 0.45, front + 0.08, 0.92], [s * 0.24, front + 0.08, 1.16], 0.06), beam("oakD", [s * 0.47, front + 0.08, e - 0.03], [s * 0.47, 0, e - 0.03], 0.09));
  out.push(box("gold", 1.1, 0.12, 0.1, 0, front + 0.08, e - 0.05));
  // its gable: boards, a round shield with the ear and the jar of the trades
  out.push(plate("oakC", 0.05, [[-half + 0.05, e], [0, top - 0.06], [half - 0.05, e]], front + 0.09));
  for (const x of [-0.32, -0.16, 0, 0.16, 0.32]) out.push(box("oakD", 0.02, 0.02, (top - e) * (1 - Math.abs(x) / half) - 0.08, x, front + 0.06, e + 0.04));
  const ring = (role: string, r: number, y: number): Primitive => ({ shape: "frustum", r0: r, r1: r, h: 0.04, sides: 14, role, pos: [0, y, e + 0.26], rot: [Math.PI / 2, 0, 0] });
  out.push(ring("goldD", 0.19, front + 0.06), ring("red", 0.155, front + 0.045), { ...ring("brassL", 0.075, front + 0.03), sides: 8 } as Primitive);
  // the roof, run into the slope behind
  const y0 = front - 0.06, y1 = MIDY - 0.02;
  out.push(...slates([-half - 0.06, y1, e - 0.05], [-half - 0.06, y0, e - 0.05], [0, y1, top], [0, y0, top], 7, 5), ...slates([half + 0.06, y0, e - 0.05], [half + 0.06, y1, e - 0.05], [0, y0, top], [0, y1, top], 7, 5));
  out.push(beam("goldD", [0, y0 - 0.02, top + 0.03], [0, y1, top + 0.03], 0.09), ...[-1, 1].map((s) => beam("gold", [s * (half + 0.08), y0, e - 0.07], [0, y0, top + 0.02], 0.075)));
  return out;
}

/** The stall: a counter under a deep awning of red and linen, a ware of each village on it. */
function stall2(): Primitive[] {
  const a = X0 - 0.06, b = -0.5, y1 = Y0 - 0.02, y0 = -0.9, hi = 1.12, lo = 0.84, n = 6, w = (b - a) / n, out: Primitive[] = [];
  out.push(box("wPit", b - a - 0.14, 0.03, 0.58, (a + b) / 2, Y0 + 0.02, 0.5), box("plankB", b - a - 0.14, 0.1, 0.04, (a + b) / 2, Y0 - 0.03, 0.78));
  for (const [i, x] of [-1.24, -1.08, -0.92, -0.76, -0.6].entries()) out.push(...jar(x, Y0 - 0.03, 0.82, 0.42, i % 2 ? "clayB" : "clayA"));
  for (let i = 0; i < n; i++) {
    const role = i % 2 ? "linen" : "red", x = a + i * w;
    out.push(...face(role, [[x, y0, lo], [x + w, y0, lo], [x + w, y1, hi], [x, y1, hi]], 0.035));
    // the valance, cut in tongues
    out.push(plate(i % 2 ? "linenD" : "redD", 0.03, [[x, lo - 0.1], [x, lo + 0.01], [x + w, lo + 0.01], [x + w, lo - 0.1], [x + w / 2, lo - 0.16]], y0));
  }
  for (const x of [a + 0.04, b - 0.04]) out.push(box("oakD", 0.055, 0.055, lo, x, y0 + 0.05, 0));
  out.push(box("oakD", b - a, 0.05, 0.05, (a + b) / 2, y0 + 0.05, lo - 0.06));
  // the counter and what lies on it
  const cx = (a + b) / 2, z = 0.42, y = -0.66;
  out.push(box("oakB", 0.72, 0.22, z - 0.04, cx, y, 0), ...[-0.24, 0, 0.24].map((x) => box("gold", 0.18, 0.02, 0.24, cx + x, y - 0.115, 0.08)), box("plankC", 0.82, 0.32, 0.05, cx, y, z - 0.04));
  out.push(...[["red", "linen"], ["blue", "linen"], ["linen", "red"]].flatMap(([r, e], i) => roll(cx - 0.31 + i * 0.115, y, z + 0.01, 0.054, 0.26, r, e)), ...roll(cx - 0.25, y, z + 0.1, 0.054, 0.26, "grainB", "linen"));
  out.push(cyl("cheese", 0.085, 0.07, cx + 0.09, y - 0.04, z + 0.01, 11), cyl("grainB", 0.085, 0.06, cx + 0.09, y - 0.04, z + 0.08, 11));
  out.push(cyl("juteB", 0.08, 0.09, cx + 0.29, y - 0.02, z + 0.01, 9, 0.105), rock("grainA", cx + 0.29, y - 0.02, z + 0.1, 0.09, 0.09, 0.055, () => 0.5, 0, 1));
  return out;
}

/** The yard at the side: bales and jars under a lean-to of silvered boards, the donkey at its post. */
function yard2(rng: Rng): Primitive[] {
  const a = X1 + 0.08, b = 1.42, y0 = 0.02, y1 = 0.86, hi = 1.08, lo = 0.8, n = 6, w = (y1 - y0 + 0.12) / n, out: Primitive[] = [];
  for (let i = 0; i < n; i++) { const y = y0 - 0.06 + i * w; out.push(...face(["silverA", "silverB", "silverC"][(i * 2) % 3], [[b + 0.05, y + 0.006, lo - 0.02], [b + 0.05, y + w - 0.006, lo - 0.02], [a - 0.02, y + w - 0.006, hi], [a - 0.02, y + 0.006, hi]], 0.04)); }
  for (const t of [0.24, 0.76]) { const x = a + (b - a) * t, z = hi + (lo - hi) * t; out.push(box("shedPostD", 0.06, y1 - y0 + 0.14, 0.04, x, (y0 + y1) / 2, z)); }
  for (const y of [y0 + 0.03, y1 - 0.03]) out.push(box("shedPost", 0.08, 0.08, lo - 0.02, b - 0.04, y, 0), beam("shedPostD", [b, y, lo - 0.05], [a, y, hi - 0.05], 0.06));
  out.push(...bale(0.88, 0.62, 0.01, 0.34, 0.3, 0.26, "linen"), ...bale(1.2, 0.62, 0.01, 0.26, 0.3, 0.24, "clothBlue"), ...bale(0.92, 0.62, 0.275, 0.3, 0.26, 0.2, "clothRed"));
  out.push(...crate(0.86, 0.22, 0.01, 0.28, 0.24, 0.22), ...jar(1.16, 0.2, 0.01, 0.85), ...jar(0.86, 0.22, 0.23, 0.6, "clayB"));
  // the post with its ring, the rope, a last sack to load
  out.push(...moved(turned(donkey(), -Math.PI / 2 - 0.18), 1.02, -0.38));
  out.push(rod([0.7, -0.86, 0], [0.7, -0.86, 0.62], 0.05, 0.042, "shedPost", 7), cyl("gold", 0.055, 0.05, 0.7, -0.86, 0.6, 7), ...rope([0.7, -0.86, 0.5], [0.92, -0.9, 0.62], 0.1, 0.012, "wRope", 5));
  out.push(...sackOf(1.36, -0.18, 0, 0.95), rock("graniteA", 1.4, -0.52, 0.03, 0.07, 0.06, 0.05, rng, 0.2, 0));
  return out;
}

function post2(rng: Rng): Primitive[] {
  return [...ground(rng), ...house2(), ...porch2(), ...stall2(), ...yard2(rng), ...moved(scales(), 0, -0.3, 1.88)];
}

// ---------- what the later ages share ----------

/** Drawn along N about the origin, set at (x, y) and turned to the side `d` (N, E, S, W). */
const on = (d: number, x: number, y: number, prims: Primitive[]): Primitive[] => moved(turned(prims, d * Math.PI / 2), x, y);
/** A wall of blocks `w` wide along N, its face at y = 0, in `rows` courses that break their joints. */
function blocks(w: number, z0: number, z1: number, rows: number, roles: string[], size = 0.3): Primitive[] {
  const h = (z1 - z0) / rows, n = Math.max(1, Math.round(w / size)), l = w / n, out: Primitive[] = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i <= n; i++) {
    const a = Math.max(-w / 2, -w / 2 + (i - (r % 2) / 2) * l), b = Math.min(w / 2, -w / 2 + (i + 1 - (r % 2) / 2) * l);
    if (b - a > 0.03) out.push(box(roles[(r * 3 + i * 2 + ((r * i) % 3)) % roles.length], b - a - 0.012, 0.05, h - 0.012, (a + b) / 2, 0.025, z0 + r * h));
  }
  return out;
}
/** Paving over the footprint, its border of another stone. */
function paving(w: number, d: number, roles: string[], edge: string, rng: Rng, n = 0.33): Primitive[] {
  const out: Primitive[] = [box(edge, w - 0.06, d - 0.06, 0.014, 0, 0, 0)], nx = Math.round((w - 0.2) / n), ny = Math.round((d - 0.2) / n), sx = (w - 0.2) / nx, sy = (d - 0.2) / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push(box(roles[Math.floor(rng() * roles.length)], sx - 0.014, sy - 0.014, 0.022, -w / 2 + 0.1 + (i + 0.5) * sx, -d / 2 + 0.1 + (j + 0.5) * sy, 0));
  return out;
}
/** A deep awning of stripes from the wall at y1 down to y0, its tongues, its two posts. */
function awning(a: number, b: number, y0: number, y1: number, lo: number, hi: number, [p, q]: readonly [string, string], posts: string, n = 6): Primitive[] {
  const w = (b - a) / n, out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const role = i % 2 ? q : p, x = a + i * w;
    out.push(...face(role, [[x, y0, lo], [x + w, y0, lo], [x + w, y1, hi], [x, y1, hi]], 0.035), plate(`${role}^-0.15`, 0.03, [[x, lo - 0.09], [x, lo + 0.01], [x + w, lo + 0.01], [x + w, lo - 0.09], [x + w / 2, lo - 0.15]], y0));
  }
  return [...out, ...[a + 0.05, b - 0.05].map((x) => box(posts, 0.05, 0.05, lo, x, y0 + 0.05, 0)), box(posts, b - a, 0.045, 0.045, (a + b) / 2, y0 + 0.05, lo - 0.05)];
}
/** A counter from a to b at y, its panels to the front. */
const counter = (a: number, b: number, y: number, wood: string, panel: string, top: string): Primitive[] => {
  const n = Math.round((b - a) / 0.24), w = (b - a) / n;
  return [box(wood, b - a, 0.24, 0.38, (a + b) / 2, y, 0), ...Array.from({ length: n }, (_, i) => box(panel, w - 0.07, 0.02, 0.24, a + (i + 0.5) * w, y - 0.125, 0.07)), box(top, b - a + 0.08, 0.33, 0.045, (a + b) / 2, y, 0.38)];
};
/** A draught horse, its head to +x, its hooves about the origin, in its collar. */
export function horse(coat = "horse", dark = "horseD", collar = "red"): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.24, -0.09], [-0.24, 0.09], [0.21, -0.09], [0.21, 0.09]]) out.push(rod([x, y, 0.1], [x, y, 0.46], 0.036, 0.062, coat, 6), cyl("linen", 0.055, 0.08, x, y, 0.04, 6, 0.042), cyl("hoof", 0.052, 0.05, x, y, 0, 6, 0.046));
  out.push(
    rod([-0.38, 0, 0.6], [-0.24, 0, 0.58], 0.1, 0.18, coat, 8), rod([-0.24, 0, 0.58], [0.2, 0, 0.57], 0.18, 0.17, coat, 8), rod([0.2, 0, 0.57], [0.33, 0, 0.62], 0.17, 0.12, coat, 8),
    rod([0.21, 0, 0.61], [0.41, 0, 0.88], 0.15, 0.092, coat, 7), beam("hair", [0.1, 0, 0.72], [0.33, 0, 1.02], 0.06),
    rod([0.37, 0, 0.92], [0.57, 0, 0.79], 0.096, 0.067, coat, 7), rod([0.55, 0, 0.803], [0.65, 0, 0.74], 0.068, 0.062, dark, 7), beam("linen", [0.42, 0, 0.988], [0.56, 0, 0.877], 0.03),
    ...[-1, 1].flatMap((s) => [rod([0.35, s * 0.045, 0.98], [0.34, s * 0.065, 1.09], 0.028, 0.006, dark, 5), box("hoof", 0.025, 0.012, 0.03, 0.46, s * 0.081, 0.88)]),
    rod([-0.36, 0, 0.66], [-0.47, 0, 0.56], 0.035, 0.05, "hair", 6), rod([-0.47, 0, 0.57], [-0.49, 0, 0.24], 0.05, 0.012, "hair", 6),
    // the collar, the strap
    rod([0.2, 0, 0.6], [0.26, 0, 0.64], 0.195, 0.17, collar, 9), rod([-0.06, 0, 0.575], [-0.01, 0, 0.575], 0.184, 0.184, "goldD", 8), box("goldD", 0.03, 0.15, 0.03, 0.56, 0, 0.78),
  );
  return out;
}

// ---------- age 3: the house of the guild ----------

const CLAY = ["tileA", "tileB", "tileC", "tileA", "tileB"], STONE3 = ["barnA", "barnB", "barnC", "barnA"];
const clay = (i: number, k: number): string => k === 0 ? "tileD" : CLAY[(i * 2 + k * 3 + ((i * k) % 4)) % 5];
/** Red tiles, a diamond of glazed ones in the middle of the slope. */
const glazed = (nu: number, nk: number) => (i: number, k: number): string => {
  const u = ((i - (k % 2) / 2) % (nu / 2)) - nu / 4 + 0.5, d = Math.abs(u) + Math.abs(k - (nk - 1) / 2);
  return d < 0.9 ? "glazeR" : d < 1.8 ? "glazeY" : d < 2.7 ? "glazeG" : clay(i, k);
};
/** A panel of the timbered floor `w` wide along N: posts, a rail, braces, a window with its shutters in the middle. */
function timbered(w: number, z0: number, z1: number, wins: number[]): Primitive[] {
  const out: Primitive[] = [box("fill3", w, 0.05, z1 - z0, 0, 0.025, z0)], n = Math.round(w / 0.42);
  for (let i = 0; i <= n; i++) out.push(box("frame3", 0.075, 0.05, z1 - z0, -w / 2 + 0.0375 + ((w - 0.075) * i) / n, 0, z0));
  out.push(box("frame3", w, 0.06, 0.08, 0, 0, z0), box("frame3", w, 0.06, 0.08, 0, 0, z1 - 0.08));
  for (const s of [-1, 1]) out.push(bar("frame3B", 0.05, s < 0 ? [-w / 2 + 0.06, z0 + 0.1] : [w / 2 - 0.32, z1 - 0.1], s < 0 ? [-w / 2 + 0.32, z1 - 0.1] : [w / 2 - 0.06, z0 + 0.1], 0.055, 0.005));
  for (const x of wins) out.push(box("frame3B", 0.28, 0.07, 0.4, x, -0.005, z0 + 0.13), box("lit4", 0.2, 0.08, 0.3, x, -0.007, z0 + 0.18), box("frame3", 0.02, 0.09, 0.3, x, -0.01, z0 + 0.18), box("frame3", 0.2, 0.09, 0.02, x, -0.01, z0 + 0.34), ...[-1, 1].map((s) => box("cartGreen", 0.11, 0.04, 0.34, x + s * 0.2, -0.035, z0 + 0.16)));
  return out;
}
/** A round-headed bay full of goods in a wall of stone, along N. */
const storeArch = (x: number, w: number, h: number, goods: Primitive[]): Primitive[] => [...arch(x, 0, w, h, "barnTop", -0.025, "wPit", 8), ...moved(goods, x, 0)];

function post3(rng: Rng): Primitive[] {
  const X = 0.66, F = -0.62, B = 1.34, G = 1.02, E = 1.66, R = 2.62, J = 0.11, my = (F + B) / 2, len = B - F;
  const out: Primitive[] = paving(3, 3, ["cobble3", "cobble3B", "cobble3C", "cobble3"], "cobble3D", rng, 0.25);
  // the ground floor of blond stone, its corners, the great arch of the carts
  out.push(box("barnB", 2 * X - 0.06, len - 0.06, G, 0, my, 0));
  out.push(...on(0, 0, F, blocks(2 * X, 0, G, 6, STONE3)), ...on(1, X, my, blocks(len, 0, G, 6, STONE3)), ...on(2, 0, B, blocks(2 * X, 0, G, 6, STONE3)), ...on(3, -X, my, blocks(len, 0, G, 6, STONE3)));
  for (const x of [-X, X]) for (const y of [F, B]) out.push(...Array.from({ length: 5 }, (_, i) => box("barnTop", i % 2 ? 0.26 : 0.18, i % 2 ? 0.18 : 0.26, 0.15, x * 0.98, y + (y < 0 ? 0.02 : -0.02), 0.02 + i * 0.2)));
  out.push(...on(0, 0, F, [...arch(0, 0, 0.78, 0.96, "barnTop", -0.03, "wPit", 11), box("barnTop", 0.98, 0.2, 0.04, 0, -0.1, 0)]));
  // its green leaves open, casks and bales in the dark
  for (const s of [-1, 1]) out.push(...on(1, s * 0.42, F - 0.2, [box("cartGreen", 0.34, 0.05, 0.62, 0, 0, 0.04), ...[0.08, 0.34, 0.58].map((z) => box("goldD", 0.34, 0.07, 0.045, 0, 0, z)), bar("cartGreenB", 0.07, [-0.15, 0.1], [0.15, 0.6], 0.05)]));
  out.push(...cask(-0.2, F - 0.02, 0.04, 0.12, 0.34), ...bale(0.13, F - 0.01, 0.04, 0.32, 0.14, 0.24, "blue"), ...bale(0.1, F, 0.29, 0.28, 0.12, 0.2, "red"));
  // the timbered floor, jutting out on its joists
  out.push(box("frame3", 2 * (X + J) + 0.04, len + 2 * J + 0.04, 0.08, 0, my, G), box("fill3B", 2 * (X + J) - 0.06, len + 2 * J - 0.06, E - G, 0, my, G));
  for (let i = 0; i < 7; i++) out.push(box("frame3B", 0.08, 0.12, 0.09, -X + (i * 2 * X) / 6, F - 0.06, G - 0.09));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) out.push(box("frame3B", 0.12, 0.08, 0.09, s * (X + 0.06), F + 0.05 + (i * (len - 0.1)) / 8, G - 0.09));
  const W = 2 * (X + J), L = len + 2 * J;
  out.push(...on(0, 0, F - J, timbered(W, G + 0.06, E, [-0.44, 0.44])), ...on(2, 0, B + J, timbered(W, G + 0.06, E, [-0.36, 0.36])), ...on(1, X + J, my, timbered(L, G + 0.06, E, [-0.62, 0.1, 0.72])), ...on(3, -X - J, my, timbered(L, G + 0.06, E, [-0.72, -0.1, 0.62])));
  // the gables: timbers over the loft door, the beam of the hoist and its cask
  const hw = X + J, over = 0.14, k = (R - E) / (hw + over), y0 = F - J - 0.16, y1 = B + J + 0.12;
  for (const [y, s] of [[F - J + 0.03, -1], [B + J - 0.03, 1]] as const) {
    out.push(plate("fill3", 0.06, [[-hw, E], [0, E + hw * k + 0.05], [hw, E]], y));
    for (const x of [-0.5, -0.25, 0.25, 0.5]) out.push(box("frame3", 0.06, 0.05, (hw - Math.abs(x)) * k, x, y + s * 0.03, E));
    out.push(box("frame3", W, 0.06, 0.08, 0, y + s * 0.03, E - 0.02), box("frame3", 0.9, 0.05, 0.06, 0, y + s * 0.03, E + 0.36));
  }
  const gy = F - J;
  out.push(box("frame3B", 0.42, 0.08, 0.5, 0, gy - 0.01, E + 0.02), box("wPit", 0.32, 0.09, 0.42, 0, gy - 0.015, E + 0.05), ...sackOf(0, gy - 0.01, E + 0.05, 0.62), ...[-1, 1].map((s) => box("cartGreen", 0.15, 0.04, 0.42, s * 0.28, gy - 0.05, E + 0.05)));
  out.push(box("frame3", 0.1, 0.62, 0.1, 0, gy - 0.18, E + 0.58), rod([-0.03, gy - 0.42, E + 0.52], [0.03, gy - 0.42, E + 0.52], 0.07, 0.07, "brass", 10), box("wRope", 0.022, 0.022, 0.62, 0, gy - 0.42, E - 0.08), ...lying(0, gy - 0.42, E - 0.36, 0.14, 0.3));
  // the roof: red tiles, diamonds of glaze, copings of pale stone, a ridge of gold
  const eave = E - over * k * 0 - 0.02, ex = hw + over;
  out.push(...slates([-ex, y1, eave], [-ex, y0, eave], [0, y1, R], [0, y0, R], 16, 9, "tileD", glazed(16, 9)), ...slates([ex, y0, eave], [ex, y1, eave], [0, y0, R], [0, y1, R], 16, 9, "tileD", glazed(16, 9)));
  out.push(beam("glazeY", [0, y0 - 0.02, R + 0.03], [0, y1 + 0.02, R + 0.03], 0.09));
  for (const y of [y0, y1]) for (const s of [-1, 1]) out.push(beam("barnTop", [s * (ex + 0.02), y, eave - 0.03], [0, y, R + 0.03], 0.085));
  // the turret of the scales, a skirt of tiles, its louvres
  const T = R - 0.22, ty = -0.05;
  out.push(box("frame3B", 0.46, 0.46, 0.5, 0, ty, T));
  for (let d = 0; d < 4; d++) out.push(...on(d, 0, ty, [0, 1, 2].map((i) => box("louvre", 0.34, 0.03, 0.05, 0, -0.235, T + 0.24 + i * 0.075))));
  out.push({ shape: "hull", role: "tileB", pos: [0, ty, T + 0.5], planes: [[0, 0, -1, 0], [0, 0, 1, 0.17], [0.5, 0, 1, 0.17], [-0.5, 0, 1, 0.17], [0, 0.5, 1, 0.17], [0, -0.5, 1, 0.17]] });
  out.push(...moved(grown(scales([[...sackOf(0, 0, 0, 0.62), ...sackOf(-0.1, 0.09, 0, 0.45, "jute", "grainA")], [...cask(-0.06, 0.04, 0, 0.09, 0.24), ...turned(roll(0.09, -0.02, 0, 0.055, 0.24, "blue", "linen"), 0.4)]]), 1.12), 0, ty, T + 0.72));
  // the wing of the wares: a low arcade of stone under a lean-to of tiles
  const wx = -1.4, wy = -0.22, wm = (wx - X) / 2, ww = -X - wx, wl = B - wy, wc = (B + wy) / 2, H = 0.92;
  out.push(box("barnB", ww, wl - 0.06, H, wm, wc, 0), ...on(3, wx, wc, blocks(wl, 0, H, 5, STONE3)), ...on(0, wm, wy, blocks(ww, 0, H, 5, STONE3)), ...on(2, wm, B, blocks(ww, 0, H, 5, STONE3)));
  out.push(...on(3, wx, wc, [...storeArch(-0.4, 0.5, 0.74, [...sackOf(-0.1, -0.06, 0, 0.9, "jute", "grainA"), ...sackOf(0.11, -0.07, 0, 0.85), ...sackOf(0, -0.03, 0.3, 0.75)]), ...storeArch(0.4, 0.5, 0.74, [...lying(-0.12, -0.05, 0, 0.11, 0.2), ...lying(0.12, -0.05, 0, 0.11, 0.2), ...lying(0, -0.05, 0.2, 0.11, 0.2)]), box("barnTop", 0.16, 0.12, H, 0, -0.02, 0)]));
  out.push(...slates([wx - 0.12, B + 0.08, H], [wx - 0.12, wy - 0.1, H], [-X - 0.02, B + 0.08, H + 0.42], [-X - 0.02, wy - 0.1, H + 0.42], 9, 5, "tileD", clay), ...[wy - 0.1, B + 0.08].map((y) => beam("barnTop", [wx - 0.13, y, H - 0.02], [-X, y, H + 0.43], 0.07)));
  // the stall before it
  out.push(box("wPit", 0.56, 0.03, 0.5, wm, wy - 0.03, 0.36), box("beamB", 0.6, 0.1, 0.035, wm, wy - 0.06, 0.6), ...[-0.2, -0.07, 0.07, 0.2].flatMap((x, i) => jar(wm + x, wy - 0.07, 0.635, 0.4, i % 2 ? "clayB" : "clayA")));
  out.push(...awning(wx - 0.04, -X + 0.04, -1.02, wy - 0.02, 0.8, 1.04, ["cartGreen", "linen"], "frame3"), ...counter(wx + 0.05, -X - 0.05, -0.72, "postB", "cartGreen", "beamC"));
  out.push(...[["red", "linen"], ["blue", "linen"]].flatMap(([r, e], i) => roll(wm - 0.22 + i * 0.12, -0.72, 0.425, 0.056, 0.26, r, e)), ...roll(wm - 0.16, -0.72, 0.53, 0.056, 0.26, "glazeY", "linen"), cyl("cheese", 0.09, 0.07, wm + 0.06, -0.74, 0.425, 11), cyl("cheese", 0.08, 0.06, wm + 0.06, -0.74, 0.495, 11), cyl("copperA", 0.09, 0.1, wm + 0.24, -0.72, 0.425, 9, 0.06), cyl("copperHi", 0.05, 0.03, wm + 0.24, -0.72, 0.525, 9));
  // the yard: racks of beams and casks under tiles, the horse in the shafts of its cart
  const sx = 0.8, sb = 1.42, s0 = 0.5, s1 = 1.32;
  out.push(...slates([sb + 0.05, s0 - 0.08, 0.86], [sb + 0.05, s1 + 0.06, 0.86], [sx - 0.1, s0 - 0.08, 1.08], [sx - 0.1, s1 + 0.06, 1.08], 6, 4, "tileD", clay));
  for (const y of [s0, s1 - 0.03]) out.push(box("barnTop", 0.14, 0.14, 0.08, sb - 0.05, y, 0), box("postA", 0.08, 0.08, 0.8, sb - 0.05, y, 0.06), beam("postB", [sb, y, 0.82], [sx - 0.1, y, 1.03], 0.06));
  out.push(...on(0, 1.1, 0.92, [...[-0.17, 0.12].flatMap((x) => lying(x, 0, 0.02, 0.14, 0.5)), ...lying(-0.02, 0, 0.27, 0.14, 0.5)]));
  out.push(...on(3, 1.07, -0.96, horse()).map((p) => p));
  const cx = 1.07, cy = 0.0;
  for (const s of [-1, 1]) out.push(...on(1, cx + s * 0.29, cy, cartwheel(0, 0, 0, 0.27)), beam("beamB", [cx + s * 0.2, cy - 0.3, 0.4], [cx + s * 0.2, cy - 1.1, 0.5], 0.045), box("cartGreen", 0.04, 0.72, 0.2, cx + s * 0.21, cy, 0.4), box("beamC", 0.05, 0.76, 0.035, cx + s * 0.21, cy, 0.59));
  out.push(rod([cx - 0.3, cy, 0.27], [cx + 0.3, cy, 0.27], 0.035, 0.035, "wIron", 6), box("cartGreenB", 0.42, 0.72, 0.06, cx, cy, 0.36), box("cartGreen", 0.42, 0.04, 0.2, cx, cy + 0.35, 0.4), box("cartGreen", 0.42, 0.04, 0.2, cx, cy - 0.35, 0.4));
  out.push(...bale(cx - 0.02, cy + 0.17, 0.42, 0.34, 0.28, 0.26, "red"), ...cask(cx - 0.09, cy - 0.17, 0.42, 0.1, 0.32), ...cask(cx + 0.11, cy - 0.16, 0.42, 0.09, 0.28), ...bale(cx, cy + 0.18, 0.685, 0.3, 0.24, 0.17, "blue"));
  return out;
}

// ---------- age 4: the guildhall and its belfry ----------

const BRICK = ["brick4", "brick4B", "brick4", "brick4C"], OCHRE = ["ochS", "ochSB", "ochS"];
const slate4 = (i: number, k: number): string => ["slate4", "slate4B", "slate4C", "slate4"][(i * 3 + k * 2 + ((i * k) % 3)) % 4];
/** A tall window of small panes in its frame of ochre stone, along N. */
const tall4 = (x: number, z: number, w = 0.24, h = 0.5, lit = false): Primitive[] => [box("ochS", w + 0.1, 0.06, h + 0.1, x, 0, z - 0.05), box(lit ? "lit4" : "pane4", w, 0.07, h, x, -0.003, z), box("cream4", 0.022, 0.09, h, x, -0.003, z), ...[0.36, 0.68].map((t) => box("cream4", w, 0.09, 0.02, x, -0.003, z + h * t)), box("ochS", w + 0.16, 0.12, 0.045, x, -0.015, z - 0.08), box("ochSB", w + 0.14, 0.1, 0.05, x, -0.015, z + h + 0.04)];
/** The corner stones of ochre, up a corner. */
const quoins4 = (x: number, y: number, z0: number, z1: number, s = 0.2): Primitive[] => Array.from({ length: Math.round((z1 - z0) / 0.17) }, (_, i) => box(i % 2 ? "ochS" : "ochSB", i % 2 ? s + 0.07 : s, i % 2 ? s : s + 0.07, 0.158, x, y, z0 + i * 0.17));
/** A bound book. */
const book = (x: number, y: number, z: number, role: string, a = 0): Primitive[] => [box(role, 0.18, 0.14, 0.045, x, y, z, a), box("paper", 0.165, 0.146, 0.026, x, y, z + 0.009, a)];
const flask = (x: number, y: number, z: number, k: number, role: string): Primitive => ({ shape: "lathe", sides: 8, role, pos: [x, y, z], profile: [[0.055 * k, 0], [0.06 * k, 0.11 * k], [0.022 * k, 0.16 * k], [0.024 * k, 0.22 * k], [0, 0.22 * k]] });

function post4(rng: Rng): Primitive[] {
  const x0 = -1.84, x1 = 0.94, F = -0.42, B = 1.32, G = 1.0, E = 1.86, R = 2.78, mx = (x0 + x1) / 2, my = (F + B) / 2, w = x1 - x0, d = B - F;
  const out: Primitive[] = paving(4, 3, ["sett4", "sett4B", "sett4C", "sett4"], "sett4D", rng, 0.24);
  // the hall: arcades of honey stone, a floor of brick with its tall windows, bands of ochre
  out.push(box("brick4D", w - 0.06, d - 0.06, E, mx, my, 0));
  const honey = ["honey4", "honey4B", "honey4C"];
  for (const [s, x, y, l] of [[0, mx, F, w], [1, x1, my, d], [2, mx, B, w], [3, x0, my, d]] as const) {
    const n = s % 2 ? 2 : 4, step = (l - 0.24) / n, at: Primitive[] = [...blocks(l, 0, G, 5, honey), ...blocks(l, G, E, 9, BRICK, 0.22), box("ochS", l + 0.08, 0.12, 0.07, 0, 0, G - 0.03), box("ochS", l + 0.12, 0.16, 0.08, 0, 0, E - 0.07), box("honeyCore", l + 0.06, 0.09, 0.12, 0, 0, 0)];
    for (let i = 0; i < n; i++) {
      const u = -l / 2 + 0.12 + (i + 0.5) * step;
      at.push(...tall4(u, G + 0.17, 0.25, 0.5, (i + s) % 3 === 1));
      if (s === 0) continue;
      at.push(...arch(u, 0, Math.min(0.5, step - 0.16), 0.8, "cream4", -0.03, i % 2 ? "wPit" : "wareGreen", 8), ...(i % 2 ? moved([...sackOf(-0.1, -0.06, 0, 0.9), ...sackOf(0.11, -0.06, 0, 0.85, "jute", "salt"), ...sackOf(0, -0.03, 0.3, 0.7)], u, 0) : [box("wareGreenB", 0.03, 0.03, 0.76, u, -0.05, 0), box("wareGreenB", 0.42, 0.03, 0.045, u, -0.05, 0.4)]));
    }
    out.push(...on(s, x, y, at));
  }
  for (const x of [x0, x1]) for (const y of [F, B]) out.push(...quoins4(x, y, G + 0.05, E - 0.08));
  // the stepped gables, a round eye in each; the roof of dark slate, its dormers
  for (const s of [-1, 1]) {
    const gx = s < 0 ? x0 : x1, n = 5, half = d / 2 + 0.05;
    for (let i = 0; i < n; i++) { const h = half * (1 - i / n), z = E + (i * (R - E + 0.12)) / n, dz = (R - E + 0.12) / n; out.push(box(i % 2 ? "brick4" : "brick4C", 0.17, 2 * h, dz + 0.002, gx, my, z), ...[-1, 1].map((t) => box("ochS", 0.23, half / n + 0.05, 0.06, gx, my + t * (h - half / n / 2), z + dz))); }
    out.push(box("ochS", 0.2, 0.2, 0.18, gx, my, R + 0.12), rock("goldA", gx, my, R + 0.37, 0.075, 0.075, 0.075, () => 0.5, 0, 1));
    out.push(...on(s < 0 ? 3 : 1, gx + s * 0.085, my, [...tall4(0, E + 0.2, 0.2, 0.36, true)]));
  }
  const xa = x0 + 0.06, xb = x1 - 0.06, ya = F - 0.12, yb = B + 0.12;
  out.push(...slates([xa, ya, E - 0.02], [xb, ya, E - 0.02], [xa, my, R], [xb, my, R], 18, 8, "slate4D", slate4), ...slates([xb, yb, E - 0.02], [xa, yb, E - 0.02], [xb, my, R], [xa, my, R], 18, 8, "slate4D", slate4), beam("verdI", [xa, my, R + 0.03], [xb, my, R + 0.03], 0.1));
  for (const y of [ya, yb]) out.push(box("verdIB", xb - xa, 0.07, 0.07, mx, y, E - 0.06));
  const dormer = (u: number): Primitive[] => [box("cream4", 0.32, 0.5, 0.36, u, 0.16, E + 0.14), box("pane4", 0.2, 0.03, 0.24, u, -0.095, E + 0.2), box("cream4", 0.02, 0.04, 0.24, u, -0.1, E + 0.2), ...[-1, 1].flatMap((s) => face(s < 0 ? "verdI" : "verdIB", [[u, -0.17, E + 0.7], [u, 0.6, E + 0.7], [u + s * 0.24, 0.6, E + 0.46], [u + s * 0.24, -0.17, E + 0.46]], 0.04)), plate("cream4", 0.05, [[u - 0.18, E + 0.48], [u, E + 0.66], [u + 0.18, E + 0.48]], -0.09)];
  out.push(...on(0, 0, F, [...dormer(-1.36), ...dormer(0.42)]), ...on(2, 0, B, [...dormer(-0.4), ...dormer(0.45), ...dormer(1.3)]));
  // the belfry, whole in front of the hall: the great gate at its foot, a balcony, a shield, the lit chamber of the bell
  const tx = -0.5, ty = -0.52, a = 0.5, T = 2.72, wall = (z0: number, z1: number, roles: string[], rows: number, size?: number) => [0, 1, 2, 3].flatMap((s) => on(s, tx + [0, a, 0, -a][s], ty + [-a, 0, a, 0][s], blocks(2 * a, z0, z1, rows, roles, size)));
  out.push(box("brick4D", 2 * a - 0.06, 2 * a - 0.06, T, tx, ty, 0), ...wall(0, 1.08, honey, 6), ...wall(1.08, T, BRICK, 16, 0.22));
  for (const x of [-1, 1]) for (const y of [-1, 1]) out.push(...quoins4(tx + x * (a - 0.01), ty + y * (a - 0.01), 0, T - 0.1, 0.17));
  for (const [z, g, h] of [[1.06, 0.1, 0.07], [2.02, 0.08, 0.06], [T - 0.07, 0.18, 0.1]]) out.push(box("ochS", 2 * a + g, 2 * a + g, h, tx, ty, z));
  out.push(...on(0, tx, ty - a, [
    ...arch(0, 0, 0.66, 0.98, "cream4", -0.03, "wPit", 11), box("cream4B", 0.8, 0.14, 0.04, 0, -0.08, 0),
    ...bale(-0.14, 0.0, 0.04, 0.28, 0.12, 0.24, "wineAwn"), ...bale(0.14, 0.0, 0.04, 0.26, 0.12, 0.28, "blueAwn"), ...bale(-0.08, 0.0, 0.29, 0.26, 0.1, 0.2, "greenAwn"),
    ...[-1, 1].flatMap((s) => on(1, s * 0.36, -0.17, [box("wareGreen", 0.3, 0.05, 0.7, 0, 0, 0.03), ...[0.1, 0.38, 0.64].map((z) => box("goldA", 0.3, 0.07, 0.04, 0, 0, z))])),
    // the balcony, its tall door, the gold and wine shield above
    ...tall4(0, 1.24, 0.3, 0.6, true), box("ochS", 0.76, 0.2, 0.06, 0, -0.09, 1.12), ...Array.from({ length: 7 }, (_, i) => box("verdIB", 0.025, 0.025, 0.17, -0.33 + i * 0.11, -0.17, 1.18)), box("verdI", 0.72, 0.04, 0.035, 0, -0.17, 1.34),
    plate("goldA", 0.05, [[-0.17, 2.24], [-0.17, 2.56], [0.17, 2.56], [0.17, 2.24], [0, 2.1]], -0.02), plate("wineAwn", 0.05, [[-0.13, 2.25], [-0.13, 2.52], [0.13, 2.52], [0.13, 2.25], [0, 2.15]], -0.035), plate("goldC", 0.05, [[-0.06, 2.36], [0, 2.46], [0.06, 2.36], [0, 2.26]], -0.05),
  ]));
  for (const s of [1, 3]) out.push(...on(s, tx + (s === 1 ? a : -a), ty, [...tall4(0, 2.18, 0.22, 0.36, s === 1)]));
  out.push(...on(2, tx, ty + a, tall4(0, 2.4, 0.2, 0.2)));
  // the cap of copper, green and swelling, under the scales
  const cap = (role: string, profile: [number, number][]): Primitive => ({ shape: "lathe", sides: 8, role, pos: [tx, ty, T + 0.03], rot: [0, 0, Math.PI / 8], profile });
  out.push(cap("verdIB", [[0.68, 0], [0.7, 0.05], [0.62, 0.1]]), cap("verdI", [[0.62, 0.1], [0.6, 0.22], [0.5, 0.38], [0.32, 0.5], [0.26, 0.56]]), cap("cream4", [[0.29, 0.54], [0.31, 0.6], [0.31, 0.72], [0, 0.72]]), cap("verdIC", [[0.38, 0.72], [0.37, 0.77], [0, 0.8]]));
  for (let i = 0; i < 8; i++) { const t = Math.PI / 8 + (i * Math.PI) / 4, p = (r: number, z: number): Vec3 => [tx + Math.cos(t) * r, ty + Math.sin(t) * r, T + 0.03 + z]; out.push(beam("verdIC", p(0.62, 0.1), p(0.61, 0.22), 0.04), beam("verdIC", p(0.61, 0.22), p(0.51, 0.38), 0.04), beam("verdIC", p(0.51, 0.38), p(0.3, 0.52), 0.04)); }
  out.push(...moved(grown(scales([[[-0.08, 0.06, 5], [0.07, 0.07, 3], [0.0, -0.06, 4], [0.13, -0.05, 2], [-0.13, -0.06, 2]].flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => cyl(i % 2 ? "goldA" : "goldC", 0.062, 0.034, x + (i % 2) * 0.008, y, i * 0.034, 9))), [...book(-0.03, 0.03, 0, "bookR"), ...book(-0.02, 0.03, 0.046, "bookB", 0.3), ...book(-0.04, 0.03, 0.092, "bookG", -0.2), flask(0.14, -0.08, 0, 1.0, "glassY")]]), 1.24), tx, ty, T + 0.8));
  // a stall on each side of the gate
  const stall = (p: number, q: number, stripes: readonly [string, string], goods: (m: number) => Primitive[]) => { const m = (p + q) / 2; out.push(box("wPit", q - p - 0.12, 0.03, 0.62, m, F - 0.03, 0.3), box("cabinetHi", q - p - 0.14, 0.12, 0.035, m, F - 0.08, 0.62), ...awning(p, q, -1.24, F - 0.03, 0.84, 1.14, stripes, "verdIB", 7), ...counter(p + 0.08, q - 0.08, -0.92, "cabinet", "cabinetHi", "ochS"), ...goods(m)); };
  stall(-1.88, -1.06, ["wineAwn", "cream4"], (m) => [...["bookR", "bookB", "bookO", "bookG"].flatMap((r, i) => book(m - 0.23, -0.92, 0.425 + i * 0.046, r, (i % 3 - 1) * 0.15)), ...book(m - 0.02, -0.95, 0.425, "bookV", 0.2), ...book(m - 0.02, -0.95, 0.471, "bookR"), ...[0.13, 0.25, 0.32].flatMap((x, i) => i < 2 ? roll(m + x, -0.92, 0.425, 0.052, 0.26, "paperB", "paper") : roll(m + 0.19, -0.92, 0.52, 0.052, 0.26, "paper", "paperB")), ...[-0.24, -0.12, 0, 0.12, 0.24].map((x, i) => box(["bookG", "bookR", "bookB", "bookO", "bookV"][i], 0.06, 0.09, 0.15, m + x, F - 0.08, 0.655))]);
  stall(0.06, 0.96, ["blueAwn", "cream4"], (m) => [...["glassR", "glassB", "glassY", "glassGr"].map((r, i) => flask(m - 0.32 + i * 0.12, -0.92 - (i % 2) * 0.05, 0.425, 1.05, r)), ...[["salt", 0.16], ["sandY", 0.33]].flatMap(([r, x]) => [cyl("juteB", 0.075, 0.09, m + (x as number), -0.92, 0.425, 9, 0.095), cyl(r as string, 0.09, 0.09, m + (x as number), -0.92, 0.515, 9, 0.012)]), ...[-0.24, -0.08, 0.08, 0.24].map((x, i) => flask(m + x, F - 0.08, 0.655, 0.85, ["glassGr", "glassA", "glassR", "glassB"][i]))]);
  // the yard: the covered wagon, its horse, what waits behind
  const cx = 1.47, cy = 0.02, len = 1.0;
  for (const s of [-1, 1]) for (const [y, r] of [[cy - 0.3, 0.2], [cy + 0.32, 0.26]]) out.push(...on(1, cx + s * 0.33, y, cartwheel(0, 0, 0, r)));
  for (const y of [cy - 0.3, cy + 0.32]) out.push(rod([cx - 0.33, y, 0.24], [cx + 0.33, y, 0.24], 0.03, 0.03, "wIron", 6));
  out.push(box("wareGreenB", 0.5, len, 0.07, cx, cy, 0.36), ...[-1, 1].flatMap((s) => [box("wareGreen", 0.05, len + 0.04, 0.2, cx + s * 0.26, cy, 0.42), box("goldA", 0.06, len + 0.06, 0.035, cx + s * 0.26, cy, 0.61)]), box("wareGreen", 0.5, 0.05, 0.2, cx, cy + len / 2, 0.42), box("wareGreen", 0.5, 0.05, 0.26, cx, cy - len / 2, 0.42), box("cabinetHi", 0.46, 0.16, 0.05, cx, cy - len / 2 + 0.02, 0.66));
  // the cover of linen on its hoops, open at both ends, a stripe of wine
  const arcOf = (r: number, h: number): [number, number][] => Array.from({ length: 8 }, (_, i) => { const t = Math.PI - (i / 7) * Math.PI; return [cx + Math.cos(t) * r, 0.62 + Math.sin(t) * h]; });
  const hoop = arcOf(0.3, 0.52), Y = [cy - 0.4, cy - 0.14, cy + 0.12, cy + 0.38, cy + 0.54];
  for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < hoop.length; i++) out.push(...face(j === 1 ? "wineAwn" : i % 2 ? "cream4" : "linen", [[hoop[i][0], Y[j], hoop[i][1]], [hoop[i + 1][0], Y[j], hoop[i + 1][1]], [hoop[i + 1][0], Y[j + 1], hoop[i + 1][1]], [hoop[i][0], Y[j + 1], hoop[i][1]]], 0.02));
  out.push(plate("wPit", 0.02, arcOf(0.28, 0.5), cy - 0.36), plate("wPit", 0.02, arcOf(0.28, 0.5), cy + 0.5), ...[cy - 0.41, cy + 0.55].flatMap((y) => hoop.slice(1).map((p, i) => beam("cream4B", [hoop[i][0], y, hoop[i][1]], [p[0], y, p[1]], 0.035))));
  out.push(...bale(cx - 0.08, cy - 0.38, 0.62, 0.24, 0.06, 0.22, "blueAwn"), ...sackOf(cx + 0.12, cy - 0.4, 0.62, 0.55));
  out.push(...[-1, 1].map((s) => beam("cabinetHi", [cx + s * 0.2, cy - 0.5, 0.42], [cx + s * 0.2, cy - 1.15, 0.52], 0.04)), ...on(3, cx, cy - 0.96, horse("horseB", "horseBD", "wineAwn")));
  out.push(...crate(1.24, 1.1, 0.02, 0.36, 0.32, 0.3), ...crate(1.24, 1.1, 0.32, 0.28, 0.26, 0.22), ...sackOf(1.62, 1.16, 0.02, 1.0), ...sackOf(1.8, 0.98, 0.02, 0.9, "jute", "salt"));
  return out;
}

// ---------- age 5: the exchange under its vault of zinc and glass ----------

/** An arched window of the works, its panes in iron, along N. */
const win5 = (x: number, z: number, w: number, h: number, lit = false): Primitive[] => {
  const dome = (g: number): [number, number][] => [[x - w / 2 - g, z - (g ? 0.02 : 0)], ...Array.from({ length: 7 }, (_, i): [number, number] => { const t = Math.PI - (i / 6) * Math.PI; return [x + Math.cos(t) * (w / 2 + g), z + h - w / 2 + Math.sin(t) * (w / 2 + g)]; }), [x + w / 2 + g, z - (g ? 0.02 : 0)]];
  return [plate("cem", 0.05, dome(0.055), -0.01), plate(lit ? "lit4" : "pane5", 0.05, dome(0), -0.025), box("steel5D", 0.02, 0.03, h - 0.03, x, -0.05, z), ...[0.3, 0.62].map((t) => box("steel5D", w, 0.03, 0.018, x, -0.05, z + h * t)), box("cemB", w + 0.18, 0.11, 0.05, x, -0.02, z - 0.06)];
};
/** Brick with its foot of dark stone, its corner piers and a cornice of teeth, `w` wide along N. */
const brick5 = (w: number, h: number): Primitive[] => {
  const n = Math.max(3, Math.round(w / 0.17));
  return [box("base5", w + 0.05, 0.08, 0.18, 0, 0.01, 0), box("cemB", w + 0.05, 0.07, 0.035, 0, 0.01, 0.18), box("cem", w + 0.1, 0.14, 0.08, 0, 0.01, h - 0.08), box("red5D", w, 0.05, 0.05, 0, 0.01, h - 0.18), ...Array.from({ length: n }, (_, i) => box("cemB", 0.06, 0.08, 0.06, -w / 2 + ((i + 0.5) * w) / n, 0.01, h - 0.145)), ...[-1, 1].flatMap((s) => [box("red5B", 0.12, 0.09, h - 0.26, s * (w / 2 - 0.06), 0.01, 0.2), box("cem", 0.15, 0.11, 0.05, s * (w / 2 - 0.06), 0.01, h * 0.62)])];
};

function post5(rng: Rng): Primitive[] {
  const C = -0.5, H = 1.14, F = -0.5, B = 1.36, S = 1.66, V = 1.02, my = (F + B) / 2, d = B - F;
  const out: Primitive[] = [box("och6", 3.94, 2.94, 0.012, 0, 0, 0), ...moved(paving(3.96, 2.96, ["slab6", "slab6B", "slab6C", "slab6"], "slab6D", rng, 0.42), 0, 0, 0.004)];
  // the walls of brick, their arched windows
  out.push(box("red5", 2 * H, d, S, C, my, 0));
  for (const s of [1, 3]) out.push(...on(s, C + (s === 1 ? H : -H), my, [...brick5(d, S), ...[-0.52, 0.04, 0.6].flatMap((x, i) => win5(s === 1 ? -x : x, 0.42, 0.34, 0.86, i === 1))]));
  out.push(...on(2, C, B, [...brick5(2 * H, S), ...gateDoor(0, 0.6, 0.86, "gre6"), ...[-0.74, 0.74].flatMap((x) => win5(x, 0.42, 0.34, 0.86, x > 0))]));
  // the vault: bands of zinc and of glass on ribs of iron, a lantern of glass along its crown
  const n = 12, at = (i: number, g = 0): [number, number] => { const t = Math.PI - (i / n) * Math.PI; return [C + Math.cos(t) * (H + 0.07 + g), S + Math.sin(t) * (V + g)]; };
  const bands = 7, y0 = F - 0.06, y1 = B + 0.06, step = (y1 - y0) / bands;
  for (let j = 0; j < bands; j++) for (let i = 0; i < n; i++) {
    const [a, za] = at(i), [b, zb] = at(i + 1), ya = y0 + j * step, yb = ya + step, glass = j % 2 === 1 && i > 1 && i < n - 2;
    out.push(...face(glass ? (i + j) % 3 ? "sky5" : "sky5B" : ["zinc5", "zinc5C", "zinc5B"][(i + j) % 3], [[a, ya, za], [b, ya, zb], [b, yb, zb], [a, yb, za]], 0.03));
  }
  for (let j = 0; j <= bands; j++) for (let i = 0; i < n; i++) { const [a, za] = at(i, 0.015), [b, zb] = at(i + 1, 0.015), y = y0 + j * step, end = j === 0 || j === bands; out.push(beam(end ? "cem" : "steel5B", [a, y, za], [b, y, zb], end ? 0.12 : 0.045)); }
  for (const i of [2, 4, 8, 10]) { const [a, za] = at(i, 0.012); out.push(beam("steel5B", [a, y0, za], [a, y1, za], 0.03)); }
  out.push(box("steel5", 0.36, d - 0.5, 0.1, C, my + 0.14, S + V - 0.02), box("sky5", 0.28, d - 0.56, 0.14, C, my + 0.14, S + V + 0.08), ...Array.from({ length: 6 }, (_, i) => box("steel5", 0.32, 0.03, 0.15, C, F + 0.42 + i * 0.272, S + V + 0.08)), box("zinc5D", 0.44, d - 0.44, 0.05, C, my + 0.14, S + V + 0.22));
  // both ends: a great fan of glass in its ring of pale stone
  const half = (r: number, v: number, z = S): [number, number][] => Array.from({ length: 15 }, (_, i) => { const t = Math.PI - (i / 14) * Math.PI; return [Math.cos(t) * r, z + Math.sin(t) * v]; });
  const fan = (lit: string): Primitive[] => [
    plate("red5", 0.06, half(H, V - 0.05), 0.02), plate("cem", 0.06, half(0.9, 0.84), -0.01), plate(lit, 0.06, half(0.8, 0.74), -0.03), plate("steel5", 0.06, half(0.27, 0.25), -0.045), plate("brass5", 0.06, half(0.2, 0.18), -0.06),
    ...[1, 2, 3, 4, 5, 6, 7].map((i) => { const t = (i / 8) * Math.PI; return beam("steel5", [Math.cos(t) * 0.24, -0.065, S + Math.sin(t) * 0.22], [Math.cos(t) * 0.8, -0.065, S + Math.sin(t) * 0.74], 0.03); }),
    ...half(0.53, 0.49).slice(1).map((p, i) => beam("steel5", [half(0.53, 0.49)[i][0], -0.065, half(0.53, 0.49)[i][1]], [p[0], -0.065, p[1]], 0.028)),
  ];
  out.push(...on(0, C, F, fan("sky5")), ...on(2, C, B, fan("sky5B")));
  // the front: the wide gate, its leaves of teal slid open, its board, bales and crates within
  out.push(...on(0, C, F, [
    ...brick5(2 * H, S), box("cem", 1.12, 0.08, 1.24, 0, -0.02, 0), box("wPit", 0.92, 0.09, 1.1, 0, -0.025, 0), box("cem", 1.24, 0.2, 0.08, 0, -0.05, 1.2), box("steel5", 1.34, 0.08, 0.05, 0, -0.1, 1.13),
    ...[-1, 1].flatMap((s) => [box("teal5", 0.26, 0.05, 1.06, s * 0.46, -0.1, 0.04), beam("teal5B", [s * 0.46 - 0.1, -0.13, 0.1], [s * 0.46 + 0.1, -0.13, 1.04], 0.03), ...[0.06, 0.55, 1.03].map((z) => box("teal5B", 0.26, 0.06, 0.04, s * 0.46, -0.105, z))]),
    ...crate5(-0.18, -0.05, 0.03, 0.28, 0.26), ...crate5(-0.16, -0.05, 0.29, 0.22, 0.2), ...barrel(0.16, -0.06, 0.03, 0.12, 0.32, "gre6"), box("lit4", 0.6, 0.095, 0.1, 0, -0.027, 0.94),
    box("gre6", 1.0, 0.06, 0.2, 0, -0.12, 1.3), box("och6", 1.06, 0.04, 0.26, 0, -0.1, 1.27), ...Array.from({ length: 8 }, (_, i) => box("cem", i % 3 === 2 ? 0.035 : 0.075, 0.02, 0.1, -0.36 + i * 0.105, -0.155, 1.35)),
  ]));
  // the two pavilions, their caps of zinc
  const P = 2.42, a = 0.27;
  for (const x of [C - H + 0.02, C + H - 0.02]) {
    const y = F - 0.06;
    out.push(box("red5", 2 * a, 2 * a, P, x, y, 0));
    for (let s = 0; s < 4; s++) out.push(...on(s, x + [0, a, 0, -a][s], y + [-a, 0, a, 0][s], [...brick5(2 * a, P), ...win5(0, 1.86, 0.2, 0.34, s === 0), box("cem", 2 * a + 0.05, 0.08, 0.06, 0, 0, S - 0.04)]));
    out.push({ shape: "hull", role: "zinc5B", pos: [x, y, P], planes: [[0, 0, -1, 0], [1.9, 0, 1, 0.64], [-1.9, 0, 1, 0.64], [0, 1.9, 1, 0.64], [0, -1.9, 1, 0.64]] }, rod([x, y, P + 0.58], [x, y, P + 0.86], 0.028, 0.01, "brass5", 6), rock("brass5", x, y, P + 0.7, 0.055, 0.055, 0.055, () => 0.5, 0, 1));
  }
  // the scales on a pedestal over the keystone
  const top = S + V;
  out.push(box("cem", 0.52, 0.34, 0.34, C, F - 0.02, top - 0.12), box("cemB", 0.6, 0.42, 0.07, C, F - 0.02, top + 0.2), ...[-1, 1].map((s) => plate("cem", 0.2, s < 0 ? [[-0.5, top - 0.14], [-0.26, top + 0.16], [-0.26, top - 0.2]] : [[0.26, top - 0.2], [0.26, top + 0.16], [0.5, top - 0.14]], F - 0.02)).map((p) => ({ ...p, pos: [C, 0, 0] as Vec3 })));
  out.push(...moved(grown(scales([[...[[-0.07, 0.04, 0.09, 0.17], [0.1, 0.06, 0.065, 0.12], [0.03, -0.1, 0.05, 0.09]].flatMap(([x, y, r, h]) => [cyl("brassD", r, h, x, y, 0, 10), cyl("brassL", r * 0.45, h * 0.3, x, y, h, 8)])], [...crate5(-0.05, 0.03, 0, 0.2, 0.17), ...crate5(0.12, -0.06, 0, 0.13, 0.11), ...crate5(-0.04, 0.03, 0.17, 0.13, 0.1, 0.3)]]), 1.3), C, F - 0.02, top + 0.27));
  // the stalls under their stripes of ochre, on both sides of the gate
  const stall = (p: number, q: number, goods: (m: number) => Primitive[]) => { const m = (p + q) / 2; out.push(...awning(p, q, -1.34, F - 0.34, 0.86, 1.14, ["och6", "cem"], "steel5", 6), ...counter(p + 0.08, q - 0.08, -1.05, "crate5B", "gre6", "crate5"), ...goods(m)); };
  stall(-1.92, -1.08, (m) => [...crate5(m - 0.24, -1.05, 0.425, 0.2, 0.09), ...[[-0.29, -1.09], [-0.2, -1.09], [-0.29, -1.0], [-0.2, -1.0], [-0.245, -1.045]].map(([x, y], i) => rock(i % 2 ? "sig5" : "ora5", m + x, y, 0.54 + (i === 4 ? 0.05 : 0), 0.045, 0.045, 0.045, () => 0.5, 0, 1)), cyl("yel5", 0.09, 0.08, m, -1.05, 0.425, 11), cyl("yel5B", 0.08, 0.06, m, -1.05, 0.505, 11), ...[0.16, 0.27].flatMap((x, i) => jar(m + x, -1.05, 0.425, 0.6, i ? "teal5" : "blue5", "cem"))]);
  stall(0.08, 0.92, (m) => [...["teal5", "sig5", "blue5"].flatMap((r, i) => roll(m - 0.28 + i * 0.115, -1.05, 0.425, 0.053, 0.26, r, "cem")), ...roll(m - 0.22, -1.05, 0.52, 0.053, 0.26, "yel5", "cem"), ...crate5(m + 0.14, -1.05, 0.425, 0.17, 0.14), rod([m + 0.28, -1.05, 0.425], [m + 0.28, -1.05, 0.6], 0.045, 0.045, "brass5", 9), rock("lit4", m + 0.28, -1.05, 0.63, 0.045, 0.045, 0.05, () => 0.5, 0, 1)]);
  // the siding: two wagons on their rails, under a canopy of zinc and glass on iron posts
  const rx = 1.45;
  out.push(box("gro5", 0.74, 2.86, 0.03, rx, 0, 0), ...rails(-1.42, 1.42, rx, "y", 0.02));
  const car = (y: number, role: string, load: Primitive[]) => out.push(...on(1, rx, y, moved(grown(wagon(0, 0, role, 0.86), 1.12), 0, 0, 0.02)), ...moved(load, rx, y, 0.47));
  car(-0.82, "teal5", [...crate5(-0.03, 0.22, 0, 0.32, 0.27), ...crate5(0.02, -0.18, 0, 0.36, 0.3), ...crate5(0, 0.02, 0.3, 0.27, 0.22, 0.2)]);
  car(0.3, "sig5", [...[-0.27, 0, 0.27].flatMap((y, i) => barrel(i % 2 ? 0.03 : -0.02, y, 0, 0.13, 0.33, i === 1 ? "gre6" : "crate5"))]);
  out.push(box("steel5", 0.07, 0.3, 0.05, rx, -0.26, 0.24));
  const q0 = -0.18, q1 = 1.4, m = 5;
  for (let j = 0; j < m; j++) { const p = q0 + ((q1 - q0) * j) / m, q = p + (q1 - q0) / m; out.push(...face(j % 2 ? "sky5" : "zinc5C", [[0.72, p, 1.62], [0.72, q, 1.62], [1.94, q, 1.3], [1.94, p, 1.3]], 0.035), beam("steel5", [0.72, p, 1.63], [1.94, p, 1.31], 0.035)); }
  out.push(beam("steel5", [0.72, q1, 1.63], [1.94, q1, 1.31], 0.035), box("och6", 0.05, q1 - q0 + 0.06, 0.1, 1.95, (q0 + q1) / 2, 1.23));
  for (const y of [q0 + 0.08, (q0 + q1) / 2, q1 - 0.08]) out.push(cyl("base5", 0.07, 0.1, 1.9, y, 0, 8), rod([1.9, y, 0.08], [1.9, y, 1.28], 0.036, 0.03, "steel5", 8), beam("steel5", [1.9, y, 1.04], [1.7, y, 1.33], 0.032));
  return out;
}

/** The model of each kind, its age in its name; its front to -y. */
export const TRADE_POSTS: Readonly<Record<string, Model>> = {
  trade2: { w: 3, d: 2, parts: { Lone: post2 } }, trade3: { w: 3, d: 3, parts: { Lone: post3 } }, trade4: { w: 4, d: 3, parts: { Lone: post4 } }, trade5: { w: 4, d: 3, parts: { Lone: post5 } },
};

const drawn = new Map<string, ReturnType<typeof polysOf>>();
function postTile(kind: string, i: number): Primitive[] {
  const m = TRADE_POSTS[kind];
  if (!m || i >= m.w * m.d) return [];
  if (!drawn.has(kind)) drawn.set(kind, polysOf(m.parts.Lone(subRng(7, `${kind} Lone`))));
  return cellPrims(drawn.get(kind)!, m.w, m.d, i % m.w, Math.floor(i / m.w));
}

const WOOD = /^(oak|plank|shedPost|silver|crate|gold|frame3|beam|post[ABD]|cartGreen|cabinet|wareGreen)/, STONE = /^(granite|slate|fieldStone|barn|cobble3|honey4|ochS|sett4)/;
export const tradepost: BuildingArchetype = {
  id: "tradepost",
  label: "Trading post of a storage quarter, one per age (kind)",
  defaults: { kind: "trade2", from: 0, count: 24, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: PALETTE,
  materials: Object.fromEntries(Object.keys(PALETTE).filter((r) => WOOD.test(r) || STONE.test(r)).map((r) => [r, WOOD.test(r) ? "wood" : "rock"])),
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1);
    if (cell >= 0) return postTile(kind, cell);
    return fromAlbum(shape.sides, (i) => i + v >= Number(params.count) ? [] : postTile(kind, Number(params.from ?? 0) + i + v));
  },
};

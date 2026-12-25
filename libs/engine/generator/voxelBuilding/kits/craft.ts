/**
 * The growing craft buildings (grow_craft1, grow_craft2): one tile of a workshop. Every kind of workshop has the same
 * open base (beaten earth, a low kerb where the workshop ends, posts at its corners) and its own things, taken from the
 * single building of the same work and drawn at a tile's scale, so that it is known at a glance. Three looks per tile:
 * the big object of the single building, its stock, its second work; side by side they read as one larger workshop.
 * The parameter `kind` names the workshop; "base" is the small one a building starts as, its way in on the door side.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { modelPrims } from "../../../asset/voxelEnv/generate.ts";
import { hashName } from "../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { rock, rod } from "./camp.ts";
import { dryingRack, HAMLET, logBench, woodStack } from "./yardThings.ts";
import { barrel, box, cyl, gable, grown, heap, moved, post, sack, trestle, trunk, turned, type Rng } from "./hameauOutils.ts";
import { shadeHollows } from "./rustique.ts";
import { age1 } from "./age1.ts";
import { hameau } from "./hameau.ts";

/** The look (0 to 2) behind the seed of a tile (generate.ts tileSeed, look seed 1: 7919 + hash % 100000 + v * 104729). */
const lookOf = (seed: number): number => Math.max(0, Math.floor((seed - 7919) / 104729)) % 3;

/** A piece of a single building: its ground left out, scaled to a tile. */
function single(kit: BuildingArchetype, piece: string, k: number, ctx: KitContext, fill = 70): Primitive[] {
  // the seed of the piece's own first look (not mirrored)
  const seed = 7919 + (hashName("Piece") % 100000);
  const prims = kit.generate({ ...kit.defaults, piece, fill }, { layer: "H", sides: ["out", "out", "out", "out"], notches: [] }, { ...ctx, seed });
  return grown(prims.filter((p) => !/^(earth|earthDark|spoil|smoke|smokeB)$/.test(p.role)), k);
}

// ---------- shared small things ----------

const pot = (x: number, y: number, s = 1, role = "clay", top = "water"): Primitive[] => [
  cyl(role, 0.07 * s, 0.13 * s, x, y, 0, 8, 0.095 * s),
  cyl(top, 0.075 * s, 0.012, x, y, 0.13 * s, 8),
];
const table = (x: number, y: number, w: number, d: number, h = 0.22): Primitive[] => [
  box("plank", w, d, 0.04, x, y, h),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => post(x + a * (w / 2 - 0.04), y + b * (d / 2 - 0.04), h, 0.022, "pole", 5)),
];
/** Things of one shape in a pile: `rows` layers of `n`, one less each layer. */
const pile = (make: (x: number, z: number, i: number) => Primitive[], x: number, n: number, rows: number, dx: number, dz: number): Primitive[] =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: n - r }, (_, i) => make(x + (i - (n - r - 1) / 2) * dx, r * dz, i + r)).flat()).flat();
const logs = (x: number, y: number, len = 0.42, rows = 3): Primitive[] =>
  pile((px, z, i) => trunk([px, y - len / 2, 0.055 + z], [px, y + len / 2, 0.055 + z], 0.055, i % 2 ? "log" : "logB", "logCut", 7, 2), x, rows + 1, rows, 0.11, 0.095);
const stones = (x: number, y: number, rng: Rng, n = 6, role = ["stone", "stoneDark", "stoneTop"]): Primitive[] => heap(role, x, y, 0.16, 0.14, n, 0.11, 0.2, rng);
const barks = (x: number, y: number, rz = 0): Primitive[] =>
  [0, 1, 2].flatMap((i) => [
    box("barkPale", 0.34, 0.26, 0.03, x + i * 0.012, y, 0.01 + i * 0.035, rz + 0.12 * i),
    box(["paintRed", "paintBlue", "paintOchre"][i], 0.28, 0.05, 0.012, x + i * 0.012, y, 0.04 + i * 0.035, rz + 0.12 * i),
  ]);
const gourds = (x: number, y: number): Primitive[] =>
  [["paintRed", -0.14], ["paintOchre", 0], ["paintBlue", 0.14]].flatMap(([role, d]) => [
    cyl("straw", 0.065, 0.09, x + (d as number), y, 0, 8, 0.04), cyl(role as string, 0.04, 0.07, x + (d as number), y, 0.09, 8, 0.02),
  ]);

// ---------- the workshops: for each kind, its three looks ----------

type Look = (rng: Rng, ctx: KitContext) => Primitive[];

const KINDS: Record<string, [Look, Look, Look]> = {
  // ----- age 1 -----
  slab: [
    (_r, c) => [...single(age1, "slab", 1.35, c), ...pot(0.27, 0.27, 0.9, "stoneDark", "ash")],
    (r) => [...stones(-0.14, -0.12, r, 7), ...stones(0.18, 0.16, r, 4, ["stoneTop", "stone"]), ...pot(0.22, -0.22)],
    (r) => [rock("stoneTop", 0, 0.05, 0.12, 0.34, 0.26, 0.13, r, 0.1), rock("stone", -0.1, 0, 0.24, 0.09, 0.07, 0.05, r, 0.2, 0), rod([0.05, 0.05, 0.22], [0.25, -0.1, 0.34], 0.018, 0.018, "pole", 5), box("stoneDark", 0.09, 0.07, 0.07, 0.26, -0.11, 0.31), ...logBench(0, -0.27, HAMLET)],
  ],
  hearth: [
    (_r, c) => [...single(age1, "campfire", 1.05, c), rod([-0.34, 0, 0], [-0.34, 0, 0.4], 0.02, 0.018, "pole"), rod([0.34, 0, 0], [0.34, 0, 0.4], 0.02, 0.018, "pole"), rod([-0.37, 0, 0.39], [0.37, 0, 0.39], 0.014, 0.014, "pole"), cyl("soot", 0.08, 0.1, 0, 0, 0.24, 9, 0.11)],
    (r) => [...logs(-0.14, -0.02, 0.44, 2), ...pot(0.22, -0.18, 1.2, "soot", "ash"), ...pot(0.24, 0.14), rock("stone", 0.1, 0.28, 0.03, 0.09, 0.07, 0.05, r)],
    (r, c) => [...grown(single(age1, "campfire", 1, c), 0.6).map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + 0.16, (p.pos?.[1] ?? 0) + 0.16, p.pos?.[2] ?? 0] as [number, number, number] })), ...moved(dryingRack(0, 0, ["paintRed", "clay"], HAMLET), -0.06, -0.2), rock("stoneDark", -0.24, 0.2, 0.06, 0.13, 0.11, 0.08, r)],
  ],
  school: [
    (_r, c) => single(age1, "school", 0.43, c, 100),
    (r) => [rock("stoneTop", 0, -0.2, 0.2, 0.16, 0.1, 0.28, r, 0.1), box("paintOchre", 0.16, 0.02, 0.04, 0, -0.1, 0.3), box("paintRed", 0.1, 0.02, 0.04, 0, -0.1, 0.2), ...logBench(0, 0.2, HAMLET), ...gourds(0, 0.02)],
    () => [...table(-0.08, -0.14, 0.44, 0.24), ...gourds(-0.08, -0.14).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.26] as [number, number, number] })), ...barks(0.14, 0.2, 0.2), ...logBench(-0.14, 0.24, HAMLET)],
  ],
  store: [
    (_r, c) => single(age1, "woodpile", 0.9, c, 100),
    (r) => [...[[-0.2, -0.18, "straw"], [0.18, -0.2, "fibre"], [0.02, 0.16, "stone"]].flatMap(([x, y, load]) => [cyl("wicker", 0.1, 0.2, x as number, y as number, 0, 10, 0.16), cyl("wickerDark", 0.17, 0.03, x as number, y as number, 0.18, 10), ...heap([load as string], x as number, y as number, 0.09, 0.09, 4, 0.1, 0.1, r).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.2] as [number, number, number] }))])],
    (r) => [...logs(-0.12, -0.08, 0.5, 3), sack("hide", 0.24, 0.1, 0, 0.2, r), sack("hideB", 0.14, 0.28, 0, 0.17, r), sack("hide", 0.27, -0.16, 0, 0.16, r)],
  ],
  // ----- age 2 -----
  carpenter: [
    (_r, c) => single(hameau, "charpentier", 0.33, c),
    () => [...pile((x, z, i) => [box(i % 2 ? "plankPale" : "plank", 0.13, 0.56, 0.05, x, -0.04, z)], -0.06, 4, 3, 0.15, 0.06), ...trunk([0.3, -0.3, 0.07], [0.3, 0.3, 0.07], 0.07, "log", "logCut", 8, 2)],
    () => [...trestle(-0.2, 0, 0.24, 0.3), ...trestle(0.2, 0, 0.24, 0.3), ...trunk([-0.36, 0, 0.31], [0.36, 0, 0.31], 0.085, "log", "logCut", 8, 2), box("steel", 0.02, 0.3, 0.14, 0.06, 0, 0.34), box("plankPale", 0.5, 0.1, 0.035, 0, 0.3, 0.01), cyl("log", 0.08, 0.16, -0.24, 0.27, 0, 9)],
  ],
  ropewalk: [
    (_r, c) => single(hameau, "cordier", 0.34, c),
    (r) => [...[[-0.17, -0.14], [0.18, 0.02], [-0.1, 0.22]].flatMap(([x, y]) => [cyl("rope2", 0.15, 0.06, x, y, 0, 12), cyl("fibre", 0.12, 0.05, x, y, 0.06, 12), cyl("dark", 0.05, 0.012, x, y, 0.11, 8)]), ...heap(["fibre", "fibreB"], 0.2, -0.26, 0.1, 0.08, 4, 0.12, 0.1, r)],
    () => [...moved(turned(trestle(0, 0, 0.36, 0.3), Math.PI / 2), 0, -0.34), ...moved(turned(trestle(0, 0, 0.36, 0.3), Math.PI / 2), 0, 0.34), ...[-0.09, 0, 0.09].map((x) => rod([x, -0.34, 0.37], [x, 0.34, 0.37], 0.022, 0.022, "rope2", 5)), ...gourds(0, 0).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1] + 0.05, p.pos![2]] as [number, number, number] }))],
  ],
  stonecutter: [
    // a tall pale stone being raised under its hoist
    (_r, c) => [...moved(single(hameau, "tailleur", 0.36, c), 0.05, 0.1), box("cutTop", 0.17, 0.14, 0.62, -0.16, -0.2, 0, 0.3), box("paintOchre", 0.19, 0.16, 0.05, -0.16, -0.2, 0.4, 0.3), rod([-0.38, -0.3, 0], [-0.16, -0.2, 0.9], 0.025, 0.02, "polePale"), rod([0.08, -0.3, 0], [-0.16, -0.2, 0.9], 0.025, 0.02, "polePale")],
    (r) => [...[[-0.2, -0.16, 0], [0.08, -0.16, 0], [-0.2, 0.08, 0], [0.08, 0.08, 0], [-0.06, -0.16, 0.17], [-0.06, 0.08, 0.17]].flatMap(([x, y, z], i) => [box(i % 2 ? "cut" : "cutB", 0.25, 0.2, 0.16, x, y, z), box("cutTop", 0.21, 0.16, 0.012, x, y, z + 0.16)]), ...stones(0.24, 0.24, r, 4)],
    (r) => [box("cutB", 0.4, 0.3, 0.26, -0.05, -0.05, 0, 0.3), box("cutTop", 0.26, 0.26, 0.02, 0.01, -0.03, 0.26, 0.3), rod([0.04, 0.02, 0.28], [0.24, 0.2, 0.4], 0.016, 0.016, "steel", 5), box("polePale", 0.12, 0.08, 0.08, 0.25, 0.21, 0.37, 0.4), ...stones(-0.2, 0.24, r, 5), ...heap(["cutTop"], 0.22, -0.24, 0.14, 0.12, 7, 0.05, 0.02, r)],
  ],
  engraver: [
    // a tall painted post board over the table
    (_r, c) => [...moved(single(hameau, "graveur", 0.36, c), 0.04, 0.1), post(-0.26, -0.26, 0.86, 0.03, "pole"), post(0.1, -0.26, 0.86, 0.03, "pole"), box("paintCream", 0.38, 0.05, 0.5, -0.08, -0.26, 0.32), ...["paintRed", "paintBlue", "paintOchre"].map((role, i) => box(role, 0.3, 0.07, 0.09, -0.08, -0.26, 0.38 + i * 0.15))],
    () => [...[-0.3, 0.3].flatMap((x) => [post(x, -0.12, 0.34, 0.025, "pole"), post(x, 0.2, 0.34, 0.025, "pole")]), ...[-0.12, 0.2].map((y) => rod([-0.34, y, 0.34], [0.34, y, 0.34], 0.018, 0.018, "polePale", 5)), ...[[-0.17, "paintRed"], [0.04, "paintBlue"], [0.23, "paintOchre"]].flatMap(([x, role]) => [box("barkPale", 0.17, 0.38, 0.03, x as number, 0.04, 0.36), box(role as string, 0.13, 0.06, 0.012, x as number, -0.05, 0.39), box("paintCream", 0.08, 0.08, 0.012, x as number, 0.1, 0.39, 0.8)])],
    () => [...table(0, -0.05, 0.56, 0.3), ...["paintRed", "paintOchre", "paintBlue", "paintBlack"].flatMap((role, i) => [cyl("clay", 0.045, 0.07, -0.19 + i * 0.125, -0.1, 0.26, 8), cyl(role, 0.034, 0.012, -0.19 + i * 0.125, -0.1, 0.33, 8)]), box("barkPale", 0.3, 0.16, 0.02, 0, 0.04, 0.26, 0.1), ...barks(0.1, 0.28)],
  ],
  loom: [
    (_r, c) => single(hameau, "metier_tisser", 0.33, c),
    () => pile((x, z, i) => trunk([x, -0.26, 0.08 + z], [x, 0.22, 0.08 + z], 0.08, ["linen", "paintRed", "linenB", "paintBlue"][i % 4], "linenB", 9, 2), 0, 3, 3, 0.17, 0.13),
    (r) => [...[[-0.2, -0.14, "paintRed"], [0.16, -0.18, "paintBlue"], [-0.02, 0.18, "paintOchre"]].flatMap(([x, y, role]) => [cyl("clayDark", 0.11, 0.17, x as number, y as number, 0, 10, 0.14), cyl(role as string, 0.125, 0.012, x as number, y as number, 0.17, 10)]), post(0.14, 0.22, 0.4, 0.025), post(0.38, 0.22, 0.4, 0.025), rod([0.12, 0.22, 0.4], [0.4, 0.22, 0.4], 0.015, 0.015, "polePale", 5), box("paintRed", 0.09, 0.03, 0.24, 0.2, 0.22, 0.16), box("linen", 0.09, 0.03, 0.2, 0.32, 0.22, 0.2), rock("wool", 0.28, -0.02, 0.06, 0.1, 0.09, 0.08, r, 0.25, 0)],
  ],
  kiln: [
    (_r, c) => single(hameau, "four_briques", 0.46, c),
    () => [-0.24, -0.08, 0.08, 0.24].flatMap((y, j) => [-0.24, 0, 0.24].map((x, i) => box((i + j) % 2 ? "brickPale" : "clayPale", 0.19, 0.11, 0.07, x, y, 0, 0.05 * (i - j)))),
    () => [...[0, 1, 2, 3].flatMap((k) => [-0.14, 0.04, 0.22].slice(0, k < 3 ? 3 : 2).map((x, i) => box((i + k) % 2 ? "brick" : "brickB", 0.17, 0.3, 0.075, x, -0.12, k * 0.078))), ...logs(-0.1, 0.24, 0.24, 2)],
  ],
  grinder: [
    (_r, c) => single(hameau, "mortier", 0.46, c),
    () => [...table(0, -0.14, 0.62, 0.22), ...[-0.2, 0, 0.2].flatMap((x, i) => pot(x, -0.14, 0.8, "gourd", i === 1 ? "soot" : "vialO").map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.26] as [number, number, number] }))), ...pot(-0.18, 0.18, 1.5, "gourdB", "soot"), ...pot(0.14, 0.2, 1.3, "gourdG", "soot")],
    (r) => [cyl("mortarStone", 0.13, 0.2, -0.08, -0.04, 0, 12, 0.19), cyl("soot", 0.15, 0.015, -0.08, -0.04, 0.2, 12), rod([-0.06, -0.02, 0.19], [0.14, 0.1, 0.46], 0.035, 0.025, "polePale", 6), ...heap(["coal", "coalHi"], 0.22, -0.2, 0.12, 0.1, 6, 0.08, 0.08, r), sack("hide", 0.2, 0.26, 0, 0.18, r)],
  ],
  tarpit: [
    // a cauldron slung high over its fire, beside the pit
    (_r, c) => [...moved(single(hameau, "fosse_goudron", 0.42, c), 0.06, 0.08), ...[[-0.36, -0.3], [0.02, -0.34], [-0.2, -0.02]].map(([x, y]) => rod([x, y, 0], [-0.18, -0.22, 0.86], 0.024, 0.018, "polePale")), cyl("steel", 0.09, 0.17, -0.18, -0.22, 0.28, 10, 0.14), cyl("tar", 0.13, 0.015, -0.18, -0.22, 0.45, 10), rod([-0.18, -0.22, 0.45], [-0.18, -0.22, 0.84], 0.008, 0.008, "rope2", 4), cyl("fire", 0.1, 0.24, -0.18, -0.22, 0, 6, 0.01), cyl("flame", 0.06, 0.17, -0.16, -0.22, 0, 5, 0.005)],
    () => [...barrel(-0.2, -0.16, 0.28, 0.13), ...barrel(0.14, -0.2, 0.28, 0.13), ...barrel(-0.04, 0.14, 0.28, 0.13), cyl("tar", 0.11, 0.012, -0.2, -0.16, 0.29, 10), cyl("tarHi", 0.11, 0.012, -0.04, 0.14, 0.29, 10), ...pot(0.26, 0.2, 1, "clayDark", "tar")],
    () => [...logs(-0.14, -0.06, 0.44, 3), cyl("tar", 0.15, 0.015, 0.22, 0.14, 0, 12), cyl("tarHi", 0.07, 0.008, 0.2, 0.12, 0.015, 9), ...pot(0.2, -0.22, 1.1, "clayDark", "tar")],
  ],
  smelter: [
    (_r, c) => single(hameau, "bas_fourneau", 0.46, c),
    (r) => [...heap(["oreIron", "oreIronHi", "oreIronDark"], -0.16, -0.14, 0.18, 0.15, 9, 0.12, 0.2, r), ...heap(["coal", "coalHi", "coalDark"], 0.18, 0.14, 0.18, 0.15, 9, 0.12, 0.2, r)],
    () => [...pile((x, z) => [box("ingot", 0.11, 0.3, 0.06, x, -0.16, z), box("ingotB", 0.08, 0.24, 0.01, x, -0.16, z + 0.06)], -0.08, 4, 3, 0.13, 0.072), cyl("log", 0.11, 0.17, 0.08, 0.2, 0, 9), box("soot", 0.24, 0.1, 0.08, 0.08, 0.2, 0.17), box("steel", 0.16, 0.08, 0.02, 0.06, 0.2, 0.25), rod([-0.28, 0.14, 0.02], [-0.1, 0.32, 0.03], 0.018, 0.018, "polePale", 5)],
  ],
};

// ---------- the base every workshop shares ----------

/** Outward normal of each side: N, E, S, W. */
const OUT: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const EDGE = 0.45;

/** Beaten earth to the tile's edge where the workshop goes on, pulled in where it ends. */
function floor(shape: TileShape, role: string): Primitive[] {
  const [n, e, s, w] = shape.sides.map((k) => (k === "out" || k === "door" ? 0.45 : 0.5));
  return [box(role, w + e, n + s, 0.018, (e - w) / 2, (s - n) / 2, 0)];
}

/** The low kerb on the outer sides, a post where two of them meet, a tall one with a beam on the look that has it. */
function walls(shape: TileShape, age: 1 | 2, tall: boolean, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  const outer = shape.sides.map((k) => k === "out");
  OUT.forEach(([dx, dy], i) => {
    if (!outer[i]) return;
    // the middle stays open: one walks from a workshop to the next
    for (const j of [-2, -1.35, 1.35, 2]) {
      const t = j * 0.18, x = dx ? dx * EDGE : t, y = dy ? dy * EDGE : t;
      if (age === 1) out.push(rock(Math.abs(j) < 2 ? "stone" : "stoneDark", x, y, 0.035, 0.065, 0.065, 0.05, rng, 0.2, 0));
      else out.push(post(x, y, 0.13, 0.026, "logB", 6));
    }
    for (const t of [-0.3, 0.3]) if (age === 2) out.push(box("plankB", dx ? 0.035 : 0.14, dy ? 0.035 : 0.14, 0.035, dx ? dx * EDGE : t, dy ? dy * EDGE : t, 0.11));
  });
  for (let c = 0; c < 4; c++) {
    const a = c, b = (c + 1) % 4;
    if (!outer[a] || !outer[b]) continue;
    const x = (OUT[a][0] + OUT[b][0]) * EDGE, y = (OUT[a][1] + OUT[b][1]) * EDGE;
    out.push(post(x, y, 0.55, 0.033, "pole", 6), box(age === 1 ? "hide" : "paintOchre", 0.08, 0.08, 0.05, x, y, 0.45));
  }
  // an open frame over one outer side: two posts and a beam, hides (age 1) or ropes' pegs hung from it
  const side = tall ? outer.indexOf(true) : -1;
  if (side >= 0) {
    const [dx, dy] = OUT[side], end = (s: number): [number, number] => [dx ? dx * EDGE : s * 0.4, dy ? dy * EDGE : s * 0.4];
    const [a, b] = [end(-1), end(1)];
    out.push(post(a[0], a[1], 0.66, 0.03, "pole"), post(b[0], b[1], 0.66, 0.03, "pole"), rod([a[0], a[1], 0.65], [b[0], b[1], 0.65], 0.022, 0.022, "polePale", 5));
    for (const s of [-0.2, 0.12]) {
      const x = dx ? dx * EDGE : s, y = dy ? dy * EDGE : s;
      out.push(box(age === 1 ? "hideB" : "linen", dx ? 0.025 : 0.16, dy ? 0.025 : 0.16, 0.2, x, y, 0.44));
    }
  }
  return out;
}

/** The small workshop a building starts as: a lean-to at the back, a bench and tools, the way in left open. */
function start(shape: TileShape, age: 1 | 2, rng: Rng): Primitive[] {
  const door = Math.max(0, shape.sides.indexOf("door"));
  // drawn with the way in to the south, then turned: S -> door side
  const roof = age === 1 ? gable("thatch", "thatchB", "thatchB", 0, -0.2, 0.6, 0.84, 0.46, 0.24, 4, 0.04, 0.3) : gable("roofWood", "roofWoodB", "woodDark", 0, -0.2, 0.62, 0.86, 0.46, 0.24, 4, 0.04, 0.3);
  const back = age === 1 ? "hide" : "wall";
  const out: Primitive[] = [
    ...[[-0.37, -0.38], [0.37, -0.38], [-0.37, -0.03], [0.37, -0.03]].map(([x, y]) => post(x, y, 0.64, 0.035, "log", 6)),
    ...roof,
    box(back, 0.74, 0.035, 0.4, 0, -0.39, 0.08),
    ...table(-0.1, -0.2, 0.4, 0.2),
    box("stone", 0.09, 0.07, 0.06, -0.16, -0.2, 0.26), rod([-0.1, -0.22, 0.27], [0.08, -0.16, 0.29], 0.015, 0.015, "polePale", 5),
    ...pot(0.26, -0.18, 1.1),
    sack(age === 1 ? "hideB" : "fibre", 0.28, 0.12, 0, 0.16, rng),
    ...woodStack(-0.28, 0.2, HAMLET),
    box("plank", 0.3, 0.14, 0.02, 0.02, 0.41, 0.015),
  ];
  // the door side is N, E, S or W: quarter turns from south
  return turned(out, ((door - 2 + 4) % 4) * (Math.PI / 2));
}

/** The tile of one worker: the same small home on every tile, so that side by side they read as one each. */
function worker(age: 1 | 2, v: number): Primitive[] {
  const cloth = ["paintRed", "paintOchre", "paintBlue"][v];
  const home: Primitive[] = age === 1
    // a hide shelter: a low cone on its poles, its dark way in to the south
    ? [
      { shape: "frustum", r0: 0.27, r1: 0.05, h: 0.5, sides: 8, role: "hide", pos: [0, -0.1, 0] },
      { shape: "frustum", r0: 0.275, r1: 0.22, h: 0.1, sides: 8, role: "hideB", pos: [0, -0.1, 0] },
      box("dark", 0.14, 0.06, 0.22, 0, 0.14, 0),
      ...[[-0.06, -0.02], [0.06, 0.01], [0, -0.05]].map(([x, y]) => rod([x, y - 0.1, 0.42], [-x, -y - 0.1, 0.66], 0.012, 0.01, "pole", 4)),
    ]
    // a timber lodge: board walls, a steep little roof, a door
    : [
      box("wall", 0.46, 0.34, 0.34, 0, -0.12, 0),
      ...[[-0.23, -0.29], [0.23, -0.29], [-0.23, 0.05], [0.23, 0.05]].map(([x, y]) => post(x, y, 0.36, 0.028, "log")),
      ...gable("roofWood", "roofWoodB", "woodDark", 0, -0.12, 0.34, 0.56, 0.46, 0.26, 4, 0.035, 0.2),
      box("dark", 0.13, 0.02, 0.25, -0.06, 0.055, 0),
    ];
  return [
    ...home,
    // the stool or bench, the apron hung on its peg, the tools
    ...(age === 1 ? [cyl("log", 0.065, 0.11, -0.24, 0.25, 0, 8), cyl("logCut", 0.06, 0.012, -0.24, 0.25, 0.11, 8)] : logBench(-0.18, 0.25, HAMLET)),
    post(0.3, 0.14, 0.36, 0.018, "pole"), box(cloth, 0.11, 0.025, 0.19, 0.3, 0.17, 0.14),
    rod([0.12, 0.3, 0.02], [0.32, 0.34, 0.04], 0.015, 0.015, "polePale", 5), box("stoneTop", 0.05, 0.11, 0.06, 0.32, 0.34, 0.01),
    rod([0.06, 0.37, 0.02], [0.24, 0.24, 0.03], 0.012, 0.012, "pole", 4),
  ];
}

/** The yard between the workshops: a tree and its bushes, or work things, or bare but for tufts (one look in three). */
function green(age: 1 | 2, v: number, rng: Rng, ctx: KitContext): Primitive[] {
  const plant = (model: string, x: number, y: number, k: number): Primitive[] => {
    const conf = ctx.envModels[model];
    if (!conf) return [];
    return moved(grown(modelPrims(conf, ctx.seed + Math.round(x * 100)).map((p) => ({ ...p, role: `env.${model}.${p.role}` })), k), x, y);
  };
  if (v === 0) return [...plant("broadleaf", -0.1, -0.08, 0.6), ...plant("bush", 0.24, 0.2, 0.7), ...plant("fougere", -0.24, 0.24, 0.8)];
  if (v === 2) return [...plant("fougere", 0.18, -0.14, 0.55)];
  return [
    ...plant("bush", -0.2, -0.18, 0.75),
    ...(age === 1 ? [...dryingRack(0.1, 0.02, ["hide", "hideB"], HAMLET), ...logs(-0.16, 0.24, 0.24, 2)] : [...woodStack(0.14, -0.08, HAMLET), ...logBench(-0.1, 0.24, HAMLET), sack("fibre", 0.27, 0.2, 0, 0.15, rng)]),
  ];
}

function make(age: 1 | 2, params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  let s = ctx.seed | 0;
  const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
  const kind = String(params.kind);
  const ground = floor(shape, "earth");
  // not shaded: the shading would lose the colours of the plants
  if (kind === "yard") return green(age, lookOf(ctx.seed), rng, ctx);
  // the start and the workers' homes fill their tile, whatever is beside it
  if (kind === "worker") return [box("earth", 0.96, 0.96, 0.018, 0, 0, 0), ...shadeHollows(worker(age, lookOf(ctx.seed)), 0.45)];
  if (kind === "base") return [box("earth", 1, 1, 0.018, 0, 0, 0), ...shadeHollows(start(shape, age, rng), 0.45)];
  const looks = KINDS[kind] ?? KINDS.slab;
  // a tile alone shows the big object of its trade
  const alone = shape.sides.every((k) => k === "out");
  const v = alone ? 0 : lookOf(ctx.seed);
  return [...ground, ...walls(shape, age, v === 1, rng), ...shadeHollows(looks[v](rng, ctx), 0.45)];
}

/** `first` wins where both name a colour. */
const craft = (age: 1 | 2, first: BuildingArchetype, then: BuildingArchetype): BuildingArchetype => ({
  id: `craft${age}`,
  label: `Growing workshops of age ${age}: a tile of a craft building (kind)`,
  defaults: { kind: "base", shade: { faceJitter: 0.035, heightAO: 0.18 } },
  palette: { ...then.palette, ...first.palette },
  materials: { ...then.materials, ...first.materials },
  generate: (params, shape, ctx) => make(age, params, shape, ctx),
});

export const craft1 = craft(1, age1, hameau);
export const craft2 = craft(2, hameau, age1);

/** The kinds drawn, "base" apart. */
export const CRAFT_KINDS = Object.keys(KINDS);

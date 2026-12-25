/**
 * The "store1" and "store2" kits: the parts of the growing storage buildings of age 1 (grow_store1, "Le dépôt": hides,
 * thatch, raw poles, rope, as the harvest camp) and of age 2 (grow_store2, "Les greniers": timber and shingle, as the
 * farm). The parameter `kind` names the part: reserve or granary (a joined block, `sign` its landmark), relay (the
 * carriers' place, `sign` its marker), base, worker, yard, path, and the one-tile decors bench, well, lamp, fence.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { basket } from "./age1More.ts";
import { log, rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { path, roof, wellCanopy } from "./craftHouse.ts";
import { farm2 } from "./farm.ts";
import { barrel, box, cyl, moved, sack, turned, type Rng } from "./hameauOutils.ts";
import { harvest } from "./harvest.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

/** The camera's sides first: where a door or a way in is put. */
const front = (shape: TileShape): number => [0, 3, 1, 2].find((s) => isOuter(shape.sides[s])) ?? -1;

const ground = (role: string, speck: string, rng: Rng, n = 14): Primitive[] => [
  box(role, 1, 1, 0.016, 0, 0, 0),
  ...Array.from({ length: n }, () => rock(speck, rng() * 0.88 - 0.44, rng() * 0.88 - 0.44, 0.016, 0.025, 0.018, 0.009, rng, 0.2, 0)),
];

/** A pole with a small flag. */
const flag = (x: number, y: number, h: number, role: string): Primitive[] => [
  rod([x, y, 0], [x, y, h], 0.028, 0.018, "pole", 6), box(role, 0.24, 0.02, 0.15, x + 0.13, y, h - 0.17), box("rope", 0.05, 0.05, 0.03, x, y, h),
];

const coil = (x: number, y: number, z: number, r = 0.1): Primitive[] => [cyl("rope", r, 0.045, x, y, z, 12), cyl("ropeDark", r * 0.55, 0.012, x, y, z + 0.045, 10)];

/** A carrier's back basket: wicker flaring up, hooped, its load over the rim. */
const hotte = (x: number, y: number, z: number, load: string, rng: Rng): Primitive[] => [
  cyl("wicker", 0.07, 0.24, x, y, z, 9, 0.12), cyl("wickerDark", 0.125, 0.025, x, y, z + 0.23, 9), cyl("wickerDark", 0.095, 0.018, x, y, z + 0.1, 9),
  rock(load, x, y, z + 0.27, 0.09, 0.09, 0.07, rng, 0.2, 0), ...[-0.07, 0.07].map((d) => box("rope", 0.02, 0.02, 0.26, x + d, y + 0.11, z)),
];

/** A jar of fired clay, its mouth tied with hide. */
const jar = (x: number, y: number, z: number, s = 1): Primitive[] => [
  cyl("clay", 0.06 * s, 0.08 * s, x, y, z, 9, 0.095 * s), cyl("clay", 0.095 * s, 0.09 * s, x, y, z + 0.08 * s, 9, 0.05 * s), cyl("hideC", 0.058 * s, 0.025 * s, x, y, z + 0.17 * s, 9),
];

// ---------- age 1 ----------

/** A roof of thatch or hide on four poles, open on every side, the floor raised off the ground. */
function shelter(role: string, w: number, h: number): Primitive[] {
  const out: Primitive[] = [], a = w / 2;
  for (const [x, y] of [[-a, -0.24], [a, -0.24], [-a, 0.24], [a, 0.24]]) out.push(rod([x, y, 0], [x, y, h], 0.032, 0.026, "pole", 6));
  for (const y of [-0.24, 0.24]) out.push(rod([-a - 0.04, y, h], [a + 0.04, y, h], 0.022, 0.022, "polePale", 5));
  const n = Math.round(w / 0.16);
  for (let i = 0; i < n; i++) {
    const x = -a + (w / n) * (i + 0.5);
    for (const s of [-1, 1]) out.push({ shape: "box", role: i % 2 ? `${role}B` : role, size: [w / n * 1.06, 0.36, 0.04], pos: [x, s * 0.155, h + 0.085], rot: [-s * 0.5, 0, 0] });
  }
  out.push(rod([-a - 0.05, 0, h + 0.17], [a + 0.05, 0, h + 0.17], 0.028, 0.028, "polePale", 5));
  return out;
}

/** A low platform of split poles: the goods stay dry. */
const platform = (x: number, y: number, w: number, d: number): Primitive[] => [
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => rock("stone", x + s * (w / 2 - 0.06), y + t * (d / 2 - 0.05), 0.04, 0.055, 0.055, 0.05, () => 0.5, 0.05, 0))),
  box("polePale", w, d, 0.04, x, y, 0.08), box("pole", w, 0.04, 0.045, x, y - d / 2, 0.075), box("pole", w, 0.04, 0.045, x, y + d / 2, 0.075),
];

const logs = (x: number, y: number, z: number, len: number): Primitive[] =>
  [[-0.1, 0], [0, 0], [0.1, 0], [-0.05, 0.09], [0.05, 0.09]].flatMap(([d, h]) => log([x - len / 2, y + d, z + 0.055 + h], [x + len / 2, y + d, z + 0.055 + h], 0.055, "bark", "cut"));

const stones = (x: number, y: number, z: number, rng: Rng): Primitive[] =>
  [[-0.11, -0.05, 0], [0.08, -0.07, 0], [-0.03, 0.09, 0], [0.13, 0.08, 0], [0, 0, 0.11]].map(([a, b, h], i) => rock(["stone", "stoneHi", "stoneDark"][i % 3], x + a, y + b, z + 0.06 + h, 0.09, 0.085, 0.07, rng));

/** Rolled hides laid on a rack of two bars. */
const hideRack = (x: number, y: number): Primitive[] => [
  ...[-0.27, 0.27].flatMap((d) => [rod([x + d, y, 0], [x + d, y, 0.52], 0.028, 0.022, "pole", 6)]),
  ...[0.22, 0.46].flatMap((z, i) => [rod([x - 0.31, y, z], [x + 0.31, y, z], 0.018, 0.018, "polePale", 5), rod([x - 0.25, y, z + 0.06], [x + 0.25, y, z + 0.06], 0.065, 0.065, i ? "hide" : "hideC", 7)]),
];

const RESERVE_LOOKS: ((rng: Rng) => Primitive[])[] = [
  () => [...shelter("thatch", 0.72, 0.62), ...platform(0, 0, 0.64, 0.42), ...logs(0, 0, 0.12, 0.54)],
  (r) => [...platform(-0.18, -0.2, 0.44, 0.34), ...basket(-0.28, -0.2, 0.1, 0.15, "straw"), ...jar(-0.08, -0.2, 0.12, 1.1), ...hideRack(0.05, 0.22), ...stones(0.24, -0.22, 0, r)],
  (r) => [...platform(0, 0.16, 0.7, 0.34), ...jar(-0.22, 0.14, 0.12, 1.2), ...jar(-0.02, 0.2, 0.12), ...jar(0.04, 0.08, 0.12, 0.8), ...basket(0.22, 0.16, 0.11, 0.14, "straw"), ...logs(-0.14, -0.24, 0, 0.42), ...basket(0.27, -0.22, 0.12, 0.17, "straw")],
];

/** The depot's landmark: a store hut high on stilts, its ladder. */
function stiltHut(): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) out.push(rod([x * 1.15, y * 1.15, 0], [x, y, 0.72], 0.045, 0.04, "pole", 7), cyl("stone", 0.075, 0.035, x, y, 0.6, 8));
  out.push(box("polePale", 0.72, 0.72, 0.06, 0, 0, 0.72), box("hide", 0.52, 0.52, 0.42, 0, 0, 0.78), box("dark", 0.18, 0.02, 0.28, 0, -0.265, 0.79));
  for (const [x, y] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]]) out.push(rod([x, y, 0.72], [x, y, 1.26], 0.028, 0.028, "polePale", 5));
  out.push(
    { shape: "lathe", sides: 8, role: "thatch", pos: [0, 0, 1.16], profile: [[0.52, 0], [0.4, 0.14], [0.06, 0.52], [0, 0.54]] } as Primitive,
    cyl("thatchB", 0.535, 0.05, 0, 0, 1.14, 8, 0.5), rod([0, 0, 1.66], [0, 0, 1.86], 0.02, 0.012, "pole", 4),
  );
  for (const x of [-0.11, 0.11]) out.push(rod([x, -0.48, 0], [x, -0.31, 0.76], 0.018, 0.018, "polePale", 5));
  for (let i = 1; i < 5; i++) out.push(box("polePale", 0.24, 0.025, 0.025, 0, -0.48 + 0.034 * i, 0.152 * i));
  return out;
}

const hotteRack = (x: number, y: number, rng: Rng): Primitive[] => [
  ...[-0.33, 0.33].map((d) => rod([x + d, y, 0], [x + d, y, 0.62], 0.03, 0.024, "pole", 6)), rod([x - 0.37, y, 0.58], [x + 0.37, y, 0.58], 0.022, 0.022, "polePale", 5),
  ...[["fibre", -0.2], ["stone", 0.04], ["hide", 0.25]].flatMap(([load, d]) => hotte(x + Number(d), y - 0.08, 0.2, String(load), rng)),
];

/** A carrying yoke on the ground with its two baskets. */
const yoke = (x: number, y: number, rng: Rng): Primitive[] => [
  rod([x - 0.24, y, 0.2], [x + 0.24, y, 0.2], 0.022, 0.022, "polePale", 5),
  ...[-0.22, 0.22].flatMap((d) => [...basket(x + d, y, 0.085, 0.12, "straw"), rod([x + d, y, 0.12], [x + d, y, 0.2], 0.008, 0.008, "rope", 4), rock("root", x + d, y, 0.13, 0.05, 0.05, 0.035, rng, 0.2, 0)]),
];

const logBench = (x: number, y: number, w: number): Primitive[] => [
  ...[-w / 2 + 0.08, w / 2 - 0.08].map((d) => cyl("bark", 0.065, 0.15, x + d, y, 0, 8)), ...log([x - w / 2, y, 0.19], [x + w / 2, y, 0.19], 0.06, "bark", "cut"), box("cut", w, 0.09, 0.02, x, y, 0.235),
];

const RELAY_LOOKS: ((rng: Rng) => Primitive[])[] = [
  (r) => [...hotteRack(0, 0.06, r), ...coil(-0.2, -0.28, 0.016), ...coil(-0.02, -0.3, 0.016, 0.08)],
  (r) => [...yoke(0.02, -0.2, r), ...yoke(-0.04, 0.16, r), ...coil(0.3, 0.3, 0.016)],
  (r) => [...shelter("hide", 0.66, 0.6), ...logBench(0, 0.12, 0.54), ...hotte(-0.22, -0.3, 0.016, "fibre", r), ...hotte(0.08, -0.32, 0.016, "stone", r)],
];

function store1(kind: string, sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const trodden = () => ground("trodden", "stoneDark", rng);
  switch (kind) {
    case "yard":
      return v === 0 ? trodden() : v === 1
        ? [...trodden(), ...Array.from({ length: 4 }, () => rock("leafB", rng() * 0.3 + 0.1, rng() * 0.3 + 0.1, 0.04, 0.06, 0.05, 0.05, rng, 0.35, 0))]
        : [...trodden(), rock("stone", -0.22, 0.18, 0.04, 0.09, 0.075, 0.06, rng), cyl("bark", 0.085, 0.09, 0.2, -0.2, 0, 9, 0.07), cyl("cut", 0.066, 0.012, 0.2, -0.2, 0.09, 9)];
    case "path":
      return [box("trodden", 1, 1, 0.016, 0, 0, 0), ...Array.from({ length: 9 }, (_, i) => rock(i % 2 ? "stone" : "stoneDark", -0.3 + (i % 3) * 0.3 + (rng() - 0.5) * 0.1, -0.3 + Math.floor(i / 3) * 0.3 + (rng() - 0.5) * 0.1, 0.008, 0.1, 0.085, 0.018, rng, 0.2, 0))];
    case "worker":
      // the camp's sleeper, on the depot's earth to the tile's edges
      return [...trodden(), ...harvest.generate({ ...params, kind: "worker" }, shape, ctx).slice(1)];
    case "base":
      // the keeper's shelter: a thatched roof, his seat, the tally stick and what has come in
      return [...trodden(), ...moved(shelter("thatch", 0.66, 0.7), 0.02, 0.1), ...logBench(0, 0.24, 0.46), ...jar(-0.2, -0.04, 0.016), ...basket(0.22, -0.02, 0.1, 0.14, "straw"),
        ...flag(-0.38, -0.36, 1.25, "hideC"), rod([0.3, -0.3, 0], [0.3, -0.3, 0.5], 0.022, 0.018, "polePale", 5), ...[0.3, 0.36, 0.42].map((z) => box("dark", 0.05, 0.05, 0.012, 0.3, -0.3, z))];
    case "reserve":
      return [...trodden(), ...(sign ? [...stiltHut(), ...basket(0.34, -0.32, 0.1, 0.14, "straw"), ...jar(-0.36, -0.32, 0.016)] : RESERVE_LOOKS[v](rng))];
    case "relay":
      return [...trodden(), ...(sign ? [...hotteRack(0.04, 0.14, rng), ...flag(-0.34, -0.3, 1.6, "paintRed"), ...coil(0.02, -0.26, 0.016), ...coil(0.02, -0.26, 0.06, 0.08), ...hotte(0.3, -0.24, 0.016, "fibre", rng)] : RELAY_LOOKS[v](rng))];
    case "bench":
      return [...trodden(), ...logBench(0, v === 2 ? -0.1 : 0.04, 0.6), ...(v === 1 ? basket(0.3, -0.22, 0.09, 0.12, "straw") : v === 2 ? logBench(0.02, 0.28, 0.42) : jar(-0.3, -0.2, 0.016))];
    case "well":
      return [...trodden(), cyl("stone", 0.27, 0.2, 0, 0, 0, 11), cyl("stoneHi", 0.29, 0.05, 0, 0, 0.2, 11), cyl("dark", 0.19, 0.012, 0, 0, 0.25, 11), cyl("water", 0.17, 0.006, 0, 0, 0.262, 11),
        ...[-0.34, 0.34].map((x) => rod([x, 0, 0], [x, 0, 0.72], 0.032, 0.026, "pole", 6)), rod([-0.4, 0, 0.7], [0.4, 0, 0.7], 0.024, 0.024, "polePale", 6),
        rod([0.05, 0, 0.7], [0.05, 0, 0.44], 0.01, 0.01, "rope", 4), cyl("hide", 0.055, 0.11, 0.05, 0, 0.33, 8, 0.075), ...(v === 1 ? jar(0.34, -0.3, 0.016) : v === 2 ? coil(-0.32, -0.3, 0.016) : [])];
    case "fence":
      return fence(shape, 0.3, "ground1", rng);
  }
  return trodden();
}

/** Low stakes and a rope along the outer sides (alone: the north one). */
function fence(shape: TileShape, h: number, style: "ground1" | "ground2", rng: Rng): Primitive[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const sides = outer.length === 4 || !outer.length ? [0] : outer;
  const post = style === "ground1" ? "pole" : "fencePost";
  const along = [
    ...[-0.44, -0.15, 0.15, 0.44].map((x) => box(post, 0.05, 0.05, h, x, -0.44, 0)),
    ...(style === "ground1"
      ? [rod([-0.46, -0.44, h - 0.05], [0.46, -0.44, h - 0.05], 0.012, 0.012, "rope", 4)]
      : [h * 0.45, h * 0.88].map((z) => rod([-0.46, -0.44, z], [0.46, -0.44, z], 0.02, 0.02, "fenceRail", 4))),
  ];
  return [...(style === "ground1" ? ground("trodden", "stoneDark", rng, 8) : path(0)), ...sides.flatMap((s) => along.map((p) => turnPrim(p, s)))];
}

// ---------- age 2 ----------

const FLOOR = 0.36, TOP = 0.92;

/** A staddle stone: its foot and its wide cap. */
const staddle = (x: number, y: number): Primitive[] => [cyl("stoneMid", 0.075, FLOOR - 0.1, x, y, 0, 8, 0.05), cyl("stonePale", 0.11, 0.045, x, y, FLOOR - 0.11, 9, 0.09)];

const crate = (x: number, y: number, z: number, s: number): Primitive[] => [box("wSawn", s, s, s * 0.85, x, y, z), box("wTimber", s * 1.04, s * 1.04, 0.022, x, y, z + s * 0.85), box("wTimber", s * 1.03, 0.025, s * 0.85, x, y - s / 2, z)];

/** What waits under the floor, along N. */
const UNDER: ((rng: Rng) => Primitive[])[] = [
  (r) => [sack("linen", -0.2, -0.57, 0, 0.17, r), sack("fibre", 0.01, -0.6, 0, 0.15, r), sack("linen", -0.1, -0.58, 0.17, 0.13, r)],
  () => [...barrel(-0.14, -0.57, 0.28, 0.11), ...barrel(0.14, -0.58, 0.28, 0.11)],
  () => [...crate(-0.1, -0.58, 0, 0.2), ...crate(0.14, -0.57, 0, 0.16), ...crate(-0.08, -0.58, 0.19, 0.14)],
];

/** The slatted wall of the raised store, along N; `door`: its loading door and ramp. */
function slats(door: boolean): Primitive[] {
  const out: Primitive[] = [
    box("wTimber", 1.02, 0.12, 0.08, 0, -0.43, FLOOR - 0.08), box("wPit", 0.98, 0.04, TOP - FLOOR, 0, -0.4, FLOOR),
    box("wTimber", 1.02, 0.1, 0.06, 0, -0.43, TOP - 0.06), ...[-0.46, 0.46].map((x) => box("wTimber", 0.08, 0.1, TOP - FLOOR, x, -0.43, FLOOR)),
  ];
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "wSawn" : "plankB", 0.105, 0.045, TOP - FLOOR - 0.04, -0.34 + i * 0.136, -0.43, FLOOR));
  if (door) {
    out.push(box("wPit", 0.34, 0.03, 0.44, 0, -0.455, FLOOR), box("wTimber", 0.4, 0.05, 0.05, 0, -0.46, FLOOR + 0.44), sack("linen", 0.07, -0.44, FLOOR, 0.13, () => 0.5));
    for (const x of [-0.13, 0.13]) out.push(rod([x, -0.82, 0], [x, -0.47, FLOOR], 0.022, 0.022, "wTimber", 5));
    for (let i = 1; i < 5; i++) out.push(box("wSawn", 0.3, 0.05, 0.022, 0, -0.82 + 0.07 * i, (FLOOR / 5) * i));
  }
  return out;
}

function granary(sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const out: Primitive[] = [box("trodden", 1, 1, 0.016, 0, 0, 0), ...staddle(0, 0), box("plankB", 1, 1, 0.05, 0, 0, FLOOR - 0.05)];
  const way = v === 1 || sign ? front(shape) : -1;
  for (const s of [0, 1, 2, 3]) {
    const k = shape.sides[s];
    if (!isOuter(k)) continue;
    const door = k === "door" || (s === way && !sign);
    out.push(...[...staddle(-0.4, -0.4), ...staddle(0.06, -0.4), ...slats(door), ...(door ? [] : UNDER[(v + s) % 3](rng))].map((p) => turnPrim(p, s)));
  }
  out.push(...roof(params, shape, TOP, ctx.seed, 0.02, "roof_granary"));
  if (sign) {
    // the loft: its gabled head over the roof, the beam that reaches out, the pulley and the sack on its way up
    const s = Math.max(0, front(shape));
    const head: Primitive[] = [
      box("wSawn", 0.42, 0.46, 0.55, 0, -0.1, 1.08), box("wPit", 0.2, 0.02, 0.3, 0, -0.34, 1.24), ...[-0.2, 0.2].map((x) => box("wTimber", 0.05, 0.05, 0.55, x, -0.33, 1.08)),
      ...[-1, 1].map((d): Primitive => ({ shape: "box", role: "roof_granary", size: [0.34, 0.62, 0.05], pos: [d * 0.13, -0.12, 1.73], rot: [0, d * 0.62, 0] })),
      box("wTimber", 0.08, 0.5, 0.08, 0, -0.55, 1.6), rod([0, -0.33, 1.35], [0, -0.66, 1.6], 0.028, 0.028, "wTimber", 4),
      rod([-0.03, -0.77, 1.54], [0.03, -0.77, 1.54], 0.075, 0.075, "woodDark", 12), rod([0, -0.77, 1.54], [0, -0.77, 0.86], 0.012, 0.012, "rope", 4),
      sack("linen", 0, -0.77, 0.66, 0.2, rng), box("rope", 0.1, 0.1, 0.03, 0, -0.77, 0.85),
    ];
    out.push(...head.map((p) => turnPrim(p, s)));
  }
  return out;
}

const wheelDisc = (x: number, y: number, r: number): Primitive[] => [rod([x, y - 0.025, r], [x, y + 0.025, r], r, r, "woodDark", 14), rod([x, y - 0.035, r], [x, y + 0.035, r], r * 0.25, r * 0.25, "wOchre", 8)];

const handcart = (x: number, y: number, rng: Rng): Primitive[] => [
  box("plank", 0.46, 0.3, 0.05, x, y, 0.2), ...[-0.15, 0.15].map((d) => box("wTimber", 0.46, 0.03, 0.1, x, y + d, 0.24)),
  ...wheelDisc(x, y - 0.19, 0.16), ...wheelDisc(x, y + 0.19, 0.16),
  ...[-0.11, 0.11].map((d) => rod([x + 0.22, y + d, 0.23], [x + 0.44, y + d, 0.05], 0.018, 0.018, "wTimber", 5)),
  sack("linen", x - 0.1, y, 0.25, 0.17, rng), sack("fibre", x + 0.1, y, 0.25, 0.14, rng),
];

const barrow = (x: number, y: number, rng: Rng): Primitive[] => [
  box("wSawn", 0.26, 0.22, 0.13, x, y, 0.14), box("wPit", 0.21, 0.17, 0.01, x, y, 0.27), ...wheelDisc(x - 0.2, y, 0.1),
  ...[-0.11, 0.11].flatMap((d) => [rod([x - 0.2, y + d * 0.4, 0.1], [x + 0.34, y + d, 0.25], 0.018, 0.018, "wTimber", 5), box("woodDark", 0.035, 0.035, 0.14, x + 0.1, y + d, 0)]),
  rock("stonePale", x, y, 0.3, 0.09, 0.08, 0.05, rng),
];

/** The carriers' covered stop: a shingled pent roof on four posts over a bench. */
const stop = (): Primitive[] => [
  ...[-0.33, 0.33].flatMap((x) => [box("wTimber", 0.06, 0.06, 0.74, x, 0.02, 0), box("wTimber", 0.06, 0.06, 0.9, x, 0.36, 0)]),
  ...[0, 1, 2, 3, 4].map((i): Primitive => ({ shape: "box", role: i % 2 ? "roof_granaryB" : "roof_granary", size: [0.17, 0.54, 0.045], pos: [-0.33 + i * 0.165, 0.18, 0.86], rot: [0.44, 0, 0] })),
  box("wSawn", 0.6, 0.18, 0.05, 0, 0.26, 0.24), ...[-0.24, 0.24].map((x) => box("wTimber", 0.05, 0.14, 0.24, x, 0.26, 0)),
];

const RELAY2: ((rng: Rng) => Primitive[])[] = [
  (r) => [...handcart(-0.05, -0.05, r), sack("linen", -0.28, 0.3, 0, 0.16, r), sack("linen", -0.08, 0.32, 0, 0.14, r)],
  (r) => [...barrow(-0.08, -0.22, r), ...barrow(0.06, 0.2, r), ...barrel(0.34, -0.06, 0.26, 0.1)],
  (r) => [...stop(), sack("fibre", -0.2, -0.28, 0, 0.17, r), sack("linen", 0.02, -0.3, 0, 0.15, r), ...crate(0.26, -0.28, 0, 0.17)],
];

const bench2 = (x: number, y: number): Primitive[] => [
  box("wSawn", 0.62, 0.18, 0.05, x, y, 0.21), box("wSawn", 0.62, 0.04, 0.12, x, y + 0.11, 0.36),
  ...[-0.26, 0.26].flatMap((d) => [box("wTimber", 0.05, 0.16, 0.21, x + d, y, 0), box("wTimber", 0.04, 0.04, 0.3, x + d, y + 0.11, 0.2)]),
];

function store2(kind: string, sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const paved = () => ground("trodden", "stoneMid", rng);
  // the laid earth of the paths, to the tile's edges
  const earth = () => path(v ? 1 : 0);
  switch (kind) {
    case "yard":
    case "path":
      return farm2.generate({ ...params, kind }, shape, ctx);
    case "worker":
      // a porter's place: his stool, his back frame and what he sorts
      return [...earth(), cyl("wTimber", 0.07, 0.14, 0.2, 0.18, 0, 8), cyl("wSawn", 0.085, 0.025, 0.2, 0.18, 0.14, 8), ...crate(-0.2, -0.14, 0, 0.2),
        ...(v === 0 ? [sack("linen", 0.14, -0.16, 0, 0.17, rng), sack("fibre", -0.14, 0.2, 0, 0.14, rng)] : v === 1 ? barrel(0.15, -0.15, 0.27, 0.1) : [...crate(0.14, -0.16, 0, 0.17), ...crate(-0.2, -0.14, 0.19, 0.13)])];
    case "granary":
      return granary(sign, shape, ctx, v, rng, params);
    case "relay":
      return [...paved(), ...(sign ? [...stop(), ...handcart(-0.06, -0.24, rng), box("wTimber", 0.07, 0.07, 1.4, -0.4, -0.4, 0), box("wSawn", 0.34, 0.05, 0.14, -0.27, -0.4, 1.18), box("wSawn", 0.05, 0.3, 0.12, -0.4, -0.27, 1.02), box("clothRed", 0.1, 0.1, 0.1, -0.4, -0.4, 1.4)] : RELAY2[v](rng))];
    case "base":
      // the storekeeper's booth: a small shingled stall, his counter, the scales
      return [...paved(), ...moved(stop(), 0, -0.06), box("wSawn", 0.6, 0.16, 0.34, 0, -0.14, 0), box("plankB", 0.66, 0.2, 0.04, 0, -0.14, 0.34),
        box("wIron", 0.03, 0.03, 0.2, -0.1, -0.14, 0.38), box("wIron", 0.26, 0.025, 0.025, -0.1, -0.14, 0.56), ...[-0.22, 0.02].map((x) => cyl("wIronHi", 0.05, 0.015, x, -0.14, 0.47, 8)),
        ...barrel(0.36, -0.34, 0.3, 0.11), sack("linen", -0.34, -0.34, 0, 0.18, rng)];
    case "bench":
      return [...earth(), ...bench2(0, v === 2 ? -0.12 : 0.02), ...(v === 1 ? barrel(0.36, -0.2, 0.28, 0.1) : v === 2 ? turned(bench2(0, -0.26), Math.PI) : [sack("linen", -0.34, -0.22, 0, 0.16, rng)])];
    case "well":
      return [...earth(), ...wellCanopy(), ...(v === 1 ? barrel(0.36, -0.36, 0.24, 0.09) : v === 2 ? crate(-0.36, -0.36, 0, 0.16) : [])];
    case "lamp": {
      const x = v === 1 ? -0.22 : v === 2 ? 0.2 : 0;
      return [...earth(), cyl("stoneMid", 0.11, 0.09, x, 0, 0, 8, 0.09), box("wTimber", 0.07, 0.07, 0.95, x, 0, 0.09), box("wTimber", 0.26, 0.05, 0.05, x + 0.11, 0, 0.96), rod([x, 0, 0.78], [x + 0.14, 0, 0.98], 0.018, 0.018, "wTimber", 4),
        box("wIron", 0.015, 0.015, 0.06, x + 0.21, 0, 0.9), box("flame", 0.1, 0.1, 0.13, x + 0.21, 0, 0.76), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("wIron", 0.018, 0.018, 0.14, x + 0.21 + a * 0.055, b * 0.055, 0.755))), box("wIron", 0.15, 0.15, 0.03, x + 0.21, 0, 0.89), box("wIron", 0.12, 0.12, 0.02, x + 0.21, 0, 0.74)];
    }
    case "fence":
      return fence(shape, 0.3, "ground2", rng);
  }
  return paved();
}

function maker(age: 1 | 2): BuildingArchetype["generate"] {
  return (params: ParamTree, shape: TileShape, ctx: KitContext) => {
    let s = ctx.seed | 0;
    const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
    return (age === 1 ? store1 : store2)(String(params.kind ?? "base"), params.sign === true, shape, ctx, lookOf(ctx.seed), rng, params);
  };
}

export const storeAge1: BuildingArchetype = {
  id: "store1",
  label: "Growing depot of age 1: a tile of the storage (kind)",
  defaults: { ...harvest.defaults, kind: "base", sign: false },
  palette: { ...harvest.palette, clay: "#a5663f", ropeDark: "#8f7444", paintRed: "#d0483a", water: "#5f8ea0" },
  materials: { ...harvest.materials },
  generate: maker(1),
};

export const storeAge2: BuildingArchetype = {
  id: "store2",
  label: "Growing granaries of age 2: a tile of the storage (kind)",
  defaults: { ...farm2.defaults, kind: "base", sign: false },
  palette: { ...farm2.palette, roof_granary: "#6d6890", roof_granaryB: "#615c82" },
  materials: { ...farm2.materials },
  generate: maker(2),
};

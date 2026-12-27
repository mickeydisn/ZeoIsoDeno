/**
 * The "store1" and "store2" kits: the parts of the growing storage buildings of age 1 (grow_store1, "Le dépôt": hides,
 * thatch, raw poles, rope, as the harvest camp) and of age 2 (grow_store2, "Les greniers": timber and shingle, as the
 * farm). The parameter `kind` names the part: reserve, granary or (age 2) loft, the tall
 * granary (joined blocks, `sign` their landmark), relay (the
 * carriers' place, `sign` its marker), base, worker, yard, path, and the one-tile decors bench, well, lamp. Their fences are kits of the "fence" archetype.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { basket } from "./age1More.ts";
import { log, rock, rod } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { path, roof, wellCanopy } from "./craftHouse.ts";
import { sub } from "../../../asset/voxelEnv/params.ts";
import { farm2 } from "./farm.ts";
import { barrel, box, cyl, gable, ladder, moved, post, sack, trunk, turned, type Rng } from "./hameauOutils.ts";
import { harvest, sleeper } from "./harvest.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { plot } from "./storeWays.ts";

/** The camera's sides first: where a door or a way in is put. */
const front = (shape: TileShape): number => [0, 3, 1, 2].find((s) => isOuter(shape.sides[s])) ?? -1;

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

/** What a tile of the reserve of age 1 holds, its ground apart. */
const reserve = (sign: boolean, v: number, rng: Rng): Primitive[] =>
  sign ? [...stiltHut(), ...basket(0.34, -0.32, 0.1, 0.14, "straw"), ...jar(-0.36, -0.32, 0.016)] : RESERVE_LOOKS[v](rng);

function store1(kind: string, sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const trodden = () => plot(shape, "trodden", "stoneDark", rng);
  switch (kind) {
    case "yard":
      return v === 0 ? trodden() : v === 1
        ? [...trodden(), ...Array.from({ length: 4 }, () => rock("leafB", rng() * 0.3 + 0.1, rng() * 0.3 + 0.1, 0.04, 0.06, 0.05, 0.05, rng, 0.35, 0))]
        : [...trodden(), rock("stone", -0.22, 0.18, 0.04, 0.09, 0.075, 0.06, rng), cyl("bark", 0.085, 0.09, 0.2, -0.2, 0, 9, 0.07), cyl("cut", 0.066, 0.012, 0.2, -0.2, 0.09, 9)];
    case "path":
      // the way, worn pale: it reads against the trodden earth of the yard and under the open stacks
      return [box("worn", 1, 1, 0.016, 0, 0, 0), ...Array.from({ length: 9 }, (_, i) => rock(i % 2 ? "stone" : "stoneDark", -0.3 + (i % 3) * 0.3 + (rng() - 0.5) * 0.1, -0.3 + Math.floor(i / 3) * 0.3 + (rng() - 0.5) * 0.1, 0.008, 0.1, 0.085, 0.018, rng, 0.2, 0))];
    case "worker":
      // the camp's sleeper, on the depot's earth
      return [...trodden(), ...sleeper(subRng(ctx.seed, "harvest")).slice(1)];
    case "base":
      // the keeper's shelter: a thatched roof, his seat, the tally stick and what has come in
      return [...trodden(), ...moved(shelter("thatch", 0.66, 0.7), 0.02, 0.1), ...logBench(0, 0.24, 0.46), ...jar(-0.2, -0.04, 0.016), ...basket(0.22, -0.02, 0.1, 0.14, "straw"),
        ...flag(-0.38, -0.36, 1.25, "hideC"), rod([0.3, -0.3, 0], [0.3, -0.3, 0.5], 0.022, 0.018, "polePale", 5), ...[0.3, 0.36, 0.42].map((z) => box("dark", 0.05, 0.05, 0.012, 0.3, -0.3, z))];
    case "reserve":
      // side by side with the ways: hardly any grass between
      return [...plot(shape, "trodden", "stoneDark", rng, 14, 0.08, 0.2), ...reserve(sign, v, rng)];
    case "relay":
      return [...trodden(), ...(sign ? [...hotteRack(0.04, 0.14, rng), ...flag(-0.34, -0.3, 1.6, "paintRed"), ...coil(0.02, -0.26, 0.016), ...coil(0.02, -0.26, 0.06, 0.08), ...hotte(0.3, -0.24, 0.016, "fibre", rng)] : RELAY_LOOKS[v](rng))];
    case "bench":
      return [...trodden(), ...logBench(0, v === 2 ? -0.1 : 0.04, 0.6), ...(v === 1 ? basket(0.3, -0.22, 0.09, 0.12, "straw") : v === 2 ? logBench(0.02, 0.28, 0.42) : jar(-0.3, -0.2, 0.016))];
    case "well":
      return [...trodden(), cyl("stone", 0.27, 0.2, 0, 0, 0, 11), cyl("stoneHi", 0.29, 0.05, 0, 0, 0.2, 11), cyl("dark", 0.19, 0.012, 0, 0, 0.25, 11), cyl("water", 0.17, 0.006, 0, 0, 0.262, 11),
        ...[-0.34, 0.34].map((x) => rod([x, 0, 0], [x, 0, 0.72], 0.032, 0.026, "pole", 6)), rod([-0.4, 0, 0.7], [0.4, 0, 0.7], 0.024, 0.024, "polePale", 6),
        rod([0.05, 0, 0.7], [0.05, 0, 0.44], 0.01, 0.01, "rope", 4), cyl("hide", 0.055, 0.11, 0.05, 0, 0.33, 8, 0.075), ...(v === 1 ? jar(0.34, -0.3, 0.016) : v === 2 ? coil(-0.32, -0.3, 0.016) : [])];
  }
  return trodden();
}

// ---------- age 2 ----------

const FLOOR = 0.34, TOP = 1.14, PITCH = 0.82, CAP = 0.95;

/** A log stilt under the floor and the flat stone that stops the rats (the grenier's). */
const stilt = (x: number, y: number): Primitive[] => [post(x, y, FLOOR, 0.05, "log", 7), cyl("stoneTop", 0.1, 0.035, x, y, FLOOR - 0.11, 8)];

/** A great pillar of the hall: on its stone base, two painted rings, its carved head. */
const pillar = (x: number, y: number): Primitive[] => [
  cyl("stoneTop", 0.1, 0.07, x, y, 0, 8), post(x, y, TOP, 0.062, "logC", 8), cyl("paintRed", 0.078, 0.07, x, y, 0.5, 8), cyl("paintOchre", 0.078, 0.055, x, y, 0.72, 8),
  box("woodDark", 0.16, 0.16, 0.13, x, y, TOP - 0.13),
];

const crate = (x: number, y: number, z: number, s: number): Primitive[] => [box("plankPale", s, s, s * 0.85, x, y, z), box("woodDark", s * 1.04, s * 1.04, 0.022, x, y, z + s * 0.85), box("woodDark", s * 1.03, 0.025, s * 0.85, x, y - s / 2, z)];

/** What waits on the floor of an open bay, along N. */
const GOODS: ((rng: Rng) => Primitive[])[] = [
  (r) => [sack("fibre", -0.2, -0.36, FLOOR, 0.19, r), sack("fibreB", 0.02, -0.38, FLOOR, 0.17, r), sack("fibre", -0.1, -0.36, FLOOR + 0.19, 0.15, r), ...barrel(0.24, -0.34, 0.3, 0.11).map((p) => moved([p], 0, 0, FLOOR)[0])],
  (r) => [...crate(-0.18, -0.36, FLOOR, 0.23), ...crate(0.1, -0.36, FLOOR, 0.2), ...crate(-0.14, -0.36, FLOOR + 0.2, 0.17), sack("fibreB", 0.28, -0.36, FLOOR, 0.16, r)],
  (r) => [...[-0.2, 0.04].flatMap((x) => barrel(x, -0.35, 0.32, 0.11).map((p) => moved([p], 0, 0, FLOOR)[0])), sack("fibre", 0.25, -0.36, FLOOR, 0.17, r)],
];

/**
 * One side of the storehouse, along N: the hall's pillars and beam in front, behind them the grenier's raised floor,
 * and on it either plank walls or an open bay full of goods. `door`: the loading door, its porch and ladder.
 */
function bay(look: number, door: boolean, rng: Rng): Primitive[] {
  const out: Primitive[] = [
    ...[-0.42, 0, 0.42].flatMap((x) => stilt(x, -0.34)), box("woodDark", 1.02, 0.14, 0.08, 0, -0.4, FLOOR - 0.04),
    ...pillar(-0.43, -0.43), ...trunk([-0.52, -0.43, TOP - 0.02], [0.52, -0.43, TOP - 0.02], 0.055, "woodDark", "woodCut", 6, 1),
  ];
  if (!door && look === 2) {
    out.push(box("plankB", 0.98, 0.03, TOP - FLOOR - 0.06, 0, -0.22, FLOOR), box("plank", 0.98, 0.05, 0.14, 0, -0.45, FLOOR + 0.02), ...GOODS[Math.floor(rng() * 3)](rng));
    return out;
  }
  out.push(box("wall", 1, 0.07, TOP - FLOOR - 0.06, 0, -0.36, FLOOR), box("plankB", 1, 0.085, 0.05, 0, -0.36, FLOOR + 0.3), ...[-0.3, -0.1, 0.1, 0.3].map((x) => box("plankB", 0.018, 0.085, TOP - FLOOR - 0.08, x, -0.36, FLOOR)));
  if (door) {
    out.push(box("dark", 0.34, 0.03, 0.5, 0, -0.405, FLOOR), box("woodDark", 0.42, 0.05, 0.06, 0, -0.41, FLOOR + 0.5), box("plank", 0.5, 0.2, 0.05, 0, -0.5, FLOOR - 0.02), ...ladder([0, -0.76, 0], [0, -0.58, FLOOR + 0.02], 0.28, 4));
    // the hall's porch over the door: its own little gable, the painted sun on its front
    out.push(...moved(turned(gable("roof_granaryB", "roof_granary", "roof_granaryB", 0, 0, TOP - 0.04, 0.42, 0.78, 0.44, 3, 0.05, 0.5), Math.PI / 2), 0, -0.46), ...sun(-0.67, TOP + 0.13));
  } else {
    out.push(sack("fibre", -0.17, -0.46, 0, 0.17, rng), sack("fibreB", 0.06, -0.48, 0, 0.14, rng), ...(look === 1 ? barrel(0.26, -0.48, 0.25, 0.09) : []));
  }
  return out;
}

/** The painted sun of the hall's front, on a wall that faces N. */
const sun = (y: number, z: number): Primitive[] => ([["paintRed", 0.17, 0], ["paintOchre", 0.115, 0.014], ["paintRed", 0.05, 0.028]] as const).map(([role, r, d]) =>
  ({ shape: "frustum", r0: r, r1: r, h: 0.02, sides: 12, role, pos: [0, y - d, z], rot: [Math.PI / 2, 0, 0] }) as Primitive);

/** The top of the grenier's floor and walls (level 1), and of the hall's loft (level 2). */
const FLOOR1 = 0.5, EAVE1 = 1.22, EAVE2 = 1.94;

/** One side of level 1, along N: the grenier's log stilts and stone caps, its floor, closed brown walls, a door with its ladder. */
function crib(look: number, door: boolean, rng: Rng): Primitive[] {
  const h = EAVE1 - FLOOR1;
  const out: Primitive[] = [
    ...[-0.43, 0, 0.43].flatMap((x) => [post(x, -0.4, FLOOR1, 0.065, "log", 8), cyl("stoneTop", 0.12, 0.05, x, -0.4, FLOOR1 - 0.15, 8)]),
    box("thatchB", 1.02, 0.17, 0.09, 0, -0.41, FLOOR1 - 0.07), box("wall", 1, 0.08, h, 0, -0.39, FLOOR1),
    ...[-0.3, -0.1, 0.1, 0.3].map((x) => box("plankB", 0.02, 0.095, h, x, -0.39, FLOOR1)), box("woodDark", 1, 0.1, 0.07, 0, -0.39, EAVE1 - 0.07),
    post(-0.46, -0.43, EAVE1, 0.06, "logC", 8),
  ];
  if (door) {
    out.push(box("dark", 0.36, 0.03, 0.56, 0, -0.44, FLOOR1), box("woodDark", 0.46, 0.05, 0.06, 0, -0.45, FLOOR1 + 0.56), box("plank", 0.56, 0.22, 0.05, 0, -0.53, FLOOR1 - 0.03), ...ladder([0, -0.86, 0], [0, -0.63, FLOOR1 + 0.02], 0.3, 5));
  } else if (look === 1) out.push(...barrel(-0.2, -0.54, 0.3, 0.11), ...barrel(0.04, -0.56, 0.24, 0.09));
  else if (look === 2) out.push(sack("fibre", -0.14, -0.53, 0, 0.19, rng), sack("fibreB", 0.1, -0.55, 0, 0.15, rng));
  else out.push(...logs(0.04, -0.54, 0, 0.56));
  return out;
}

/** The hall's loft over an open bay, along N: a beam, a closed plank wall on its log corner, a shuttered hatch. */
function attic(hatch: boolean): Primitive[] {
  const z = TOP + 0.05, h = EAVE2 - z;
  return [
    ...trunk([-0.52, -0.43, TOP + 0.04], [0.52, -0.43, TOP + 0.04], 0.065, "woodDark", "woodCut", 6, 1),
    box("plank", 1, 0.08, h, 0, -0.38, z), ...[-0.375, -0.125, 0.125, 0.375].map((x) => box("plankB", 0.022, 0.095, h, x, -0.38, z)),
    box("woodDark", 1, 0.105, 0.07, 0, -0.38, EAVE2 - 0.07), post(-0.45, -0.43, EAVE2, 0.06, "logC", 8),
    cyl("paintRed", 0.078, 0.07, -0.45, -0.43, z + 0.28, 8), cyl("paintOchre", 0.078, 0.055, -0.45, -0.43, z + 0.48, 8),
    ...(hatch ? [box("woodDark", 0.32, 0.04, 0.36, 0, -0.44, z + 0.2), box("dark", 0.24, 0.045, 0.28, 0, -0.445, z + 0.24)] : []),
  ];
}

/** The hall's hoist on the loft's front: its own little gable with the painted sun, the beam, the rope and a sack going up. */
function hoist(rng: Rng): Primitive[] {
  return [
    ...moved(turned(gable("thatch", "thatchB", "thatchB", 0, 0, EAVE2 - 0.16, 0.5, 0.74, 0.46, 4, 0.05, 0.5), Math.PI / 2), 0, -0.5),
    box("dark", 0.36, 0.04, 0.46, 0, -0.45, TOP + 0.14), box("woodDark", 0.08, 0.5, 0.08, 0, -0.66, EAVE2 - 0.24), ...sun(-0.75, EAVE2 + 0.03),
    rod([0, -0.86, EAVE2 - 0.22], [0, -0.86, 0.86], 0.012, 0.012, "rope", 4), sack("fibre", 0, -0.86, 0.66, 0.22, rng),
  ];
}

/** The painted blocks of the hall's ridge (and the carved ends of the grenier's): a roof is two tiles deep, its ridge on the inner edge of an eave tile. */
const ridge = (s: number, z: number, roles: string[]): Primitive[] => [-0.22, 0.22].map((x, i) => turnPrim(box(roles[i], 0.2, 0.13, 0.12, x, 0.47, z - 0.02), s));

/** The roof of a level and the poles that hold it down, up each outer slope (stopping at a hip). */
function roofed(shape: TileShape, ctx: KitContext, params: ParamTree, z: number, pitch: number, cap: number, role: string): Primitive[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const tree = { ...params, roof: { ...(sub(params, "roof") as ParamTree), pitch, cap, eave: 0.11 } };
  const out = roof(tree, shape, z, ctx.seed, 0.02, role);
  // the roof starts above its plinth, z + 0.16
  const lift = z + 0.185;
  for (const s of outer) {
    for (const x of [-0.24, 0.24]) {
      const d = outer.includes(x < 0 ? (s + 3) % 4 : (s + 1) % 4) ? 0.33 : 0.59;
      out.push(turnPrim(rod([x, -0.61, lift], [x, -0.61 + d, lift + Math.min(cap, d * pitch)], 0.024, 0.024, "woodDark", 4), s));
    }
  }
  return out;
}

/** The sides a way in is made on: a door of the graph, or on some tiles the first side the camera sees. */
const doorSide = (shape: TileShape, way: boolean): number => way ? front(shape) : [0, 1, 2, 3].find((s) => shape.sides[s] === "door") ?? -1;

/** Level 1, the Grenier as walls and corners: one storey on stilts under thatch. */
function grenier(sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const out: Primitive[] = [...path(v ? 1 : 0), post(0, 0, FLOOR1, 0.065, "log", 8), box("plankB", 1, 1, 0.06, 0, 0, FLOOR1 - 0.06)];
  const way = doorSide(shape, sign || v === 1);
  for (const s of outer) out.push(...crib((v + s) % 3, s === way, rng).map((p) => turnPrim(p, s)));
  out.push(...roofed(shape, ctx, params, EAVE1, 0.86, 0.86, "thatch"));
  if (outer.length === 1) out.push(...ridge(outer[0], EAVE1 + 0.16 + 0.86, ["log", "log"]));
  // the landmark: the door's own gable, its painted sun
  if (sign && way >= 0) out.push(...[...moved(turned(gable("thatch", "thatchB", "thatchB", 0, 0, EAVE1 - 0.04, 0.5, 0.8, 0.5, 4, 0.05, 0.5), Math.PI / 2), 0, -0.48), ...sun(-0.74, EAVE1 + 0.16)].map((p) => turnPrim(p, way)));
  return out;
}

/** Level 2, the Grande halle as walls and corners: painted pillars and goods below, the closed loft above, the great plank roof. */
function granary(sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const out: Primitive[] = [...path(v ? 1 : 0), ...stilt(0, 0), box("plankB", 1, 1, 0.05, 0, 0, FLOOR - 0.05)];
  const hung = sign ? front(shape) : -1, way = doorSide(shape, v === 1 && !sign);
  for (const s of outer) {
    const look = sign ? 2 : (v + s + (s > 1 ? 1 : 0)) % 3;
    out.push(...[...bay(look, s === way, rng), ...attic(!sign && look === 1), ...(s === hung ? hoist(rng) : [])].map((p) => turnPrim(p, s)));
  }
  out.push(...roofed(shape, ctx, params, EAVE2, PITCH, CAP, "roof_granary"));
  if (outer.length === 1) out.push(...ridge(outer[0], EAVE2 + 0.16 + PITCH, v === 1 ? ["paintCream", "paintRed"] : ["paintRed", "paintOchre"]));
  return out;
}

/** How high each storey of the hall's loft stands: the second loft of the tall granary is one of them higher. */
const STOREY = EAVE2 - TOP, EAVE3 = EAVE2 + STOREY;

/** The tall granary: the hall with one loft more, the same pillars, plank roof and painted signs. */
function loft(sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const out: Primitive[] = [...path(v ? 1 : 0), ...stilt(0, 0), box("plankB", 1, 1, 0.05, 0, 0, FLOOR - 0.05)];
  const hung = sign ? front(shape) : -1, way = doorSide(shape, v === 1 && !sign);
  for (const s of outer) {
    const look = sign ? 2 : (v + s + (s > 1 ? 1 : 0)) % 3;
    out.push(...[...bay(look, s === way, rng), ...attic(!sign && look === 1), ...moved(attic(!sign && look !== 1), 0, 0, STOREY),
      ...(s === hung ? [...hoist(rng), ...moved(sun(-0.45, TOP + 0.4), 0, 0, STOREY)] : [])].map((p) => turnPrim(p, s)));
  }
  out.push(...roofed(shape, ctx, params, EAVE3, PITCH, CAP, "roof_loft"));
  if (outer.length === 1) out.push(...ridge(outer[0], EAVE3 + 0.16 + PITCH, v === 1 ? ["paintCream", "paintRed"] : ["paintRed", "paintOchre"]));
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

/**
 * A tile of the porters' relay laid tile by tile, its marker apart: the shelter and the flag stand on the marker only, the
 * cart on one look only, so that a block of them never reads as a row of carts.
 */
const RELAY2: ((rng: Rng) => Primitive[])[] = [
  (r) => [sack("linen", -0.2, 0.1, 0, 0.18, r), sack("fibre", 0.04, 0.18, 0, 0.16, r), sack("linen", -0.08, 0.12, 0.15, 0.13, r), ...coil(0.2, -0.22, 0.016)],
  (r) => handcart(-0.05, 0, r),
  (r) => [...hotte(0.2, 0.18, 0.016, "fibre", r), rock("stone", -0.26, -0.2, 0.03, 0.08, 0.07, 0.05, r)],
];

const bench2 = (x: number, y: number): Primitive[] => [
  box("wSawn", 0.62, 0.18, 0.05, x, y, 0.21), box("wSawn", 0.62, 0.04, 0.12, x, y + 0.11, 0.36),
  ...[-0.26, 0.26].flatMap((d) => [box("wTimber", 0.05, 0.16, 0.21, x + d, y, 0), box("wTimber", 0.04, 0.04, 0.3, x + d, y + 0.11, 0.2)]),
];

function store2(kind: string, sign: boolean, shape: TileShape, ctx: KitContext, v: number, rng: Rng, params: ParamTree): Primitive[] {
  const paved = () => plot(shape, "trodden", "stoneMid", rng);
  const earth = paved;
  switch (kind) {
    case "yard":
      // on some tiles the farm's things
      return [...paved(), ...(v === 0 ? [] : farm2.generate({ ...params, kind }, shape, ctx))];
    case "path":
      return farm2.generate({ ...params, kind }, shape, ctx);
    case "worker":
      // a porter's place: his stool, his back frame and what he sorts
      return [...earth(), cyl("wTimber", 0.07, 0.14, 0.2, 0.18, 0, 8), cyl("wSawn", 0.085, 0.025, 0.2, 0.18, 0.14, 8), ...crate(-0.2, -0.14, 0, 0.2),
        ...(v === 0 ? [sack("linen", 0.14, -0.16, 0, 0.17, rng), sack("fibre", -0.14, 0.2, 0, 0.14, rng)] : v === 1 ? barrel(0.15, -0.15, 0.27, 0.1) : [...crate(0.14, -0.16, 0, 0.17), ...crate(-0.2, -0.14, 0.19, 0.13)])];
    case "reserve":
      return grenier(sign, shape, ctx, v, rng, params);
    case "granary":
      return granary(sign, shape, ctx, v, rng, params);
    case "loft":
      return loft(sign, shape, ctx, v, rng, params);
    case "relay":
      return [...paved(), ...(sign ? [...stop(), ...hotteRack(0, -0.2, rng), ...coil(0.3, -0.38, 0.016), box("wTimber", 0.07, 0.07, 1.4, -0.4, -0.4, 0), box("wSawn", 0.34, 0.05, 0.14, -0.27, -0.4, 1.18), box("wSawn", 0.05, 0.3, 0.12, -0.4, -0.27, 1.02), box("clothRed", 0.1, 0.1, 0.1, -0.4, -0.4, 1.4)] : RELAY2[v](rng))];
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
  palette: { ...harvest.palette, clay: "#a5663f", ropeDark: "#8f7444", paintRed: "#d0483a", water: "#5f8ea0", worn: "#b49c74" },
  materials: { ...harvest.materials },
  generate: maker(1),
};

export const storeAge2: BuildingArchetype = {
  id: "store2",
  label: "Growing granaries of age 2: a tile of the storage (kind)",
  defaults: { ...farm2.defaults, kind: "base", sign: false },
  palette: { ...harvest.palette, clay: "#a5663f", ropeDark: "#8f7444", paintRed: "#d0483a", water: "#5f8ea0", ...farm2.palette,
    // the colours of the two buildings it comes from: the hall's plank roof, the grenier's thatch and walls
    roof_granary: "#8c6a42", roof_loft: "#6d574a", roof_granaryB: "#7a5a37", thatch: "#bd9233", thatchB: "#a67f2b", wall: "#9c7648", log: "#5a4630", logC: "#675139", logCut: "#cdb07c", woodDark: "#46362a", woodCut: "#dcc08c",
    plank: "#7a5f3f", plankB: "#6a5136", plankPale: "#957a52", stoneTop: "#b4b4ac", fibre: "#c9a85a", fibreB: "#a88a45", paintOchre: "#e8b23c", paintCream: "#e3d3ac" },
  materials: { ...harvest.materials, ...farm2.materials },
  generate: maker(2),
};

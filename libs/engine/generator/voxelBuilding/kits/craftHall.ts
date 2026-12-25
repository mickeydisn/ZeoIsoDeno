/**
 * The workshops of age 2 (grow_craft2): one timber hall architecture, one bay per tile. Every bay has the same outline
 * (stone footing, frame, gable end, roof line), so bays side by side along the ridge read as one long building with
 * several trades. The craft is the variant: the front and back walls (openings, material), the awning's colour, the
 * chimney, and the things against the wall. Both long sides are alike: whatever the turn, the camera sees the craft.
 * Frame of a tile: ridge along x, the long walls at y = -WALL and y = +WALL, the gable ends at x = -0.5 and 0.5.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rock, rod } from "./camp.ts";
import { logBench } from "./yardThings.ts";
import { HAMLET } from "./yardThings.ts";
import { box, cyl, gable, post, sack, smoke, trunk, type Rng } from "./hameauOutils.ts";

const WALL = 0.27, EAVE = 0.6, RISE = 0.27;
/** The front strip, before the wall: where the things of a trade stand. */
const FRONT = 0.4;

/** A wall panel of the long side, from x0 to x1, z0 to z1. */
const panel = (role: string, x0: number, x1: number, z0: number, z1: number, t = 0.04, y = WALL): Primitive =>
  box(role, x1 - x0, t, z1 - z0, (x0 + x1) / 2, y, z0);

/** Courses of blocks or bricks over a panel. */
function courses(a: string, b: string, x0: number, x1: number, z0: number, z1: number, h: number, w: number): Primitive[] {
  const out: Primitive[] = [];
  for (let r = 0, z = z0; z < z1 - 0.01; r++, z += h) {
    for (let x = x0 - (r % 2) * w / 2; x < x1 - 0.01; x += w) {
      const a0 = Math.max(x, x0), a1 = Math.min(x + w, x1);
      if (a1 - a0 > 0.03) out.push(panel((r + Math.round((x - x0) / w)) % 2 ? a : b, a0 + 0.006, a1 - 0.006, z + 0.005, Math.min(z + h, z1) - 0.005, 0.055));
    }
  }
  return out;
}

/** A window with its pale frame and cross. */
const window_ = (x: number, w: number, z: number, h: number): Primitive[] => [
  box("dark", w, 0.02, h, x, WALL + 0.025, z),
  box("linen", w + 0.05, 0.03, 0.03, x, WALL + 0.03, z - 0.03), box("linen", w + 0.05, 0.03, 0.03, x, WALL + 0.03, z + h),
  box("linen", 0.025, 0.03, h, x, WALL + 0.035, z), box("linen", 0.025, 0.03, h, x - w / 2, WALL + 0.035, z), box("linen", 0.025, 0.03, h, x + w / 2, WALL + 0.035, z),
];

/** The sloped awning of a trade, in its colour, on two brackets. */
const awning = (role: string, x0: number, x1: number, stripe = "linen"): Primitive[] => {
  const n = 5, w = (x1 - x0) / n;
  return Array.from({ length: n }, (_, i) => box(i % 2 ? stripe : role, w - 0.004, 0.19, 0.022, x0 + w * (i + 0.5), WALL + 0.09, 0.5, 0, -0.42));
};

/** A masonry chimney through the back slope, taller than the ridge. */
const chimney = (a: string, b: string, x: number, h: number, rng: Rng, puffs = 2): Primitive[] => [
  box(a, 0.18, 0.18, h, x, 0, 0.55), box(b, 0.22, 0.22, 0.05, x, 0, 0.55 + h), box("dark", 0.11, 0.11, 0.015, x, 0, 0.6 + h),
  box(b, 0.2, 0.2, 0.035, x, 0, 0.55 + h * 0.6),
  ...smoke(x, 0, 0.72 + h, puffs, rng, 0.07),
];

/** The glowing mouth of a furnace in the wall. */
const mouth = (x: number, w: number, stone: string): Primitive[] => [
  box(stone, w + 0.1, 0.05, 0.08, x, WALL + 0.035, 0.31), box(stone, 0.06, 0.05, 0.31, x - w / 2 - 0.02, WALL + 0.035, 0), box(stone, 0.06, 0.05, 0.31, x + w / 2 + 0.02, WALL + 0.035, 0),
  box("dark", w, 0.02, 0.3, x, WALL + 0.02, 0.01), box("fire", w * 0.75, 0.02, 0.19, x, WALL + 0.035, 0.02), box("flame", w * 0.4, 0.02, 0.11, x, WALL + 0.045, 0.02),
];

const pot = (role: string, top: string, x: number, y: number, r: number, h: number): Primitive[] => [
  cyl(role, r * 0.75, h, x, y, 0, 9, r), cyl(top, r * 0.82, 0.014, x, y, h, 9),
];

interface Trade {
  /** The long wall of one side (drawn on the +y side, then turned to the other). */
  wall: (v: number, rng: Rng) => Primitive[];
  /** What stands before it. */
  things: (v: number, rng: Rng) => Primitive[];
  /** Above the roof, once. */
  roof?: (v: number, rng: Rng) => Primitive[];
}

const plankWall = (a: string, b: string, x0 = -0.47, x1 = 0.47, z1 = EAVE): Primitive[] => {
  const n = Math.max(1, Math.round((x1 - x0) / 0.12)), w = (x1 - x0) / n;
  return Array.from({ length: n }, (_, i) => panel(i % 2 ? a : b, x0 + i * w + 0.004, x0 + (i + 1) * w - 0.004, 0.08, z1));
};

const TRADES: Record<string, Trade> = {
  // wide open bay: posts and a lintel, the saw bench before it, planks
  carpenter: {
    wall: () => [panel("dark", -0.42, 0.42, 0.02, 0.46, 0.02, WALL - 0.06), panel("plank", -0.47, 0.47, 0.46, EAVE), post(-0.43, WALL, 0.5, 0.035, "log"), post(0.43, WALL, 0.5, 0.035, "log"), ...[0.18, 0.28].map((z) => box("plankPale", 0.6, 0.03, 0.05, 0, WALL - 0.035, z))],
    things: (v) => [
      box("plank", 0.42, 0.13, 0.04, -0.14, FRONT, 0.19), post(-0.32, FRONT, 0.19, 0.025, "log"), post(0.04, FRONT, 0.19, 0.025, "log"),
      box("steel", 0.15, 0.015, 0.1, -0.12 + v * 0.07, FRONT, 0.23), box("woodDark", 0.05, 0.03, 0.05, -0.03 + v * 0.07, FRONT, 0.29),
      ...[0, 1, 2, 3].map((i) => box(i % 2 ? "plankPale" : "sawdust", 0.3, 0.14, 0.035, 0.27, FRONT, i * 0.04)),
    ],
  },
  // a long low opening under a plank wall, ropes stretched and coiled
  ropewalk: {
    wall: () => [panel("dark", -0.45, 0.45, 0.14, 0.38, 0.02, WALL - 0.04), panel("woodB", -0.47, 0.47, 0.02, 0.14), ...plankWall("plank", "plankB", -0.47, 0.47, EAVE).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], 0.38] as [number, number, number], size: [(p as { size: number[] }).size[0], 0.04, EAVE - 0.38] as [number, number, number] })), ...[0.19, 0.26, 0.33].map((z) => rod([-0.45, WALL + 0.01, z], [0.45, WALL + 0.01, z], 0.016, 0.016, "rope2", 5))],
    things: (v) => [
      ...[-0.3, 0.28].flatMap((x, i) => [cyl("rope2", 0.11, 0.05 + 0.03 * ((i + v) % 2), x, FRONT, 0, 12), cyl("fibre", 0.085, 0.04, x, FRONT, 0.05 + 0.03 * ((i + v) % 2), 12), cyl("dark", 0.035, 0.012, x, FRONT, 0.09 + 0.03 * ((i + v) % 2), 8)]),
      rod([0, FRONT - 0.06, 0], [0, FRONT, 0.24], 0.022, 0.018, "pole"), rod([0, FRONT + 0.07, 0], [0, FRONT, 0.24], 0.022, 0.018, "pole"), rod([-0.2, FRONT, 0.22], [0.2, FRONT, 0.22], 0.02, 0.02, "rope2", 5),
    ],
    roof: () => awning("fibre", -0.45, 0.45, "fibreB"),
  },
  // a wall of dressed stone, blocks before it
  stonecutter: {
    wall: () => [...courses("cut", "cutB", -0.47, 0.47, 0.02, 0.44, 0.11, 0.21), panel("cutTop", -0.48, 0.48, 0.44, 0.49, 0.07), panel("wall", -0.47, 0.47, 0.49, EAVE), box("dark", 0.2, 0.02, 0.3, 0.14, WALL + 0.03, 0.02)],
    things: (v, rng) => [
      box("cutTop", 0.17, 0.14, 0.14, -0.28, FRONT, 0), box("cut", 0.15, 0.13, 0.12, -0.11, FRONT + 0.01, 0, 0.3), box("cutTop", 0.14, 0.12, 0.1, -0.23 + v * 0.05, FRONT, 0.14, -0.2),
      ...[0, 1, 2, 3].map((i) => rock(i % 2 ? "stoneTop" : "stone", 0.24 + (i % 2) * 0.11, FRONT - 0.04 + (i > 1 ? 0.08 : 0), 0.04, 0.09, 0.08, 0.06, rng, 0.2, 0)),
    ],
  },
  // coloured barks hung on a pale wall, pots of paint
  engraver: {
    wall: (v) => [panel("barkPale", -0.47, 0.47, 0.08, EAVE), ...[-0.29, 0, 0.29].flatMap((x, i) => {
      const role = ["paintRed", "paintBlue", "paintOchre"][(i + v) % 3];
      return [box(role, 0.19, 0.025, 0.32, x, WALL + 0.03, 0.17), box("paintCream", 0.09, 0.035, 0.09, x, WALL + 0.035, 0.29, 0, 0, 0.78), box("woodDark", 0.22, 0.035, 0.03, x, WALL + 0.03, 0.49)];
    })],
    things: () => [...[["paintRed", -0.3], ["paintOchre", -0.1], ["paintBlue", 0.1]].flatMap(([role, x]) => pot("clay", role as string, x as number, FRONT + 0.02, 0.075, 0.11)), box("barkPale", 0.2, 0.14, 0.02, 0.32, FRONT, 0.02, 0.3), box("paintRed", 0.14, 0.03, 0.012, 0.32, FRONT, 0.04, 0.3)],
    roof: () => [...awning("paintRed", -0.47, -0.16, "paintCream"), ...awning("paintBlue", -0.155, 0.155, "paintCream"), ...awning("paintOchre", 0.16, 0.47, "paintCream")],
  },
  // large windows, cloth hung and rolled
  loom: {
    wall: () => [panel("plaster", -0.47, 0.47, 0.08, EAVE), ...window_(-0.23, 0.3, 0.14, 0.3), ...window_(0.23, 0.3, 0.14, 0.3)],
    things: (v) => [
      ...["paintRed", "linen", "paintBlue"].map((role, i) => trunk([-0.36 + i * 0.01, FRONT - 0.045 + (i % 2) * 0.09, 0.06 + (i === 2 ? 0.08 : 0)], [-0.05 + i * 0.01, FRONT - 0.045 + (i % 2) * 0.09, 0.06 + (i === 2 ? 0.08 : 0)], 0.055, role, "linenB", 9, 2)).flat(),
      post(0.06, FRONT + 0.05, 0.37, 0.018, "pole"), post(0.42, FRONT + 0.05, 0.37, 0.018, "pole"), rod([0.04, FRONT + 0.05, 0.36], [0.44, FRONT + 0.05, 0.36], 0.012, 0.012, "polePale", 5),
      box(v === 1 ? "paintBlue" : "paintRed", 0.14, 0.02, 0.24, 0.15, FRONT + 0.05, 0.12), box(v === 2 ? "paintOchre" : "linen", 0.14, 0.02, 0.19, 0.32, FRONT + 0.05, 0.17),
    ],
    roof: () => awning("paintBlue", -0.45, 0.45),
  },
  // brick, a glowing arch, the chimney
  kiln: {
    wall: () => [...courses("brick", "brickPale", -0.47, 0.47, 0.02, EAVE, 0.085, 0.18), ...mouth(-0.18, 0.24, "brickB")],
    things: (v) => [...[0, 1, 2].flatMap((k) => [0.12, 0.27, 0.4].slice(0, 3 - (k === 2 ? 1 : 0)).map((x, i) => box((i + k + v) % 2 ? "brickPale" : "brick", 0.13, 0.12, 0.065, x, FRONT, k * 0.068)))],
    roof: (_v, rng) => chimney("brick", "brickB", 0.2, 0.62, rng),
  },
  // dark stone, the great mouth, ore and ingots
  smelter: {
    wall: () => [...courses("stoneDark", "soot", -0.47, 0.47, 0.02, EAVE, 0.12, 0.2), ...mouth(0.1, 0.3, "stone")],
    things: (v, rng) => [
      ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "oreIron" : "oreIronHi", -0.33 + (i % 3) * 0.08, FRONT - 0.03 + (i % 2) * 0.08, 0.05 + (i > 3 ? 0.07 : 0), 0.085, 0.075, 0.065, rng, 0.2, 0)),
      ...[0, 1, 2].map((i) => box("ingot", 0.07, 0.17, 0.045, 0.34 + (i === 2 ? -0.04 : i * 0.085 - 0.04), FRONT + v * 0.01, i === 2 ? 0.047 : 0)),
    ],
    roof: (_v, rng) => [...chimney("stoneDark", "soot", -0.18, 0.9, rng, 3), box("fire", 0.1, 0.1, 0.02, -0.18, 0, 1.52)],
  },
  // a great millstone against a plastered wall, sacks
  grinder: {
    wall: () => [panel("plaster", -0.47, 0.47, 0.08, EAVE), box("dark", 0.22, 0.02, 0.38, 0.24, WALL + 0.025, 0.02), box("woodDark", 0.27, 0.035, 0.035, 0.24, WALL + 0.025, 0.4)],
    things: (v, rng) => [
      rod([-0.2, WALL + 0.04, 0.23], [-0.2, WALL + 0.13, 0.23], 0.23, 0.23, "stoneTop", 16), rod([-0.2, WALL + 0.12, 0.23], [-0.2, WALL + 0.14, 0.23], 0.055, 0.055, "woodDark", 8),
      ...[0, 1, 2].map((a) => box("stoneDark", 0.4, 0.012, 0.018, -0.2, WALL + 0.133, 0.22, 0, 0, a * 1.05)),
      sack("linen", 0.14, FRONT + 0.03, 0, 0.14, rng), sack("linenB", 0.32, FRONT, 0, 0.16 + v * 0.01, rng),
    ],
  },
  // tarred boards, barrels, the black vat on its fire
  tarpit: {
    wall: () => [...plankWall("tar", "tarHi"), box("dark", 0.2, 0.02, 0.36, -0.22, WALL + 0.025, 0.02), box("woodB", 0.26, 0.035, 0.035, -0.22, WALL + 0.025, 0.38)],
    things: (v) => [
      ...pot("steel", "tar", -0.02 + v * 0.03, FRONT + 0.01, 0.13, 0.17), cyl("fire", 0.05, 0.1, -0.15, FRONT + 0.06, 0, 6, 0.01),
      ...[0.23, 0.38].flatMap((x) => [cyl("wood", 0.075, 0.2, x, FRONT - 0.02, 0, 9, 0.075), cyl("woodDark", 0.08, 0.025, x, FRONT - 0.02, 0.05, 9), cyl("woodDark", 0.08, 0.025, x, FRONT - 0.02, 0.14, 9), cyl("tar", 0.065, 0.012, x, FRONT - 0.02, 0.2, 9)]),
    ],
    roof: (_v, rng) => chimney("soot", "tar", 0.22, 0.45, rng, 1),
  },
};

export const HALL_KINDS = Object.keys(TRADES);

/** The same half turn about the middle: what was before the +y wall comes before the -y one. */
const around = (prims: Primitive[]): Primitive[] =>
  prims.map((p) => {
    const [x, y, z] = p.pos ?? [0, 0, 0], [rx, ry, rz] = p.rot ?? [0, 0, 0];
    return { ...p, pos: [-x, -y, z], rot: [rx, ry, rz + Math.PI] } as Primitive;
  });

/** The frame every bay shares: earth, stone footing, corner posts, wall plate, the gable ends and the roof. */
function shell(roofA: string, roofB: string): Primitive[] {
  const out: Primitive[] = [box("earth", 1, 1, 0.018, 0, 0, 0), box("stoneDark", 1, 2 * WALL + 0.06, 0.08, 0, 0, 0)];
  for (const x of [-0.475, 0.475]) {
    // the gable end: boards, a middle post and a cross beam
    out.push(box("wall", 0.05, 2 * WALL, EAVE - 0.08, x, 0, 0.08), box("woodDark", 0.058, 2 * WALL, 0.045, x, 0, 0.36), box("woodDark", 0.058, 0.045, EAVE - 0.08, x, 0, 0.08));
    for (const y of [-WALL, WALL]) out.push(box("woodDark", 0.06, 0.06, EAVE, x, y, 0));
  }
  for (const y of [-WALL, WALL]) out.push(box("woodDark", 1, 0.06, 0.05, 0, y, EAVE - 0.03));
  out.push(...gable(roofA, roofB, "woodDark", 0, 0, EAVE, 1, 2 * WALL + 0.2, RISE, 4, 0.04, 0.3), box("woodDark", 1, 0.06, 0.04, 0, 0, EAVE + RISE));
  return out;
}

/** One bay of the trade `kind`, look `v` (0 to 2). */
export function bay(kind: string, v: number, rng: Rng): Primitive[] {
  const t = TRADES[kind] ?? TRADES.carpenter;
  const slate = kind === "kiln" || kind === "smelter";
  const side = [...t.wall(v, rng), ...t.things(v, rng)];
  const above = t.roof?.(v, rng) ?? [];
  // an awning hangs on both sides; a chimney stands once
  const hung = above.filter((p) => (p.pos?.[1] ?? 0) > WALL), once = above.filter((p) => (p.pos?.[1] ?? 0) <= WALL);
  return [...shell(slate ? "stone" : "roofWood", slate ? "stoneDark" : "roofWoodB"), ...side, ...hung, ...around([...side, ...hung]), ...once];
}

/** The shelter the yard starts as: the same hall, its door and its bench on the door side (the -y one), a lamp of a sign. */
export function startBay(): Primitive[] {
  const front = [panel("plank", -0.47, 0.47, 0.08, EAVE), box("dark", 0.24, 0.02, 0.42, -0.14, WALL + 0.025, 0.02), box("woodDark", 0.3, 0.04, 0.04, -0.14, WALL + 0.025, 0.44), ...window_(0.22, 0.2, 0.22, 0.2)];
  return [
    ...shell("roofWood", "roofWoodB"), ...front, ...around(front),
    ...around([box("paintOchre", 0.16, 0.03, 0.11, 0.3, WALL + 0.07, 0.44), box("plankPale", 0.28, 0.2, 0.02, -0.14, FRONT, 0.02)]),
    ...logBench(0.22, FRONT, HAMLET),
  ];
}

/** One worker's lodge: the same hall in small, standing alone in its cell. */
export function lodge(v: number): Primitive[] {
  const cloth = ["paintRed", "paintOchre", "paintBlue"][v];
  const out: Primitive[] = [box("earth", 0.96, 0.96, 0.018, 0, 0, 0), box("stoneDark", 0.56, 0.42, 0.06, 0, -0.1, 0), box("wall", 0.5, 0.36, 0.32, 0, -0.1, 0.04)];
  for (const x of [-0.25, 0.25]) for (const y of [-0.28, 0.08]) out.push(box("woodDark", 0.045, 0.045, 0.38, x, y, 0));
  out.push(
    ...gable("roofWood", "roofWoodB", "woodDark", 0, -0.1, 0.36, 0.6, 0.5, 0.25, 4, 0.035, 0.2),
    box("dark", 0.13, 0.02, 0.25, -0.07, 0.085, 0.04), box("linen", 0.09, 0.02, 0.09, 0.13, 0.085, 0.18),
    ...logBench(-0.17, 0.27, HAMLET),
    post(0.3, 0.16, 0.36, 0.018, "pole"), box(cloth, 0.11, 0.025, 0.19, 0.3, 0.19, 0.14),
    rod([0.12, 0.32, 0.02], [0.32, 0.36, 0.04], 0.015, 0.015, "polePale", 5), box("stoneTop", 0.05, 0.11, 0.06, 0.32, 0.36, 0.01),
  );
  return out;
}

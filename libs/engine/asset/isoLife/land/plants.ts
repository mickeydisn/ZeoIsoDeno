/**
 * The small plants of the land (flowers, grass, bushes, ferns, reeds, bamboo, wheat, mushrooms, cactus), painted by
 * foliage.ts, and the label that stands for each old one of the VoxFlower and VoxTree sheets. Greens from a cold dark to
 * a warm light; all on squares of 4 sheet px. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, ball, bar, type Poly, scale } from "../solid.ts";
import type { Blade, Dot, Mass, Piece, Ramp, Solid } from "./foliage.ts";

export const PLANT_GROUP = "life_plants";

// ---------- colours (all of the palette) ----------
const LEAF = [0x2b4c33, 0x41683d, 0x73a045, 0x92c257], DEEP = [0x25442b, 0x35592f, 0x487536, 0x69923f];
const MEADOW = [0x35592f, 0x5a7d36, 0x85b74f, 0x99c75b], OLIVE = [0x62532f, 0x806429, 0x9e8d6b, 0xd2b16c];
const SAGE = [0x3c5f38, 0x5a7d36, 0x7eae4b, 0x99c75b], LIME = [0x41683d, 0x73a045, 0x92c257, 0x99c75b];
const GOLD = [0x806429, 0xb18831, 0xddac38, 0xf8c959], REED = [0x412d1f, 0x5b3f29, 0x82442e, 0xab6943];

// the bushes take 5 tones
const LEAF_BUSH = [0x25442b, 0x35592f, 0x487536, 0x69923f, 0x85b74f], DEEP_BUSH = [0x25442b, 0x2b4c33, 0x3c5f38, 0x41683d, 0x5a7d36];
const LIME_BUSH = [0x35592f, 0x487536, 0x73a045, 0x8cbd53, 0x99c75b], PINE_BUSH = [0x25442b, 0x2b4c33, 0x41683d, 0x51813a, 0x73a045];
const MEADOW_BUSH = [0x35592f, 0x51813a, 0x69923f, 0x85b74f, 0x99c75b];

// ---------- shared parts ----------
const ring = (a: number, r: number, z = 0): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
const join = (...pieces: Piece[]): Piece => ({
  masses: pieces.flatMap((p) => p.masses ?? []),
  solids: pieces.flatMap((p) => p.solids ?? []),
  blades: pieces.flatMap((p) => p.blades ?? []),
  dots: pieces.flatMap((p) => p.dots ?? []),
});
/** One square of the pixel art at `at`. */
const speck = (at: Vec3, color: number): Blade => ({ pts: [at, add(at, [0, 0, 0.5])], wide: 4, ramp: [color, color] });
/** A blade from `at` towards the angle `a`: out by `out`, up to `h`, its tip falling by `drop`. */
const arch = (at: Vec3, a: number, out: number, h: number, ramp: Ramp, wide = 8, drop = 0): Blade => ({
  pts: [at, add(at, ring(a, out * 0.25, h * 0.6)), add(at, ring(a, out * 0.62, h)), add(at, ring(a, out, h - drop))],
  wide,
  tip: 4,
  ramp,
});
const fan = (at: Vec3, n: number, h: number, out: number, ramp: Ramp, wide = 8, turn = 0.3): Blade[] =>
  Array.from({ length: n }, (_, i) => {
    const k = 0.7 + ((i * 7) % 5) * 0.09;
    return arch(at, turn + i * 2.4, out * (1.25 - k * 0.4), h * k, ramp, wide, h * k * 0.14);
  });
const mass = (at: Vec3, r: number, up: number, ramp: Ramp, leaf = 10, lift = 0): Mass => ({ at, r: [r, r, up], ramp, leaf, lift });

// ---------- flowers ----------
/** A flower head 16 sheet px wide: petals round a light heart. `shape` 0 round, 1 cup (tulip), 2 star with dots. */
function head(at: Vec3, [dark, mid, light]: number[], heart: number[], shape: number): Piece {
  if (shape === 1) {
    return {
      blades: [
        ...[-1, 1].map((s): Blade => ({ pts: [add(at, [s * 3, -s * 3, -2]), add(at, [s * 6, -s * 6, 12])], wide: 4, ramp: [mid, light] })),
        { pts: [add(at, [0, 0, -2]), add(at, [0, 0, 8])], wide: 12, tip: 8, ramp: [mid, light] },
      ],
      dots: [{ at: add(at, [0, 0, -2]), r: 6, ramp: [dark, mid, light] }],
    };
  }
  const petals = Array.from({ length: 16 }, (_, i) => speck(add(at, ring(i * Math.PI / 8, i % 2 ? 9 : 6)), i % 2 ? mid : light));
  return {
    blades: [...petals, ...[-3, 3].flatMap((s) => [speck(add(at, [s, -s, 6]), light), speck(add(at, [s, -s, -6]), mid)]), ...(shape === 2 ? [speck(add(at, [0, 0, 11]), light)] : [])],
    dots: [{ at, r: 4, ramp: heart }],
  };
}

/** A little group of 3 to 5 flowers on stems, with leaves at the foot. */
function flowers(colors: number[], shape: number, heart: number[], n: number, turn: number): Piece {
  const spots: [number, number, number][] = [[0, 0, 34], [19, -6, 24], [-15, 12, 27], [-9, -18, 19], [10, 18, 20]];
  const parts = spots.slice(0, n).map(([x, y, h], i): Piece => {
    const [u, v] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
    const top: Vec3 = [u * 1.6, v * 1.6, h * 1.15];
    return join({ blades: [{ pts: [[u * 0.7, v * 0.7, 0], [u * 1.2, v * 1.2, h * 0.7], top], wide: 4, ramp: [0x35592f, 0x51813a] }, ...fan([u * 0.8, v * 0.8, 0], 3, 18, 18, LEAF, 8, i * 2)] }, head(top, colors, heart, shape));
  });
  return join(...parts);
}
const GOLD_HEART = [0xddac38, 0xf8c959, 0xfff4a8], WHITE_HEART = [0xd4a547, 0xfddd66, 0xfcf2d4], BROWN_HEART = [0x632c20, 0x82442e, 0xc17641];
const PURPLE = [0x463c9b, 0x927fd9, 0x927fd9], LILAC = [0x927fd9, 0xf29ac0, 0xf29ac0], VIOLET = [0x463c9b, 0x927fd9, 0xb5bac2];
const RED = [0xc84c35, 0xdc6746, 0xeb865f], ROSE = [0xeb7687, 0xf29ac0, 0xfcf2d4], SCARLET = [0x99412f, 0xdc6746, 0xeb865f];
const YELLOW = [0xf8c959, 0xfddd66, 0xfff4a8];

// ---------- grass, ferns, reeds ----------
// thin things lose a part of their light to the edge: they take paler tips
const BLADE = [0x41683d, 0x73a045, 0x92c257, 0x99c75b], BLADE2 = [0x487536, 0x85b74f, 0x99c75b, 0x99c75b];
const SHADED = [0x25442b, 0x35592f, 0x41683d, 0x487536];
const grass = (tufts: [number, number, number][], n: number): Piece => ({
  blades: tufts.flatMap(([x, y, h], i) =>
    Array.from({ length: n }, (_, j): Blade => {
      const a = i * 1.3 + j * 6.283 / n, k = [1, 0.72, 0.86][j % 3], out = h * (j % 3 === 0 ? 0.35 : 0.85);
      return { ...arch([x + Math.cos(a) * 3, y + Math.sin(a) * 3, 0], a, out, h * k, j % 2 ? SHADED : BLADE2, 12, h * k * (j % 3 === 0 ? 0.05 : 0.3)), tip: 5 };
    })
  ),
});
/** Broad leaves: a wide blade each, with a light middle vein. */
const leaves = (at: Vec3, n: number, h: number, out: number, ramp: Ramp, wide: number, turn = 0): Blade[] =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + i * 6.283 / n, k = i % 2 ? 0.75 : 1;
    const leaf = arch(at, a, out * k, h * k, ramp, wide, h * k * 0.35);
    return [{ ...leaf, tip: 4 }, arch(add(at, [0, 0, 1.5]), a, out * k * 0.8, h * k, [ramp[2], ramp[3]], 4, h * k * 0.2)];
  }).flat();

function fern(n: number, h: number, out: number): Piece {
  const blades: Blade[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 6.283 / n + 0.2, k = i % 2 ? 0.75 : 1;
    const frond = arch([0, 0, 4], a, out * k, h * (i % 2 ? 1 : 0.75), i % 2 ? BLADE2 : MEADOW, 12, h * 0.6);
    blades.push({ ...frond, tip: 5 });
    // the leaflets, short teeth on both sides of the outer half
    for (const t of [0.15, 0.65]) {
      const from = add(frond.pts[2], scale(add(frond.pts[3], scale(frond.pts[2], -1)), t));
      for (const s of [-1, 1]) blades.push({ pts: [from, add(from, ring(a + s * 1.4, 10, -2))], wide: 4, ramp: [frond.ramp[2], frond.ramp[2]] });
    }
  }
  return { blades };
}

function reeds(): Piece {
  const spots: [number, number, number][] = [[0, 0, 82], [14, -8, 66], [-13, 6, 72], [4, 15, 54], [-6, -15, 58]];
  const blades: Blade[] = [...fan([0, 0, 0], 11, 48, 30, [0x35592f, 0x5a7d36, 0x73a045, 0x8cbd53], 8)];
  spots.forEach(([x, y, h], i) => {
    const top: Vec3 = [x * 1.4, y * 1.4, h];
    blades.push({ pts: [[x * 0.5, y * 0.5, 0], top], wide: 4, ramp: [0x5a7d36, 0x8cbd53] });
    if (i < 4) blades.push({ pts: [add(top, [0, 0, -17]), add(top, [0, 0, -3])], wide: 8, tip: 8, ramp: [REED[1], REED[2], REED[3]] });
  });
  return { blades };
}

// ---------- bushes ----------
/** A bush of 2 to 4 leafy masses; `fruit` puts berries or blossoms on it. */
function bush(at: [number, number, number, number][], ramp: Ramp, leaf: number, fruit?: Ramp): Piece {
  const masses = at.map(([x, y, r, up], i) => mass([x, y, up * 0.85], r, up, ramp, leaf, i === 0 ? 0.04 : -0.03));
  const dots: Dot[] = fruit
    ? masses.flatMap((m, i) =>
      Array.from({ length: i ? 5 : 8 }, (_, k) => {
        const a = k * 2.4 + i * 1.7, z = 0.75 - (k % 4) * 0.3, s = Math.sqrt(1 - z * z);
        return { at: add(m.at, [Math.cos(a) * s * m.r[0] * 1.08, Math.sin(a) * s * m.r[1] * 1.08, z * m.r[2] * 1.05]), r: 4, ramp: fruit };
      })
    )
    : [];
  const top = Math.max(...at.map((p) => p[3]));
  return { masses, dots, centre: [0, 0, top * 0.8], radius: top * 1.5 };
}
/** Pointed bushes: cones of leaves. */
const spikes = (at: [number, number, number, number][], ramp: Ramp): Piece => ({
  masses: at.map(([x, y, r, h], i): Mass => ({ at: [x, y, 0], r: [r, r, h], cone: true, ramp, leaf: 9, long: 1.7, lift: i ? 0 : 0.06 })),
});

// ---------- crops ----------
function bamboo(canes: [number, number, number][]): Piece {
  const solids: Solid[] = [], blades: Blade[] = [];
  canes.forEach(([x, y, h], i) => {
    const lean: Vec3 = [x * 1.25, y * 1.25, h], at = (t: number): Vec3 => [x + (lean[0] - x) * t, y + (lean[1] - y) * t, h * t];
    solids.push({ faces: bar([x, y, 0], lean, 5.5, 4.5, 0, 8), ramp: [0x5a7d36, 0x8cbd53, 0x99c75b], look: "plain" });
    for (let z = 22; z < h - 6; z += 22) solids.push({ faces: bar(at(z / h), at((z + 4) / h), 6.5, 6.5, 0, 8), ramp: [0x2b4c33, 0x35592f, 0x41683d], look: "plain" });
    for (let k = 0; k < 4; k++) {
      const from = at(k === 0 ? 1 : 1 - k * 0.2), a = i * 2.1 + k * 2.4;
      blades.push(arch(from, a, 27, 11, BLADE2, 12, 13), arch(from, a + 2.6, 18, 10, LIME, 8, 9));
    }
  });
  return { solids, blades };
}
function wheat(ripe: boolean): Piece {
  const blades: Blade[] = [], stem = ripe ? GOLD : MEADOW, ear = ripe ? [0xb18831, 0xf8c959, 0xfddd66] : [0x73a045, 0x92c257, 0x99c75b];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 6 + (i % 4) * 8, h = (ripe ? 50 : 32) + (i * 13 % 5) * 3, foot = ring(a, r * 0.6), top = ring(a, r * 1.25, h);
    blades.push({ pts: [foot, ring(a, r * 0.85, h * 0.6), top], wide: 4, ramp: [stem[1], stem[2]] });
    blades.push({ pts: [top, add(top, ring(a, 3, ripe ? 13 : 9))], wide: 8, tip: 4, ramp: ear });
  }
  blades.push(...fan([0, 0, 0], 7, ripe ? 24 : 22, 22, stem, 8));
  return { blades };
}

// ---------- mushrooms ----------
function mushroom(x: number, y: number, h: number, r: number): Piece {
  const at: Vec3 = [x, y, 0], cap: Vec3 = [x, y, h];
  const dome: Poly[] = ball([0, 0, 0], [r, r, r * 0.8], 0, 1).map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => add(cap, [p[0], p[1], Math.max(p[2], -r * 0.12)])) }));
  const white = Array.from({ length: 7 }, (_, k) => {
    const a = k * 2.4 + x, z = k ? 0.35 + (k % 3) * 0.2 : 1, s = Math.sqrt(1 - z * z);
    return speck(add(cap, [Math.cos(a) * s * r * 1.04, Math.sin(a) * s * r * 1.04, z * r * 0.84]), k % 3 ? 0xfcf2d4 : 0xe7e1d2);
  });
  return {
    solids: [
      { faces: bar(at, cap, r * 0.38, r * 0.28, 0, 8), ramp: [0xc9c0ad, 0xe7e1d2, 0xfcf2d4], look: "plain" },
      { faces: bar(at, add(at, [0, 0, h * 0.25]), r * 0.55, r * 0.36, 0, 8), ramp: [0xb0a893, 0xd3cbb8, 0xe7e1d2], look: "plain" },
      { faces: dome, ramp: [0x783a34, 0xc84c35, 0xdc6746], look: "plain" },
    ],
    blades: white,
  };
}

// ---------- cactus ----------
const SKIN = [0x35592f, 0x487536, 0x66963a, 0x85b74f];
/** A ribbed trunk or arm of cactus from `a` to `b`, round at its end. */
function limb(a: Vec3, b: Vec3, r: number): Piece {
  const rib: Blade[] = Array.from({ length: 8 }, (_, i) => {
    const o = ring(i * Math.PI / 4, r * 1.03);
    return { pts: [add(a, o), add(b, o)], wide: 4, ramp: i % 2 ? [0x35592f, 0x41683d] : [0x85b74f, 0x99c75b] };
  });
  return { solids: [{ faces: [...bar(a, b, r, r, 0, 10), ...ball(b, [r, r, r * 0.9], 0)], ramp: SKIN, look: "plain" }], blades: Math.abs(b[2] - a[2]) > r ? rib : [] };
}
const bloom = (at: Vec3): Piece => ({ dots: [{ at, r: 6, ramp: [0xc0626f, 0xeb7687, 0xf29ac0] }, { at: add(at, [0, 0, 5]), r: 4, ramp: [0xf29ac0, 0xf29ac0, 0xfcf2d4] }] });
/** An arm: out from the trunk at height `z`, then up by `up`. */
function arm(a: number, z: number, out: number, up: number): Piece {
  const elbow = ring(a, out, z);
  return join(limb(ring(a, 4, z), elbow, 6), limb(elbow, add(elbow, [0, 0, up]), 6));
}

const flat = (n: number, h: number, out: number, ramp: Ramp, wide: number): Piece => ({ blades: leaves([0, 0, 0], n, h, out, ramp, wide, 0.4) });

export const PLANTS: Record<string, () => Piece> = {
  plant_crops_bambooStageA: () => bamboo([[0, 0, 58], [13, -9, 46], [-11, 8, 40]]),
  plant_crops_bambooStageB: () => bamboo([[0, 0, 100], [14, -9, 78], [-13, 9, 88], [2, 15, 60]]),
  plant_crops_wheatStageA: () => wheat(false),
  plant_crops_wheatStageB: () => wheat(true),
  plant_flower_purpleA: () => flowers(PURPLE, 0, GOLD_HEART, 4, 0),
  plant_flower_purpleB: () => flowers(LILAC, 2, WHITE_HEART, 5, 1.1),
  plant_flower_purpleC: () => flowers(VIOLET, 1, GOLD_HEART, 4, 2.3),
  plant_flower_redA: () => flowers(SCARLET, 1, GOLD_HEART, 4, 0.5),
  plant_flower_redB: () => flowers(ROSE, 2, WHITE_HEART, 4, 1.9),
  plant_flower_redC: () => flowers(RED, 0, WHITE_HEART, 5, 3),
  plant_flower_yellowA: () => flowers(YELLOW, 0, BROWN_HEART, 5, 4),
  plant_grass: () => grass([[0, 0, 42]], 7),
  plant_grass_large: () => grass([[0, 0, 62], [22, 10, 38], [-22, -11, 40]], 6),
  plant_grass_leafs: () => join(grass([[4, -6, 38]], 6), flat(6, 28, 32, LEAF, 18)),
  plant_grass_leafsLarge: () => join(grass([[13, -10, 52], [-14, 11, 42]], 6), flat(7, 40, 42, LEAF, 20)),
  plant_mushroom_red: () => join(mushroom(0, 0, 18, 15), grass([[15, 8, 14]], 5)),
  plant_mushroom_redGroup: () => join(mushroom(-6, 8, 24, 16), mushroom(17, -6, 13, 11), mushroom(-8, -18, 9, 8), grass([[8, 14, 13]], 5)),
  plant_mushroom_redTall: () => join(mushroom(0, 0, 40, 13), mushroom(13, 9, 17, 8), grass([[-13, 6, 16]], 6)),
  plant_plant_bush: () => bush([[-6, 4, 21, 20], [13, -8, 17, 15]], LEAF_BUSH, 10),
  plant_plant_bushDetailed: () => bush([[-4, 2, 22, 24], [15, -10, 16, 16], [-14, -12, 13, 13]], DEEP_BUSH, 9, [0x783a34, 0xc84c35, 0xeb865f]),
  plant_plant_bushLarge: () => bush([[0, 2, 26, 32], [-19, 10, 17, 18], [19, -10, 18, 19], [-8, -18, 15, 16]], LEAF_BUSH, 11),
  plant_plant_bushLargeTriangle: () => spikes([[0, 0, 17, 70], [-22, 20, 13, 44], [22, -20, 13, 48], [14, 16, 10, 28]], PINE_BUSH),
  plant_plant_bushSmall: () => bush([[-4, 2, 15, 14], [10, -6, 11, 10]], LIME_BUSH, 9),
  plant_plant_bushTriangle: () => spikes([[-6, 6, 14, 50], [15, -13, 11, 34]], LIME_BUSH),
  plant_plant_flatShort: () => join(flat(7, 18, 42, DEEP, 18), flat(5, 30, 22, SAGE, 16)),
  plant_plant_flatTall: () => join(flat(7, 46, 30, DEEP, 16), flat(4, 62, 14, LEAF, 12)),
  plant_cactus_short: () => join(limb([0, 0, 0], [0, 0, 44], 12), arm(-0.785, 18, 24, 18), bloom([0, 0, 58])),
  plant_cactus_tall: () => join(limb([0, 0, 0], [0, 0, 86], 11), arm(-0.785, 36, 25, 30), arm(2.356, 48, 24, 22), bloom([0, 0, 99])),
  plant_tree_bushRound: () =>
    join(
      { solids: [{ faces: bar([0, 0, 0], [0, 0, 30], 5, 3.5, 0, 7), ramp: REED, look: "bark" }] },
      { masses: [mass([0, 0, 46], 24, 22, LEAF_BUSH, 11), mass([14, -9, 34], 15, 13, LEAF_BUSH, 10), mass([-13, 9, 36], 15, 13, LEAF_BUSH, 10)] },
    ),
  plant_tree_bushRoundB: () => bush([[0, 0, 25, 27], [12, -10, 17, 17], [-13, 8, 16, 18]], MEADOW_BUSH, 11, [0xf29ac0, 0xfcf2d4, 0xfcf2d4]),
  plant_tree_fern: () => fern(8, 44, 54),
  plant_tree_reed: () => reeds(),
};

export const plantOf = (label: string): string | undefined => {
  const name = label.replace(/^vox_/, "plant_");
  return name !== label && name in PLANTS ? name : undefined;
};

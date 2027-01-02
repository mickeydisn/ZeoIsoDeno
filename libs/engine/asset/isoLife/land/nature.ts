/**
 * What the land of the game shows in iso: most resources are labels of the
 * sheets VoxTree, VoxRock and VoxFlower already (the harvest rules name them,
 * the three levels of an ore too). This adds the table of the rest and draws
 * it with foliage.ts: stumps, young plants, the stages of a field. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, ball, bar, box, type Poly } from "../solid.ts";
import { type Blade, LAND_RAMPS, type Mass, type Piece, type Ramp, type Solid, solidsOf, stone } from "./foliage.ts";

export const NATURE_GROUP = "life_nature";

/** The stages of game/work/crops.ts, which this module may not import (a test compares them). */
export const FIELD_STAGES = ["bare", "sprout", "green", "ripe", "stubble"] as const;
type FieldStage = typeof FIELD_STAGES[number];

/** The animals that stand for the two game resources of the rules (sheet "Faune"). */
export const FAUNA: Record<string, string> = { faune_gibier: "beast_deer", faune_peau: "beast_boar" };

/** The animal drawn for a kind of wild herd (nourriture.ts). */
export const herdPicture = (kind: string): string => `beast_${kind === "goat" ? "sheep" : kind}`;

const startsWith = (label: string, ...heads: string[]) => heads.some((h) => label.startsWith(h));

/** What is left where a plant was cut: `share` of its regrowth done (0 just cut, 1 grown: the plant itself). */
export function regrowPicture(sheet: string, label: string, share: number): string | undefined {
  if (share >= 1) return label;
  if (sheet === "VoxTree" && !startsWith(label, "vox_tree_fern", "vox_tree_reed", "vox_tree_bush", "vox_cactus")) {
    const kind = startsWith(label, "vox_tree_pine") ? "_pine" : "";
    return share < 0.5 ? `vox_stump${kind}` : `vox_young${kind || "_tree"}`;
  }
  if (sheet === "VoxFlower" || sheet === "VoxTree") return share < 0.5 ? "vox_cut" : "vox_young_bush";
  return sheet === "VoxRock" && share < 0.5 ? undefined : "vox_young_rock";
}

/** The picture of a deposit with `share` of its ore left. */
export const orePicture = (label: string, share: number): string => `${label.replace(/_(mid|low)$/, "")}${share > 0.5 ? "" : share > 0.25 ? "_mid" : "_low"}`;

export const fieldPicture = (stage: FieldStage): string => `vox_field_${stage}`;

// ---------- the drawings ----------

const { oak, pine, bark, moss, stone: STONE } = LAND_RAMPS;
const YOUNG_LEAF = [0x41683d, 0x73a045, 0x92c257, 0x99c75b], STEM = [0x35592f, 0x51813a];

const ring = (a: number, r: number, z = 0): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
const plain = (faces: Poly[], ramp: Ramp): Solid => ({ faces, ramp, look: "plain" });
const wood = (faces: Poly[], ramp: Ramp = bark): Solid => ({ faces, ramp, look: "bark" });
/** A blade from `at` towards the angle `a`: out by `out`, up to `h`, bent at its top. */
const arch = (at: Vec3, a: number, out: number, h: number, ramp: Ramp, wide = 10): Blade => ({
  pts: [at, add(at, ring(a, out * 0.3, h * 0.65)), add(at, ring(a, out * 0.65, h)), add(at, ring(a, out, h * 0.85))],
  wide,
  tip: 5,
  ramp,
});

/** A stump: its roots, its bark, and the pale cut with its rings. */
function stump(ramp: Ramp, r: number, h: number): Piece {
  const disc = (k: number, z: number, color: number): Solid => plain(bar([0, 0, h], [0, 0, h + z], r * k, r * k, 0, 10), [color, color, color]);
  return {
    solids: [
      wood([
        ...bar([0, 0, 0], [0, 0, h], r * 1.12, r, 0, 10),
        ...[0, 1, 2, 3, 4].flatMap((i) => bar([0, 0, h * 0.5], ring(i * 1.257 + 0.4, r * 2.1), r * 0.5, 2, 0, 6)),
      ], ramp),
      disc(0.86, 0.6, 0xcaa275),
      disc(0.6, 1.2, 0xe8cd8a),
      disc(0.38, 1.8, 0xb1855a),
      disc(0.17, 2.4, 0xddbe7f),
    ],
  };
}

const leafy = (at: Vec3, r: number, up: number, ramp: Ramp, leaf = 11, lift = 0): Mass => ({ at, r: [r, r, up], ramp, leaf, lift });

function youngTree(): Piece {
  return {
    solids: [wood([...bar([0, 0, 0], [0, 0, 40], 6, 4, 0, 8), ...[0, 1, 2, 3].flatMap((i) => bar([0, 0, 8], ring(i * 1.57 + 0.4, 12), 3, 1, 0, 5))])],
    masses: [leafy([0, 0, 52], 22, 20, oak), leafy([13, -5, 42], 14, 12, oak), leafy([-12, 8, 45], 13, 12, oak), leafy([0, 0, 68], 12, 11, oak)],
    centre: [0, 0, 52],
    radius: 30,
  };
}

function youngPine(): Piece {
  return {
    solids: [wood(bar([0, 0, 0], [0, 0, 30], 5.5, 4, 0, 8))],
    masses: [[27, 16, 38], [22, 37, 36], [17, 58, 32], [12, 76, 31]].map(([r, z, h]): Mass => ({ at: [0, 0, z], r: [r, r, h], cone: true, ramp: pine, leaf: 10, long: 1.8 })),
    centre: [0, 0, 60],
    radius: 55,
  };
}

/** A few leaves on short stems round their places. */
const sprigs = (spots: [number, number, number][]): Blade[] =>
  spots.flatMap(([x, y, h], i) => [0, 1, 2].map((k) => arch([x, y, 0], i * 1.9 + k * 2.1, h * 0.7, h * (k ? 0.75 : 1), YOUNG_LEAF)));

const youngBush = (): Piece => ({
  masses: [leafy([-4, 2, 11], 13, 12, oak, 9, 0.06), leafy([10, -7, 8], 9, 9, oak, 9, 0.06)],
  blades: sprigs([[-15, 12, 17], [14, 9, 15], [1, -16, 16]]),
  centre: [0, 0, 10],
  radius: 20,
});

/** What was cut: short dry and green stalks with their pale ends. */
function cut(): Piece {
  const spots: [number, number][] = [[0, 0], [21, 6], [-19, 13], [5, -21], [-16, -15], [11, 21]];
  return {
    blades: spots.flatMap(([x, y], i) =>
      [-1, 0, 1].map((k): Blade => ({ pts: [[x, y, 0], [x + k * 7, y - k * 6, k ? 9 : 14]], wide: k ? 4 : 8, tip: 4, ramp: i % 2 ? [0x806429, 0xd2b16c] : [0x35592f, 0x99c75b] }))
    ),
  };
}

const youngRock = (): Piece => ({
  solids: [
    { faces: stone([-2, 3, 0], [18, 16, 12], 11, 7), ramp: STONE, look: "stone", moss, share: 0.5 },
    { faces: stone([17, -13, 0], [9, 8, 6], 4), ramp: STONE, look: "stone" },
    { faces: stone([-16, -13, 0], [6, 6, 4], 7), ramp: STONE, look: "stone" },
  ],
});

/** A field on its tile (90.5 px of side): 5 furrows that go on from a tile to the next, then what grows on them. */
function field(stage: FieldStage): Piece {
  const SOIL = [0x433b31, 0x513c31, 0x6b4c30], RIDGE = [0x5b3f29, 0x71563a, 0x936a44];
  const solids: Solid[] = [plain(box([0, 0, 1], [90.5, 90.5, 2], 0), SOIL)], blades: Blade[] = [];
  for (let j = -2; j <= 2; j++) {
    const y = j * 18.1;
    solids.push(plain(box([0, y, 3], [90.5, 8, 2.6], 0), RIDGE));
    for (let i = 0; i < 7; i++) {
      const odd = (i + j) & 1, at: Vec3 = [(i - 3) * 12.93, y + odd * 1.5, 4];
      const up = (h: number, dx: number, ramp: Ramp, wide = 4): Blade => ({ pts: [at, add(at, [dx, -dx, h])], wide, ramp });
      if (stage === "sprout" && i & 1) blades.push(up(7, -4, [0x73a045, 0x99c75b]), up(7, 4, [0x73a045, 0x99c75b]));
      if (stage === "green") blades.push(up(11, -5, [0x35592f, 0x73a045, 0x99c75b]), up(13 + odd * 3, 0, [0x41683d, 0x85b74f, 0x99c75b]), up(9, 5, [0x35592f, 0x73a045, 0x92c257]));
      if (stage === "ripe") {
        const h = 19 + odd * 4;
        blades.push(up(h, -4, [0x806429, 0xb18831]), up(h, 0, [0x9d7d38, 0xddac38]));
        blades.push({ pts: [add(at, [0, 0, h]), add(at, [1, -1, h + 9])], wide: 4, tip: 4, ramp: [0xddac38, 0xf8c959, 0xfddd66] });
      }
      if (stage === "stubble") blades.push(up(5, -3, [0x9d7d38, 0xd2b16c]), up(6, 3, [0x9d7d38, 0xe8cd8a]));
    }
  }
  return { solids, blades };
}

export const NATURE_PIECES: Record<string, () => Piece> = {
  vox_stump: () => stump(bark, 16, 20),
  vox_stump_pine: () => stump([0x312926, 0x412d1f, 0x5b3f29, 0x82442e], 13, 17),
  vox_young_tree: youngTree,
  vox_young_pine: youngPine,
  vox_young_bush: youngBush,
  vox_cut: cut,
  vox_young_rock: youngRock,
  ...Object.fromEntries(FIELD_STAGES.map((s) => [`vox_field_${s}`, () => field(s)])),
};

export const NATURE: Record<string, () => Poly[]> = Object.fromEntries(Object.entries(NATURE_PIECES).map(([label, draw]) => [label, () => solidsOf(draw())]));

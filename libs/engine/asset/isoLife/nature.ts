/**
 * What the land of the game shows in iso: most resources are labels of the
 * sheets VoxTree, VoxRock and VoxFlower already (the harvest rules name them,
 * the three levels of an ore too). This adds the table of the rest and draws
 * it: stumps, young plants, the stages of a field. Pure.
 */
import type { Vec3 } from "../voxelEnv/types.ts";
import { add, ball, bar, box, type Poly } from "./solid.ts";

export const NATURE_GROUP = "life_nature";

/** The stages of game/crops.ts, which this module may not import (a test compares them). */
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

const WOOD = 0xb5603e, CUT = 0xf0c98a, LEAF = 0x25c29c, DARK_LEAF = 0x1c9a86, GREEN = 0x5fbf3c, SOIL = 0x9a6236, STRAW = 0xf2c544;

function stump(bark: number): Poly[] {
  const roots = [0, 1, 2, 3].flatMap((i) => {
    const a = i * 1.7 + 0.4;
    return bar([0, 0, 6], [Math.cos(a) * 17, Math.sin(a) * 17, 0], 5, 2, bark);
  });
  return [...bar([0, 0, 0], [0, 0, 14], 11, 9, bark, 8), ...bar([0, 0, 14], [0, 0, 15.5], 8, 8, CUT, 8), ...bar([0, 0, 15.5], [0, 0, 16], 3.5, 3.5, 0xc98e55, 8), ...roots];
}

const tuft = (at: Vec3, h: number, color: number, r = 2.6): Poly[] =>
  [-1, 0, 1].flatMap((i) => bar(at, add(at, [i * h * 0.22, -i * h * 0.16, h * (i ? 0.8 : 1)]), r, 0.4, color, 4));

/** A field on its tile (90.5 px of side): furrows, then what grows in them. */
function field(stage: FieldStage): Poly[] {
  const out: Poly[] = [...box([0, 0, 1], [90, 90, 2], SOIL)];
  for (let j = -2; j <= 2; j++) out.push(...box([0, j * 17, 3], [86, 7, 2.6], 0xb87a44));
  for (let j = -2; j <= 2; j++) {
    for (let i = -3; i <= 3; i++) {
      const at: Vec3 = [i * 12, j * 17 + ((i + j) & 1), 3.5];
      if (stage === "sprout" && i & 1) out.push(...tuft(at, 6, GREEN, 1.8));
      if (stage === "green") out.push(...tuft(at, 13, GREEN));
      if (stage === "ripe") out.push(...tuft(at, 18, 0xd9a82e), ...ball(add(at, [0, 0, 18]), [3.4, 3.4, 5], STRAW, 0));
      if (stage === "stubble") out.push(...tuft(at, 5, STRAW, 1.6));
    }
  }
  return out;
}

export const NATURE: Record<string, () => Poly[]> = {
  vox_stump: () => stump(WOOD),
  vox_stump_pine: () => stump(0x8a4a34),
  vox_young_tree: () => [...bar([0, 0, 0], [0, 0, 24], 3, 2.2, WOOD, 5), ...ball([0, 0, 33], [13, 13, 15], LEAF, 0), ...ball([5, -7, 24], 7, DARK_LEAF, 0)],
  vox_young_pine: () => [...bar([0, 0, 0], [0, 0, 12], 3, 2.6, WOOD, 5), ...bar([0, 0, 10], [0, 0, 30], 15, 3, DARK_LEAF, 7), ...bar([0, 0, 24], [0, 0, 44], 10, 0.5, LEAF, 7)],
  vox_young_bush: () => [[0, 0], [11, 6], [-8, 9], [4, -11]].flatMap(([x, y], i) => tuft([x, y, 0], 15 - i * 1.5, i & 1 ? LEAF : GREEN, 3.4)),
  vox_cut: () => [[0, 0], [12, 4], [-10, 8], [3, -12], [-9, -8]].flatMap(([x, y]) => tuft([x, y, 0], 6, DARK_LEAF, 2.4)),
  vox_young_rock: () => [...ball([0, 0, 3], [11, 10, 7], 0x9aa3b4, 0), ...ball([10, -8, 1], [6, 6, 4], 0x7d8698, 0)],
  ...Object.fromEntries(FIELD_STAGES.map((s) => [`vox_field_${s}`, () => field(s)])),
};

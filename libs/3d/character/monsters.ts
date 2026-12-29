/**
 * The monsters of the dungeons, two a dungeon (dungeonCatalogue.ts), on the rig of every other character: all the
 * animations work. Each has a body of its own: limbs of other lengths (`arms`, `legs`), blocks of the base resized or
 * hidden (`shape`, `move`), and free blocks (`blocks`), see SpeciesDef. Units: a human is 17 high, +z is the front.
 */
import type { AddedBlock, Block, SpeciesDef } from "./species.ts";
import type { Vec3 } from "./types.ts";

type Shape = Record<string, Block | null>;
type Limb = { shape: Shape; move: Record<string, Vec3> };

/** No hair, mouth, shoulder pads, cuffs nor thumbs: what makes every figure look like the astronaut. */
const BARE: Shape = Object.fromEntries(
  ["head.1", "head.2", "head.3", "head.6", "sh.1", "sh.2", "sh.3", "sh.4", "el.1", "el.2", "wr.1", "wr.2"].map((k) => [k, null]),
);

/** Arms hung at `x`, `y` of the chest; `side`: one arm only. */
export function arms(x: number, y: number, thick: number, upper: number, fore: number, hand: [number, number, number], side: "" | "L" | "R" = ""): Limb {
  const s = side === "L" ? -1 : 1;
  return {
    shape: {
      [`sh${side}.0`]: [thick, upper + 0.4, thick, 0, -upper / 2 + 0.2, 0],
      [`el${side}.0`]: [thick * 0.92, fore, thick * 0.92, 0, -fore / 2, 0],
      [`wr${side}.0`]: [...hand, 0, -hand[1] / 2, 0],
    },
    move: { [`clav${side}`]: [(x - 1.6) * s, y, 0], [`el${side}`]: [0, -upper, 0], [`wr${side}`]: [0, -fore, 0] },
  };
}

/** Legs at `x` of the hips, which are set at the height the legs give: the soles stay on the ground. */
export function legs(x: number, thick: number, thigh: number, shin: number, foot: number): Limb {
  return {
    shape: {
      "hp.0": [thick, thigh, thick, 0, -thigh / 2, 0],
      "kn.0": [thick * 0.9, shin, thick * 0.9, 0, -shin / 2, 0],
      "an.0": [foot, 1.6, foot * 0.85, 0, -0.6, -0.3],
      "toe.0": [foot, 1.2, 1.4, 0, -0.2, 0.7],
    },
    move: { hips: [0, thigh + shin + 1.4, 0], hp: [x, 0, 0], kn: [0, -thigh, 0], an: [0, -shin, 0] },
  };
}

export const NO_LEGS: Shape = { "hp.0": null, "kn.0": null, "an.0": null, "toe.0": null };

/** An upright ring of `n` blocks round (0, y), without those of `gone`. */
export const ring = (joint: string, role: string, r: number, n: number, gone: number[], y: number, z: number, thick: number): AddedBlock[] =>
  Array.from({ length: n }, (_, i) => i).filter((i) => !gone.includes(i)).map((i) => {
    const a = (i / n) * Math.PI * 2;
    return [joint, role, 2 * r * Math.tan(Math.PI / n) + 0.15, thick, thick, r * Math.sin(a), y + r * Math.cos(a), z, [0, 0, -(i / n) * 360]];
  });

export function monster(dungeon: string, round: number, palette: Record<string, string>, limbs: Limb[], shape: Shape, move: Record<string, Vec3>, blocks: AddedBlock[]): SpeciesDef {
  return {
    kind: "monster", dungeon, round, palette, blocks, hideHair: true, hidePack: true,
    shape: Object.assign({}, BARE, ...limbs.map((l) => l.shape), shape),
    move: Object.assign({}, ...limbs.map((l) => l.move), move),
  };
}

export const MONSTERS: Record<string, SpeciesDef> = {
  // ── Les Tertres des Premiers ──
  /** Tall and starved: a stag's skull, bare ribs and spine, a cloak of moss. */
  "Barrow Wight": monster("barrows", 0.15, {
    skin: "#ece3c8", orange: "#38332c", belly: "#38332c", grey: "#4a3d31", sleeve: "#d9cfb0", glove: "#ece3c8", dark: "#2c261f",
    eye: "#8dff7a", bone: "#ece3c8", shell: "#6f8440", shellD: "#4f6230", nose: "#1c1814", muzzle: "#dcd1b0", cloth: "#5b4a38",
  }, [arms(3, 2.7, 1.1, 4, 3.6, [1.2, 1, 1.3]), legs(1.1, 1.3, 4, 3.2, 1.9)], {
    "hips.0": [3.6, 1.4, 2.2, 0, 0.1, 0], "waist.0": [1.2, 2, 1.2, 0, 0.8, -0.3], "chest.0": null, "chest.1": [4, 3.2, 2.2, 0, 1.7, -0.1],
    "neck.0": [1.1, 1.8, 1.1, 0, 0.2, 0], "head.0": [3.4, 3, 3.6, 0, 2.3, 0], "head.4": [0.9, 0.9, 0.3, -1.05, 2.7, 1.95], "head.5": [0.9, 0.9, 0.3, 1.05, 2.7, 1.95],
  }, { neck: [0, 3.3, 0.9] }, [
    ...[0.5, 1.4, 2.3].map((y): AddedBlock => ["chest", "bone", 4.3 - (2.3 - y) * 0.3, 0.4, 2.6, 0, y, 0.1]),
    ["chest", "bone", 0.6, 2.8, 0.3, 0, 1.5, 1.45],
    ["2head", "nose", 1.4, 1.4, 0.2, 1.05, 2.7, 1.8],
    ["head", "muzzle", 2, 1.7, 2.6, 0, 1.4, 2.9], ["head", "muzzle", 1.4, 1.2, 1.4, 0, 1.2, 4.7], ["head", "nose", 0.9, 0.7, 0.3, 0, 1.5, 5.4],
    ["2head", "bone", 0.65, 3, 0.65, 2.1, 4.8, -0.6, [-10, 0, -35]], ["2head", "bone", 0.6, 4.2, 0.6, 3.6, 7.6, -0.9, [0, 0, -12]],
    ["2head", "bone", 0.5, 2.4, 0.5, 2.7, 7.2, -0.4, [15, 0, 40]], ["2head", "bone", 0.5, 2.2, 0.5, 5, 8, -0.9, [0, 0, -55]], ["2head", "bone", 0.5, 2, 0.5, 3.2, 10, -0.9, [0, 0, 35]],
    ["chest", "shell", 6.4, 1.3, 3.8, 0, 3.4, -0.5], ["2chest", "shellD", 1.8, 1.6, 3.4, 2.9, 2.6, -0.6, [0, 0, -20]],
    ["chest", "shell", 5.4, 4.6, 0.5, 0, 0.9, -1.9], ["chest", "shellD", 1.6, 5.4, 0.45, -1.9, -3.4, -1.95], ["chest", "shell", 1.5, 3.4, 0.45, 0, -2.6, -1.95], ["chest", "shellD", 1.6, 6.6, 0.45, 1.8, -4, -1.95],
    ["hips", "cloth", 2, 3.6, 0.35, 0, -1.6, 1.2],
    ["wr", "bone", 0.4, 1.8, 0.4, 0.5, -1.6, 0.4], ["wr", "bone", 0.4, 2, 0.4, 0, -1.7, 0.5], ["wr", "bone", 0.4, 1.8, 0.4, -0.5, -1.6, 0.4],
  ]),

  /** A hill that woke up: the head in front of a turf hump with its dolmen, the knuckles on the ground. */
  "Mound Troll": monster("barrows", 0.2, {
    skin: "#8d9a86", orange: "#7b8874", belly: "#8d9a86", grey: "#5b4a3a", sleeve: "#7b8874", glove: "#6b7765", dark: "#4d5648",
    eye: "#ffd23f", bone: "#ece3c8", shell: "#7f9a45", shellD: "#5f7a35", metal: "#8b8d88", nose: "#6b7765", mouth: "#33291f", prop: "#5b4a3a",
  }, [arms(6, 3.2, 2.9, 4, 3.6, [3.6, 2.6, 3.6]), legs(2.3, 3.2, 1.8, 1.2, 3.4)], {
    "hips.0": [7.4, 2.2, 5, 0, 0.2, 0], "waist.0": [8, 2, 5.6, 0, 0.8, 0.3], "chest.0": null, "chest.1": [9, 4.8, 5.8, 0, 2.2, -0.2], "neck.0": null,
    "head.0": [4, 3.2, 3.2, 0, 1.5, 0], "head.4": [0.7, 0.7, 0.3, -1.1, 1.9, 1.65], "head.5": [0.7, 0.7, 0.3, 1.1, 1.9, 1.65],
  }, { neck: [0, 1.5, 3.6] }, [
    ["head", "skin", 4.6, 1, 1, 0, 2.8, 1.4], ["head", "nose", 1.5, 1.9, 1.6, 0, 1.2, 2.2], ["head", "skin", 4.8, 1.3, 3.4, 0, -0.3, 0.6], ["head", "mouth", 3.4, 0.4, 0.3, 0, 0.35, 1.7],
    ["2head", "bone", 0.7, 1.8, 0.7, 1.6, 0.9, 2.3, [0, 0, -10]], ["2head", "skin", 1.8, 1, 0.5, 2.7, 1.8, -0.2, [0, 0, 20]],
    ["chest", "shellD", 9.8, 1.6, 7, 0, 4.7, -1], ["chest", "shell", 8.6, 1.4, 6, 0, 6, -1.3], ["chest", "shellD", 6.4, 1.2, 4.6, 0, 7.2, -1.5], ["chest", "shell", 9.4, 4.6, 1.2, 0, 2.2, -3.6],
    ["chest", "prop", 8.6, 2, 1, 0, -0.8, -3.3],
    ["chest", "metal", 1.9, 2.6, 2.4, -2, 8.9, -1.2, [0, 12, -5]], ["chest", "metal", 1.6, 2.2, 2.2, 2.1, 8.8, -1.6, [0, -15, 6]], ["chest", "metal", 1.8, 2.2, 1.2, 0.1, 8.8, -3], ["chest", "metal", 7.2, 1.5, 4.2, 0.2, 10.7, -1.6, [4, 8, -6]], ["chest", "shell", 3.6, 0.5, 2.6, -0.8, 11.6, -1.7, [4, 8, -6]],
    ["2chest", "shell", 0.4, 1.2, 0.4, 3.4, 7.2, 0.6], ["chest", "shell", 0.4, 1.5, 0.4, -2.6, 7.4, 1], ["chest", "eye", 0.6, 0.6, 0.6, 2.7, 7, 1.1], ["chest", "bone", 0.6, 0.6, 0.6, -3.6, 6.9, 0.7],
    ["sh", "shell", 3.5, 1.2, 3.5, 0.1, 0.5, 0], ["el", "shellD", 3, 1.4, 3, 0, -1, 0],
    ["hips", "prop", 4.4, 3, 0.4, 0, -0.8, 2.8],
  ]),

  // ── Le Camp des sables ──
  /** Low and wide, six legs out, the sting over the head. */
  "Dune Scorpion": monster("camp", 0.15, {
    skin: "#a8442f", orange: "#a8442f", belly: "#e0a055", grey: "#8a3524", sleeve: "#c4573a", glove: "#c4573a", dark: "#4a2018",
    eye: "#ffe45c", shell: "#c4573a", shellD: "#7a2c1e", tail: "#c4573a", tailB: "#e0a055", nose: "#2a1512", bone: "#f4ead0", metal: "#2a1512",
  }, [arms(4.8, 1.8, 1.5, 1.8, 1.6, [2.2, 1.8, 2.2]), legs(2, 1.6, 1.5, 1.2, 1.7)], {
    "hips.0": [6, 2, 5, 0, 0.2, -0.6], "waist.0": [6.6, 1.6, 5.4, 0, 0.6, -0.2], "chest.0": null, "chest.1": [7, 2.2, 5, 0, 1.4, 0.3], "neck.0": null,
    "head.0": [5, 2, 3, 0, 0.8, 0], "head.4": [0.8, 0.8, 0.3, -0.8, 1.3, 1.55], "head.5": [0.8, 0.8, 0.3, 0.8, 1.3, 1.55],
  }, { chest: [0, 1, 0], neck: [0, 1, 3], tail1: [0, 1.2, -3], tail2: [0, 3.7, -3], tail3: [0, 5, 0.6] }, [
    ["2head", "eye", 0.45, 0.45, 0.3, 1.9, 1.4, 1.5], ["2head", "nose", 0.9, 1.3, 1.2, 0.8, -0.4, 1.7, [20, 0, 12]],
    ["chest", "shellD", 7.4, 0.7, 2, 0, 2.7, 1.2], ["chest", "shell", 7.2, 0.7, 1.9, 0, 2.8, -0.7], ["hips", "shellD", 6.6, 0.7, 2, 0, 1.6, -2], ["hips", "shell", 5.6, 1.6, 1.4, 0, 0.5, -3.4],
    ...[[1.4, 25], [-0.6, 0], [-2.6, -25]].flatMap(([z, turn]): AddedBlock[] => [
      ["2hips", "shell", 3.6, 0.8, 0.8, 4.4, 1, z, [0, -turn, 25]], ["2hips", "shellD", 0.7, 4.6, 0.7, 6.3, -0.7, z + turn / 20, [0, 0, 15]],
    ]),
    // the pincers: a palm and two claws
    ["wr", "shell", 3, 2.4, 2.6, 0.2, -1.4, 0.4], ["wr", "shellD", 1.1, 2.8, 1.7, 1.4, -3.5, 0.5, [0, 0, 8]], ["wr", "shellD", 0.8, 2.2, 1.3, -0.7, -3.3, 0.5, [0, 0, -10]],
    ["tail1", "tail", 3, 2.4, 2.8, 0, 0.3, -1.2, [20, 0, 0]], ["tail1", "tailB", 2.6, 2.6, 2.4, 0, 2, -2.8, [40, 0, 0]],
    ["tail2", "tail", 2.4, 2.8, 2.4, 0, 1, 0], ["tail2", "tailB", 2.1, 2.6, 2.1, 0, 3.5, 0.2, [12, 0, 0]],
    ["tail3", "tail", 2.1, 2, 2.8, 0, 0.7, 0.9, [-25, 0, 0]], ["tail3", "shellD", 2.6, 2.4, 2.6, 0, 1.2, 3.2], ["tail3", "metal", 0.9, 2.6, 0.9, 0, -0.5, 4.8, [-25, 0, 0]],
  ]),

  /** Bent forward, all shoulders and jaw, a crest down the back. */
  "Bone Hyena": monster("camp", 0.2, {
    skin: "#d8b273", orange: "#d8b273", belly: "#ecd3a0", grey: "#c79c5c", sleeve: "#d8b273", glove: "#5b3d28", dark: "#5b3d28",
    eye: "#ff5a36", bone: "#f4ecd6", nose: "#2a1c16", hair: "#5b3d28", cloth: "#b03a2e", earIn: "#e8a48a", tail: "#5b3d28", mouth: "#8a2f2a", metal: "#a7adb6",
  }, [arms(3.9, 2.6, 1.8, 3.8, 3.2, [2.1, 1.4, 2.4]), legs(1.4, 2, 2.6, 2.4, 2)], {
    "hips.0": [4, 2, 3.2, 0, 0.2, 0], "waist.0": [4.2, 2, 3.2, 0, 0.7, 0.6], "chest.0": [5, 1.4, 3.8, 0, 0.3, 0], "chest.1": [6.2, 3.2, 4.4, 0, 2, 0],
    "neck.0": [2.8, 2.4, 3, 0, 0.6, -0.8], "head.0": [3.8, 3.2, 3.4, 0, 1.6, 0], "head.4": [0.8, 0.6, 0.3, -1.1, 2.3, 1.85], "head.5": [0.8, 0.6, 0.3, 1.1, 2.3, 1.85],
  }, { chest: [0, 1.6, 1.2], neck: [0, 2.2, 2.8], tail1: [0, 0.8, -1.6] }, [
    // the skull worn as a mask, the jaw under it
    ["head", "bone", 4.1, 1.4, 2.4, 0, 3, 0.6], ["head", "bone", 2.4, 1.5, 3.8, 0, 1.6, 3.2], ["head", "nose", 1.2, 0.8, 0.5, 0, 2, 5.2],
    ["head", "mouth", 2, 0.5, 3.2, 0, 0.7, 2.9], ["head", "skin", 2.2, 0.7, 3.4, 0, -0.1, 2.8, [12, 0, 0]],
    ...[1.9, 3, 4.1].map((z): AddedBlock => ["2head", "bone", 0.4, 0.8, 0.4, 0.95, 0.6, z]), ["2head", "nose", 1.2, 1, 0.2, 1.1, 2.3, 1.75],
    ["2head", "hair", 2, 2.2, 0.7, 2, 4.2, -0.7, [0, 0, -25]], ["2head", "earIn", 1.1, 1.3, 0.3, 2, 4.1, -0.3, [0, 0, -25]],
    ...[[3.6, 1.4, 1.8], [4.6, -0.2, 2.6], [4.2, -1.8, 2.4], [2.4, -2.7, 2]].map(([y, z, h]): AddedBlock => ["chest", "hair", 0.9, h, 1.4, 0, y, z, [-35, 0, 0]]),
    ["2chest", "hair", 0.9, 0.9, 0.2, 1.8, 2.4, -2.25], ["2chest", "hair", 0.2, 0.9, 0.9, 3.15, 2.6, -1], ["2chest", "hair", 0.7, 0.7, 0.2, 1, 1, -2.25],
    ["chest", "cloth", 5, 1.2, 3.6, 0, 3.4, 1.2], ["chest", "cloth", 1.8, 2.6, 0.4, 0.8, 1.8, 2.4, [0, 0, 10]],
    ["hips", "cloth", 4.4, 0.7, 3.6, 0, 1, 0], ["hips", "bone", 1.4, 1.4, 1, -2, 0.2, 1.6], ["hips", "nose", 0.9, 0.3, 0.2, -2, 0.3, 2.15],
    ["el", "cloth", 2, 1.6, 2, 0, -2, 0], ["wr", "bone", 0.4, 1, 0.5, 0.6, -1.7, 0.8], ["wr", "bone", 0.4, 1, 0.5, -0.4, -1.7, 0.8],
    ["tail1", "tail", 1.1, 1.1, 2.4, 0, 0, -1, [-25, 0, 0]], ["tail2", "tail", 1.7, 1.7, 2, 0, -0.8, 0.4, [-25, 0, 0]],
  ]),

  // ── La Nécropole engloutie ──
  /** Straight and tall under a high crown, a crook in hand, the bandages coming off. */
  "Drowned Pharaoh": monster("necropolis", 0.08, {
    skin: "#7fa89a", orange: "#e8dfc6", belly: "#d8ccae", grey: "#e8dfc6", sleeve: "#d8ccae", glove: "#7fa89a", dark: "#c9bc98",
    eye: "#5cf0d8", hat: "#2f5a9a", metal: "#e3b13f", cloth: "#f4ecd8", accent: "#2f5a9a", shell: "#4f7a5a", trim: "#b8ab88", prop: "#e3b13f",
  }, [arms(3.4, 2.4, 1.4, 3.2, 2.8, [1.4, 1.4, 1.5]), legs(1.2, 1.9, 3.4, 2.4, 2)], {
    "hips.0": [4.2, 1.8, 2.6, 0, 0.2, 0], "waist.0": [3.6, 1.8, 2.4, 0, 0.8, 0], "chest.0": [4.2, 0.6, 2.6, 0, 0.3, 0], "chest.1": [5, 2.6, 2.8, 0, 1.9, 0],
    "neck.0": [1.4, 1, 1.4, 0, 0.2, 0], "head.0": [3.4, 3.8, 3.4, 0, 2.2, 0], "head.4": [0.9, 0.5, 0.3, -0.85, 2.5, 1.75], "head.5": [0.9, 0.5, 0.3, 0.85, 2.5, 1.75],
  }, {}, [
    // the striped headcloth, wide at the neck, then the two crowns
    ["head", "hat", 4.4, 1.2, 4, 0, 4, -0.2], ["head", "metal", 4.5, 0.5, 4.1, 0, 3.4, -0.2],
    ["2head", "hat", 1.2, 1, 3.6, 2.3, 2.7, -0.3], ["2head", "metal", 1.5, 0.6, 3.5, 2.5, 1.9, -0.3], ["2head", "hat", 1.9, 1, 3.4, 2.7, 1.1, -0.3], ["2head", "metal", 2.1, 0.6, 3.2, 2.8, 0.3, -0.3],
    ["2head", "hat", 1.1, 2.4, 0.6, 1.9, -1, 1.5], ["2head", "metal", 1.15, 0.5, 0.65, 1.9, -1, 1.5], ["head", "hat", 4.6, 4.2, 0.8, 0, 2, -2.1], ["head", "metal", 1.2, 3.4, 1.2, 0, -0.9, -2.2],
    ["head", "cloth", 3.4, 3, 3.2, 0, 5.8, -0.4, [-8, 0, 0]], ["head", "cloth", 2.6, 2, 2.4, 0, 7.8, -0.7, [-8, 0, 0]], ["head", "cloth", 1.3, 1, 1.3, 0, 9.1, -0.9], ["head", "metal", 1.8, 1.2, 1.8, 0, 9.9, -0.9],
    ["head", "metal", 0.6, 2, 0.6, 0, 4.6, 2.1], ["head", "eye", 0.7, 0.6, 0.4, 0, 5.3, 2.4],
    ["head", "hat", 0.8, 2.2, 0.8, 0, -0.5, 1.6], ["head", "metal", 0.9, 0.4, 0.9, 0, -1.4, 1.7],
    ["chest", "metal", 5.6, 0.6, 3.6, 0, 3, 0], ["chest", "accent", 5.3, 0.6, 3.3, 0, 2.4, 0], ["chest", "metal", 5.1, 0.4, 3.1, 0, 1.9, 0], ["chest", "eye", 1, 1, 0.3, 0, 1.4, 1.5],
    ["chest", "trim", 4.4, 0.25, 2.75, 0, 0.4, 0], ["waist", "trim", 3.8, 0.25, 2.6, 0, 0.7, 0, [0, 0, 8]], ["hp", "trim", 2.05, 0.25, 2.05, 0, -2.6, 0, [0, 0, 10]], ["kn", "trim", 1.9, 0.25, 1.9, 0, -1, 0, [0, 0, -10]],
    ["hips", "metal", 4.6, 0.7, 3, 0, 0.9, 0], ["hips", "accent", 1.6, 4.4, 0.4, 0, -1.6, 1.6], ["hips", "metal", 1.7, 0.4, 0.45, 0, -3.8, 1.6], ["hips", "cloth", 4.5, 2.4, 2.9, 0, -0.6, 0],
    ["sh", "metal", 1.7, 0.6, 1.7, 0, -2.2, 0], ["el", "metal", 1.6, 0.6, 1.6, 0, -2.2, 0], ["elR", "cloth", 0.3, 3.6, 0.9, 0.7, -2.6, -0.5], ["shL", "cloth", 0.3, 3, 0.8, -0.8, -2.6, -0.4],
    ["chest", "shell", 0.7, 3.4, 0.4, -1.8, 1.6, 1.8, [0, 0, 10]], ["2head", "shell", 0.5, 2.6, 0.4, 3.2, 0.2, 1],
    ["wrL", "prop", 0.5, 11, 0.5, 0, 1.4, 1.1], ["wrL", "accent", 0.6, 1, 0.6, 0, 4.6, 1.1], ["wrL", "prop", 0.5, 0.5, 2.2, 0, 7.1, 1.9], ["wrL", "prop", 0.5, 1.6, 0.5, 0, 6.4, 2.9],
  ]),

  /** A beetle on its hind legs: all wing case, four arms, the horn. */
  "Scarab Guard": monster("necropolis", 0.35, {
    skin: "#1f6f78", orange: "#e3b13f", belly: "#c08f2c", grey: "#35394a", sleeve: "#35394a", glove: "#e3b13f", dark: "#22263a",
    eye: "#ff8a3a", shell: "#1f8a8a", shellD: "#176066", metal: "#e3b13f", accent: "#2f5a9a", hat: "#35394a",
  }, [arms(4.5, 2.8, 1.4, 2.4, 2.4, [1.7, 1.3, 1.9]), legs(2, 1.7, 1.6, 1.6, 2)], {
    "hips.0": [5.4, 2.2, 4, 0, 0.2, 0], "waist.0": [6.4, 2, 4.6, 0, 0.8, 0], "chest.0": [6.8, 1, 4.8, 0, 0.3, 0], "chest.1": [6.8, 2.8, 4.6, 0, 1.9, 0], "neck.0": null,
    "head.0": [4, 2.6, 3, 0, 1.2, 0], "head.4": [1, 1, 0.8, -1.7, 1.4, 1.2], "head.5": [1, 1, 0.8, 1.7, 1.4, 1.2],
  }, { neck: [0, 2.6, 2.2] }, [
    // the horn, one long curve ending in a fork
    ["head", "metal", 1.4, 1.4, 2.4, 0, 2, 2.4, [-20, 0, 0]], ["head", "metal", 1.2, 3, 1.2, 0, 3.8, 3.7, [20, 0, 0]], ["head", "metal", 1, 2.8, 1, 0, 6.2, 3.8, [-15, 0, 0]], ["2head", "metal", 0.7, 1.8, 0.7, 0.8, 8, 3.4, [-15, 0, -35]],
    ["2head", "hat", 0.6, 0.6, 1.6, 0.8, 0.1, 2], ["head", "shellD", 4.8, 0.9, 3.2, 0, 2.7, -0.3],
    // the wing cases, a dome in three steps, split down the middle
    ["2chest", "shell", 4, 8, 2.4, 2.1, 0.4, -3.2, [0, 0, 3]], ["2chest", "shell", 3.2, 6.6, 1.6, 1.8, 0.4, -4.9, [0, 0, 3]], ["2chest", "shellD", 2.2, 4.6, 0.9, 1.5, 0.4, -5.9],
    ["chest", "metal", 0.5, 8.4, 3.4, 0, 0.4, -3.7], ["2chest", "metal", 0.5, 7.6, 2.8, 4.2, 0.4, -3, [0, 0, 3]], ["chest", "metal", 8, 1, 3.2, 0, 4.5, -2.7], ["chest", "shellD", 7, 1.2, 4.4, 0, 3.9, -0.4],
    ["2chest", "accent", 1, 1, 0.3, 1.8, 1.6, -6.4],
    ["chest", "accent", 2, 2, 0.4, 0, 1.9, 2.4, [0, 0, 45]], ["waist", "metal", 6.6, 0.3, 4.8, 0, 0.3, 0], ["waist", "metal", 6.6, 0.3, 4.8, 0, 1.3, 0],
    // the second pair of arms, folded
    ["2waist", "hat", 2.4, 0.9, 0.9, 4, 0.6, 1.2, [0, -20, -25]], ["2waist", "hat", 0.8, 0.8, 3, 4.7, -0.1, 2.8, [0, -25, 0]], ["2waist", "metal", 0.7, 0.7, 1.2, 4, -0.1, 4.6, [0, -25, 0]],
    ["sh", "metal", 2, 1, 2, 0, 0.3, 0], ["el", "metal", 0.5, 2, 0.5, 0.8, -1, 0, [0, 0, -15]], ["wr", "metal", 0.6, 1.6, 0.6, 0.6, -1.6, 0.4], ["wr", "metal", 0.6, 1.6, 0.6, -0.5, -1.6, 0.4],
  ]),

  // ── La Cathédrale noyée ──
  /** The statue of the chapel, off its base: one great wing, a stump, the skirt broken into floating stones. */
  "Broken Angel": monster("cathedral", 0, {
    skin: "#dfe3dc", orange: "#cdd3cc", belly: "#c0c7c1", grey: "#cdd3cc", sleeve: "#dfe3dc", glove: "#dfe3dc", dark: "#8d9894",
    eye: "#5cf0d8", bone: "#eef1ea", cloth: "#b3bcb7", accent: "#5cf0d8", shell: "#56723a", metal: "#e3c46a", hair: "#aab3ae", trim: "#8d9894",
  }, [arms(3.2, 2.5, 1.4, 3, 2.8, [1.3, 1.5, 1.4])], {
    ...NO_LEGS, "hips.0": [4.2, 2, 3, 0, 0.2, 0], "waist.0": [3.6, 1.8, 2.6, 0, 0.8, 0], "chest.0": [4.2, 0.6, 2.8, 0, 0.3, 0], "chest.1": [4.8, 2.6, 3, 0, 1.9, 0],
    "neck.0": [1.4, 1.2, 1.4, 0, 0.2, 0], "head.0": [3.2, 3.6, 3.2, 0, 2.2, 0], "head.4": [0.9, 0.5, 0.3, -0.8, 2.3, 1.65], "head.5": [0.9, 0.5, 0.3, 0.8, 2.3, 1.65],
  }, { hips: [0, 8, 0] }, [
    ["head", "hair", 3.8, 1.2, 3.8, 0, 4, -0.2], ["2head", "hair", 0.7, 3.6, 2.8, 1.8, 2.2, -0.7], ["head", "hair", 3.8, 4.6, 0.9, 0, 1.6, -1.9],
    ["head", "accent", 0.25, 1.6, 0.2, 0.9, 1.1, 1.65], ["head", "accent", 0.25, 1.1, 0.2, -0.7, 1.3, 1.65],
    ...ring("head", "metal", 3, 10, [2, 3], 3.6, -2.8, 0.5),
    // the skirt, then what is left of it
    ["hips", "orange", 4.8, 2.4, 3.6, 0, -1.8, 0], ["hips", "cloth", 1, 4.4, 0.4, 0.9, -1.4, 1.9], ["hips", "bone", 5.4, 1.4, 4, -0.2, -3.5, 0, [0, 8, 4]],
    ["hips", "cloth", 2.2, 1.4, 2, -1.4, -5, 0.6, [10, 25, 15]], ["hips", "orange", 1.6, 1.2, 1.6, 1.4, -5.2, -0.4, [20, 40, -10]], ["hips", "bone", 1.1, 0.9, 1.1, 0.1, -6.6, 0.3, [30, 20, 30]], ["hips", "accent", 1.6, 0.4, 1.6, 0, -4.4, 0],
    ["waist", "metal", 4, 0.6, 3, 0, 0.3, 0], ["chest", "accent", 0.3, 2.4, 0.2, -1.1, 1.8, 1.55, [0, 0, 20]], ["chest", "accent", 0.3, 1.4, 0.2, -0.5, 1.2, 1.55, [0, 0, -35]],
    // the whole wing: an arm, then its feathers, longer and longer
    ["chest", "bone", 5.6, 1.4, 1.1, 3.6, 4.4, -2.4, [0, 0, 40]], ["chest", "bone", 3.6, 1.3, 1, 7, 6.9, -2.4, [0, 0, 15]],
    ...[[2.4, 1.2, 4.2, 4], [3.9, 1.4, 6.2, 8], [5.4, 1.9, 7.8, 12], [6.9, 2.6, 8.6, 17], [8.4, 3.6, 8, 23]].map(([x, y, h, turn], i): AddedBlock => ["chest", i % 2 ? "cloth" : "bone", 1.5, h, 0.6, x, y, -2.4 - i * 0.12, [0, 0, turn]]),
    ["chest", "shell", 1.6, 0.5, 1.3, 3.4, 5.2, -2.4, [0, 0, 40]],
    // the stump
    ["chest", "bone", 2.8, 1.4, 1.1, -2.8, 3.6, -2.4, [0, 0, -35]], ["chest", "trim", 0.8, 1.6, 1.2, -4, 4.5, -2.4, [0, 0, -20]], ["chest", "cloth", 1.3, 2, 0.6, -2.4, 1.8, -2.4, [0, 0, -8]], ["chest", "bone", 1, 1.3, 0.6, -6, 3.2, -2.6, [20, 0, 35]],
    ["sh", "cloth", 2, 1.6, 2, 0, -0.4, 0],
  ]),

  /** A bell of wet cloth, nobody in the hood; a lantern on a long hook. */
  "Marsh Monk": monster("cathedral", 0.12, {
    skin: "#0b0c11", orange: "#3f5247", belly: "#3f5247", grey: "#364740", sleeve: "#364740", glove: "#7fae8a", dark: "#242832",
    eye: "#c6fff2", hat: "#3f5247", cloth: "#2c3a35", shell: "#7fae8a", shellD: "#5f8f70", accent: "#ffd76a", trim: "#963440", prop: "#5a4632", metal: "#242832", bone: "#d9d0b2",
  }, [arms(3.4, 1.8, 2, 2.4, 2.2, [1.4, 1.4, 1.4])], {
    ...NO_LEGS, "hips.0": [6.4, 2.4, 5, 0, 0.2, 0], "waist.0": [6, 1.8, 4.6, 0, 0.8, 0], "chest.0": null, "chest.1": [5.4, 3, 4.4, 0, 1.4, -0.2], "neck.0": null,
    "head.0": [3.8, 4, 3, 0, 1.8, -0.2], "head.4": [0.6, 1.1, 0.3, -0.85, 2.2, 1.4], "head.5": [0.6, 1.1, 0.3, 0.85, 2.2, 1.4],
  }, { hips: [0, 5, 0], neck: [0, 1.8, 1.8] }, [
    ["hips", "orange", 7.4, 2, 5.8, 0, -1.6, 0], ["hips", "hat", 8.6, 1.8, 6.8, 0, -3.2, 0], ["2hips", "cloth", 1.8, 1.2, 7.2, 3, -4.3, 0], ["hips", "cloth", 2.2, 1.2, 7.2, 0, -4.3, 0],
    ["head", "hat", 5.2, 1, 4.6, 0, 4.2, -0.3], ["2head", "hat", 0.8, 4.4, 4.4, 2.3, 1.9, -0.3], ["head", "hat", 5, 4.6, 1, 0, 1.9, -2.2], ["head", "hat", 3.4, 1.2, 3.2, 0, 5.2, -1.2], ["head", "cloth", 2, 1.6, 2, 0, 5.8, -2.8, [-35, 0, 0]], ["head", "cloth", 1.2, 2.4, 1.2, 0, 5.3, -4.3, [-10, 0, 0]],
    ["head", "trim", 5.4, 0.5, 0.5, 0, 4, 2.1],
    // what comes out of the hood
    ...[[-1.4, 3, "shell"], [-0.5, 4.4, "shellD"], [0.5, 3.6, "shell"], [1.4, 4.8, "shellD"]].map(([x, h, role], i): AddedBlock => ["head", role as string, 0.75, h as number, 0.75, x as number, 0.6 - (h as number) / 2, 1.5 + (i % 2) * 0.4, [-8, 0, (x as number) * 4]]),
    ["head", "shell", 0.7, 0.7, 1.4, 1.6, -4.1, 2.8], ["head", "shell", 0.7, 0.7, 1.2, -0.7, -3.7, 2.8],
    ["chest", "cloth", 6.2, 1.2, 5, 0, 3, -0.6], ["chest", "cloth", 5, 2, 3.2, 0, 4, -1.8],
    ["waist", "trim", 6.4, 0.7, 5, 0, 0.2, 0], ["hips", "trim", 1.2, 4, 0.4, -1.6, -1.6, 3.1], ["hips", "bone", 1.1, 1.1, 0.7, 1.6, -0.4, 2.9], ["hips", "bone", 0.8, 0.8, 0.6, 2.3, -1.4, 3.1],
    ["el", "orange", 2.8, 1.6, 2.8, 0, -1.6, 0], ["wr", "shell", 0.4, 1.2, 0.4, 0.4, -1.7, 0.3], ["wr", "shell", 0.4, 1.4, 0.4, -0.3, -1.8, 0.3],
    ["wrL", "prop", 0.6, 15, 0.6, 0, 3.2, 1], ["wrL", "prop", 4, 0.5, 0.5, -1.8, 10.6, 1], ["wrL", "metal", 0.2, 1.4, 0.2, -3.6, 9.8, 1], ["wrL", "metal", 2.3, 0.6, 2.3, -3.6, 9, 1], ["wrL", "accent", 1.8, 2, 1.8, -3.6, 7.8, 1], ["wrL", "metal", 2.3, 0.4, 2.3, -3.6, 6.7, 1],
  ]),

  // ── La Forge du colosse ──
  /** A slide of slag on two short legs, one arm far too big; the fire shows between the rocks. */
  "Slag Golem": monster("foundry", 0, {
    skin: "#3b3336", orange: "#ff6a1a", belly: "#ff6a1a", grey: "#3b3336", sleeve: "#4a4043", glove: "#3b3336", dark: "#2b2628",
    eye: "#ffe08a", accent: "#ff6a1a", bone: "#ffc03a", shell: "#4a4043", shellD: "#2b2628", metal: "#5a4e50", prop: "#8a3f24",
  }, [arms(6, 3.8, 3, 3.4, 3, [5.4, 4.6, 5.4], "L"), arms(5.2, 3.6, 1.8, 3, 2.4, [2.2, 2, 2.2], "R"), legs(2, 2.6, 2, 1.6, 3)], {
    "hips.0": [5.6, 2.2, 4, 0, 0.2, 0], "waist.0": [4.4, 2, 3.4, 0, 0.8, 0], "chest.0": [5.4, 1.4, 4, 0, 0.3, 0], "chest.1": [8, 4.4, 5, 0, 2.6, 0], "neck.0": null,
    "head.0": [3.4, 2.4, 3, 0, 1, 0], "head.4": [1, 0.5, 0.3, -0.8, 1, 1.55], "head.5": [1, 0.5, 0.3, 0.8, 1, 1.55],
  }, { neck: [0, 4.2, 1.8] }, [
    ["head", "metal", 3.9, 0.9, 2, 0, 1.9, 0.9], ["head", "bone", 1.8, 0.35, 0.3, 0, 0.1, 1.55],
    // rocks set round the burning core
    ["chest", "shell", 4.2, 3, 2, -2.2, 3.6, 2.2, [0, 0, 8]], ["chest", "shellD", 3.6, 2.2, 1.6, 2.4, 3.8, 2.3, [0, 0, -10]], ["chest", "metal", 2.4, 1.8, 1.4, 2.9, 1.5, 2.2, [0, 0, 12]], ["chest", "shellD", 2.6, 1.6, 1.4, -2.6, 1.3, 2.2, [0, 0, -8]], ["chest", "bone", 1.1, 1.3, 0.4, 0.2, 2, 2.5, [0, 0, 45]],
    ["chest", "shell", 4.6, 4, 2.4, -2.2, 3, -2.4, [0, 0, -6]], ["chest", "metal", 3.8, 3.4, 2.2, 2.4, 3.2, -2.4, [0, 0, 9]], ["chest", "shellD", 5, 1.6, 1.6, 0, 0.5, -2], ["2chest", "shellD", 1.4, 3.6, 4.2, 4, 2.8, 0, [0, 0, -5]],
    ["chest", "shell", 3.4, 3, 3.2, -3.4, 6, -0.8, [0, 15, 14]], ["chest", "metal", 2, 3.6, 2, -1.2, 6.8, -2, [-15, 0, 10]], ["chest", "shellD", 2.4, 2.2, 2.6, 2.6, 5.7, -1, [0, -20, -12]], ["chest", "accent", 2.4, 0.8, 2.4, 0.6, 5, -1.2],
    ["2waist", "shellD", 1.6, 1.8, 3.8, 2, 0.8, 0, [0, 0, 8]], ["hips", "prop", 6, 0.6, 4.4, 0, 1.2, 0],
    ["shL", "shell", 4.8, 3, 4.6, -0.6, 0.4, 0, [0, 10, 12]], ["shL", "metal", 2.2, 2.6, 2.2, -1.6, 2.4, -0.6, [0, 0, 25]], ["shL", "bone", 3.1, 0.4, 3.1, 0, -2.2, 0],
    ["elL", "shellD", 3.8, 2, 3.8, 0, -1.4, 0, [0, 12, 0]], ["wrL", "accent", 5.5, 0.4, 5.5, 0, -1.5, 0], ["wrL", "accent", 0.4, 3, 5.5, 0.9, -3, 0], ["wrL", "metal", 4.4, 1, 1.2, 0, -3.6, 2.8], ["wrL", "shell", 4.4, 1.2, 1, 0, -2.4, 2.8],
    ["shR", "metal", 2.8, 1.8, 2.8, 0.2, 0.3, 0, [0, 0, -12]], ["elR", "accent", 1.75, 0.4, 1.75, 0, -1.2, 0], ["wrR", "bone", 2.3, 0.3, 2.3, 0, -1, 0],
    ["hp", "accent", 2.7, 0.3, 2.7, 0, -1.6, 0], ["kn", "shell", 3, 1.2, 3, 0, -0.9, 0, [0, 12, 0]],
  ]),

  /** Knee high: a stove with legs, ears wider than itself, a pipe that smokes. */
  "Kiln Imp": monster("foundry", 0.3, {
    skin: "#d8713a", orange: "#bd6a38", belly: "#a3512d", grey: "#8a3f24", sleeve: "#d8713a", glove: "#d8713a", dark: "#6a2f1c",
    eye: "#fff0a0", mouth: "#3a1a12", accent: "#ffc03a", bone: "#f4e6c4", metal: "#8b8f93", hat: "#4a4548", nose: "#b8562a", earIn: "#f0a07a", cloth: "#cfc8c4", tail: "#d8713a",
  }, [arms(2.9, 1, 0.9, 1.5, 1.4, [1.2, 1, 1.2]), legs(1.2, 1.1, 0.7, 0.6, 1.6)], {
    "hips.0": [3.6, 1, 3, 0, 0.3, 0], "waist.0": [4.8, 2.2, 4.2, 0, 0.7, 0.2], "chest.0": null, "chest.1": [3.8, 1.2, 3.4, 0, 0.8, 0], "neck.0": null,
    "head.0": [4.4, 3.2, 3.8, 0, 1.6, 0], "head.4": [1.1, 1.2, 0.3, -1, 1.9, 1.95], "head.5": [1.1, 1.2, 0.3, 1, 1.9, 1.95], "head.6": [2.8, 0.7, 0.3, 0, 0.6, 1.95],
  }, { waist: [0, 0.8, 0], chest: [0, 1.6, 0], neck: [0, 1.2, 0.4], tail1: [0, 0.4, -1.4], tail2: [0, 0.6, -2.2], tail3: [0, 1.6, -1.2] }, [
    ["2head", "mouth", 0.35, 0.6, 0.2, 0.85, 1.8, 2.1], ["head", "nose", 0.7, 0.7, 1.6, 0, 1.4, 2.5], ["2head", "bone", 0.4, 0.5, 0.3, 0.9, 0.7, 2.05], ["head", "bone", 0.4, 0.5, 0.3, 0, 0.5, 2.05],
    ["2head", "skin", 3.4, 1.7, 0.6, 3.6, 2.2, -0.4, [0, 15, 20]], ["2head", "earIn", 2.4, 0.9, 0.3, 3.6, 2.2, 0, [0, 15, 20]], ["2head", "skin", 1.4, 0.8, 0.5, 5.4, 3, -0.8, [0, 15, 35]],
    ["2head", "bone", 0.9, 1.6, 0.9, 1.3, 3.8, 0.4, [15, 0, -20]], ["2head", "bone", 0.6, 1.4, 0.6, 1.7, 5, 0.9, [35, 0, 5]],
    // the stove door in the belly
    ["waist", "hat", 3.2, 2, 0.4, 0, 0.7, 2.35], ["waist", "accent", 2.4, 1.3, 0.3, 0, 0.7, 2.5], ["waist", "hat", 0.25, 1.4, 0.3, 0, 0.7, 2.65], ["2waist", "hat", 0.25, 1.4, 0.3, 0.75, 0.7, 2.65], ["waist", "metal", 5, 0.4, 4.4, 0, 1.6, 0.2],
    ["chest", "hat", 1.3, 4.4, 1.3, 1, 2.6, -2], ["chest", "metal", 1.8, 0.5, 1.8, 1, 4.9, -2], ["chest", "cloth", 1.4, 1.2, 1.4, 1.1, 6.2, -2.1, [0, 20, 0]], ["chest", "cloth", 1.9, 1.5, 1.9, 1.5, 7.8, -2.4, [0, 45, 0]],
    ["tail1", "tail", 0.7, 0.7, 2.6, 0, 0.2, -1, [15, 0, 0]], ["tail2", "tail", 0.6, 2, 0.6, 0, 0.7, -0.4, [-30, 0, 0]], ["tail3", "accent", 1.1, 1.3, 1.1, 0, 0, 0, [0, 45, 0]],
  ]),

  // ── La Cité du réacteur mort ──
  /** A round suit blown up by what grew inside: crystals through the back and in place of an arm. */
  "Reactor Husk": monster("junction", 0.75, {
    skin: "#a86cff", orange: "#d9b84a", belly: "#d9b84a", grey: "#c4a23c", sleeve: "#d9b84a", glove: "#4a4438", dark: "#4a4438",
    eye: "#1d1430", mouth: "#1d1430", accent: "#a86cff", bone: "#dcc4ff", metal: "#c2703d", trim: "#4a4438", cloth: "#f4ecd8", shell: "#7a48d0",
  }, [arms(4.7, 3, 2.6, 2.4, 2, [2.6, 1.8, 2.6]), legs(1.9, 2.8, 1.5, 1.2, 3)], {
    "hips.0": [6.4, 3, 5.4, 0, 0.6, 0], "waist.0": [8.4, 4.4, 7.2, 0, 1.6, 0.2], "chest.0": [7.6, 2, 6.4, 0, 1.4, 0], "chest.1": [7, 3.4, 5.8, 0, 2.6, 0], "neck.0": null,
    "head.0": [4.6, 4, 4.6, 0, 1.6, 0], "head.4": [1, 1.3, 0.4, -0.9, 1.9, 2.3], "head.5": [1, 1.3, 0.4, 0.9, 1.9, 2.3], "head.6": [1.6, 0.4, 0.4, 0, 0.6, 2.3],
  }, { neck: [0, 4, 0.3] }, [
    ["head", "trim", 5.6, 0.9, 5.6, 0, 0, 0], ["head", "bone", 1.2, 0.5, 1.2, -1.1, 3.5, 0.8], ["head", "bone", 0.3, 2.2, 0.3, -2, 2, 1.9],
    ["waist", "trim", 8.6, 0.6, 7.4, 0, 0.3, 0.2], ["waist", "cloth", 2.6, 2.4, 0.4, 0, 2.2, 3.7], ["waist", "trim", 0.7, 0.7, 0.3, 0, 2.2, 4], ...[0, 120, 240].map((a): AddedBlock => ["waist", "trim", 0.9, 0.9, 0.25, 0.75 * Math.sin(a * Math.PI / 180), 2.2 + 0.75 * Math.cos(a * Math.PI / 180), 3.95, [0, 0, -a]]),
    // the air hose
    ["chest", "trim", 0.8, 0.8, 2, 2.4, 3.2, 3, [15, 0, 0]], ["chest", "trim", 0.8, 3, 0.8, 2.7, 1.4, 3.9],
    ["2chest", "metal", 2, 4.6, 2, 1.4, 1.6, -3.8],
    // the crystals, tallest on the right
    ["chest", "accent", 1.7, 6.6, 1.7, 2.4, 6, -2.2, [-15, 20, -25]], ["chest", "bone", 1.2, 4.6, 1.2, 3.9, 4.8, -1.6, [-10, 0, -50]], ["chest", "shell", 1.4, 5, 1.4, 0.4, 6, -2.8, [-25, 30, -5]], ["chest", "bone", 0.9, 3.2, 0.9, -1.6, 5.2, -2.4, [-20, 0, 25]], ["chest", "accent", 1, 2.6, 1, -3, 4.4, -1.4, [0, 0, 40]],
    ["waist", "accent", 1.1, 2.6, 1.1, 3.8, 1.4, 2.4, [40, 0, -60]], ["waist", "bone", 0.8, 1.8, 0.8, 3.2, 0.4, 3.2, [60, 0, -40]],
    ["elR", "accent", 2.2, 3.4, 2.2, 0, -1.8, 0, [0, 20, 0]], ["elR", "bone", 0.9, 2.6, 0.9, 1.2, -1, 0.3, [0, 0, -35]], ["wrR", "shell", 1.8, 4, 1.8, 0, -1.8, 0, [0, 45, 0]], ["wrR", "bone", 1, 3.6, 1, 0.8, -1.8, 0.6, [0, 20, 15]],
    ["elL", "trim", 2.7, 0.5, 2.7, 0, -1.9, 0], ["hp", "trim", 2.9, 0.5, 2.9, 0, -1.4, 0],
  ]),

  /** Twice too thin and too long: one lens, a mane of cables, claws at the ankles. */
  "Cable Stalker": monster("junction", 0.1, {
    skin: "#343c4e", orange: "#4a5570", belly: "#c2703d", grey: "#4a5570", sleeve: "#343c4e", glove: "#343c4e", dark: "#1d212c",
    eye: "#ff4a5a", bone: "#ffd0d0", metal: "#c2703d", accent: "#e0944f", cloth: "#d9dde3", trim: "#1d212c", shell: "#7a3f22",
  }, [arms(2.5, 2.2, 0.9, 5.4, 5, [1.4, 1.2, 1.6]), legs(1, 1, 5, 4.4, 1.3)], {
    "hips.0": [2.8, 1.2, 2, 0, 0, 0], "waist.0": [0.9, 2.2, 0.9, 0, 0.7, 0], "chest.0": null, "chest.1": [3.2, 2.4, 2.4, 0, 1.6, 0], "neck.0": [0.8, 2.6, 0.8, 0, 0.6, -0.4],
    "head.0": [3.4, 3.4, 3, 0, 1.7, 0], "head.4": [2.2, 2.2, 0.5, 0, 1.7, 2.6], "head.5": [0.8, 0.8, 0.3, 0, 1.7, 2.9],
  }, { neck: [0, 3.4, 1] }, [
    ["head", "cloth", 3.4, 3.4, 1, 0, 1.7, 1.8, [0, 0, 45]], ["head", "trim", 2.8, 2.8, 1.2, 0, 1.7, 1.9], ["head", "bone", 0.6, 0.6, 0.3, 0.5, 2.3, 2.95], ["head", "cloth", 0.3, 2.6, 0.3, 1.2, 4.6, -0.6], ["head", "eye", 0.6, 0.6, 0.6, 1.2, 6, -0.6],
    // the cables: from the skull down the back, uneven
    ...[[-1.5, 7, "metal"], [-0.9, 9.4, "shell"], [-0.3, 6, "accent"], [0.4, 10.4, "metal"], [1, 7.6, "shell"], [1.6, 8.8, "accent"]].map(([x, h, role], i): AddedBlock => ["head", role as string, 0.55, h as number, 0.55, x as number * 1.15, 3 - (h as number) / 2, -1.8 - (i % 2) * 0.6, [9, 0, (x as number) * 3]]),
    ["2head", "metal", 0.5, 4.6, 0.5, 2, 0.2, -0.8, [0, 0, 8]],
    ["waist", "metal", 1.5, 0.35, 1.5, 0, 0.1, 0], ["waist", "metal", 1.5, 0.35, 1.5, 0, 0.8, 0], ["waist", "metal", 1.5, 0.35, 1.5, 0, 1.5, 0], ["chest", "eye", 0.8, 0.8, 0.3, -0.7, 1.8, 1.25], ["2chest", "cloth", 1, 0.5, 2, 1.6, 2.9, 0],
    ["el", "cloth", 1.5, 1.5, 1.5, 0, 0, 0], ["kn", "cloth", 1.5, 1.5, 1.5, 0, 0, 0.1], ["sh", "metal", 0.4, 5.6, 0.4, 0.5, -2.8, -0.6, [0, 0, 4]], ["el", "accent", 0.4, 4.4, 0.4, 0.5, -2.2, -0.5],
    ...[-0.6, 0, 0.6].map((x): AddedBlock => ["wr", "cloth", 0.35, 3.4, 0.45, x, -2.5, 0.4, [-8, 0, x * 14]]), ["wr", "cloth", 0.35, 2, 0.45, -0.3, -1.6, -0.8, [15, 0, 0]],
    ["an", "cloth", 0.5, 0.5, 2.8, 0.7, -1.1, 1.6, [0, 15, 0]], ["an", "cloth", 0.5, 0.5, 2.8, -0.5, -1.1, 1.6, [0, -10, 0]],
  ]),

  // ── La Porte du ciel ──
  /** A suit someone else moved into: a helmet too big, and arms of an octopus where legs should be. */
  "Lost Cosmonaut": monster("launchsite", 0.4, {
    skin: "#eef1ec", orange: "#eef1ec", belly: "#d4dad6", grey: "#d4dad6", sleeve: "#eef1ec", glove: "#e8742c", dark: "#c0508a",
    eye: "#4fe0e0", hat: "#1a1d2a", accent: "#e8742c", tail: "#c0508a", tailB: "#f09ac0", metal: "#9aa4a8", trim: "#22304a", cloth: "#f8d040",
  }, [arms(3.5, 2.4, 1.9, 2.4, 2, [1.9, 1.5, 1.9]), legs(1.3, 1.7, 2.4, 2.2, 1.5)], {
    "hips.0": [5, 1.8, 3.6, 0, 0.4, 0], "waist.0": [4.8, 1.8, 3.4, 0, 0.8, 0], "chest.0": null, "chest.1": [5.2, 3, 3.8, 0, 1.6, 0], "neck.0": null,
    "hp.0": [1.8, 2.8, 1.8, 0, -1.2, 0], "kn.0": [1.5, 2.6, 1.5, 0, -1.1, 0],
    "head.0": [6.2, 5.6, 5.8, 0, 2.8, 0], "head.4": [1, 1.4, 0.3, -1.1, 2.8, 3.2], "head.5": [1, 1.4, 0.3, 1.1, 2.8, 3.2],
  }, { neck: [0, 3, 0.2] }, [
    ["head", "hat", 5, 3.8, 0.5, 0, 2.8, 2.85], ["head", "accent", 6.4, 0.7, 6, 0, 0.2, 0], ["2head", "metal", 0.6, 2, 2, 3.2, 2.8, 0], ["head", "accent", 1.2, 0.5, 5.4, 0, 5.6, -0.2],
    ["head", "eye", 0.2, 2, 0.15, 1.9, 3.7, 3.15, [0, 0, 35]], ["head", "eye", 0.2, 1.4, 0.15, 2.1, 2.6, 3.15, [0, 0, -30]], ["head", "eye", 0.2, 1.2, 0.15, 1.3, 4.2, 3.15, [0, 0, 80]],
    // it leaks out of the broken glass
    ["head", "tail", 1.1, 1.1, 1.8, 2, 3.8, 3.5], ["head", "tail", 0.9, 2.6, 0.9, 2.6, 4.9, 4.4, [0, 0, -25]], ["head", "tailB", 1.6, 0.7, 0.7, 3.7, 6.1, 4.4],
    ["chest", "metal", 4.6, 4.6, 2, 0, 1.6, -2.8], ["2chest", "accent", 1.3, 4, 1.3, 1.2, 1.4, -4], ["chest", "trim", 2.8, 1.6, 0.4, 0, 1.6, 2], ["chest", "eye", 0.6, 0.6, 0.3, -0.8, 1.8, 2.15], ["chest", "cloth", 0.6, 0.6, 0.3, 0, 1.8, 2.15], ["chest", "accent", 0.6, 0.6, 0.3, 0.8, 1.8, 2.15],
    // two long arms over the back
    ["2chest", "tail", 3.6, 1.3, 1.3, 3.6, 3.6, -3, [0, 0, 35]], ["2chest", "tail", 1.1, 3.6, 1.1, 5.4, 6.2, -2.8, [10, 0, -10]], ["2chest", "tailB", 0.9, 0.9, 2.8, 5.6, 8, -1.4, [-10, 0, 0]], ["2chest", "tailB", 0.7, 1.8, 0.7, 5.6, 7.4, 0.2, [-15, 0, 0]],
    ["el", "accent", 2, 0.5, 2, 0, -1.6, 0], ["shL", "accent", 2, 0.5, 2, 0, -1, 0], ["hips", "accent", 5.2, 0.5, 3.8, 0, -0.4, 0],
    // the legs curl at the tip; four more hang round them
    ["kn", "tailB", 0.5, 2, 0.9, 0.7, -1.1, 0.2], ["toe", "tailB", 0.9, 0.9, 1.4, 0, 0.2, 1.8, [-30, 0, 0]],
    ["2hips", "tail", 1.4, 3.6, 1.4, 2.6, -1.8, -1, [0, 0, 25]], ["2hips", "tailB", 2.2, 0.9, 1, 4.2, -3.6, -1.2, [0, 20, 10]], ["2hips", "tail", 1.3, 4, 1.3, 1, -2, -1.8, [20, 0, 6]], ["2hips", "tailB", 0.9, 0.9, 2, 1.2, -4.2, -3.2],
    ["2hips", "tail", 1.2, 3, 1.2, 2.4, -1.4, 1.4, [-25, 0, 15]], ["2hips", "tailB", 0.9, 0.9, 1.8, 2.9, -3.1, 2.8, [-10, 25, 0]],
  ]),

  /** A machine on two spikes: a flat head, guns for forearms, the broken ring turning behind. */
  "Orbital Sentinel": monster("launchsite", 0, {
    skin: "#eef1ec", orange: "#eef1ec", belly: "#22304a", grey: "#22304a", sleeve: "#eef1ec", glove: "#22304a", dark: "#4fe0e0",
    eye: "#4fe0e0", accent: "#e8742c", metal: "#6e7c80", trim: "#22304a", cloth: "#d4dad6", bone: "#31456a", shell: "#1f9fb0",
  }, [arms(4.9, 2.8, 1.1, 2.4, 2, [1.6, 1, 1.6]), legs(1.7, 1.2, 4, 3.4, 0.8)], {
    "hips.0": [3.4, 1.4, 2.4, 0, 0.2, 0], "waist.0": [1.8, 1.8, 1.8, 0, 0.8, 0], "chest.0": [3.4, 1.2, 2.8, 0, 0.6, 0], "chest.1": [5.8, 2.4, 3.8, 0, 2.2, 0], "neck.0": [1.4, 1.2, 1.4, 0, 0.4, 0],
    "head.0": [7.4, 1.2, 4.6, 0, 1.4, 0], "head.4": [5.4, 0.7, 0.3, 0, 1.4, 2.35], "head.5": null, "toe.0": null, "an.0": [0.8, 2, 0.8, 0, -0.4, 0],
  }, {}, [
    ["head", "trim", 5.6, 0.7, 3.6, 0, 0.6, 0], ["head", "cloth", 5, 0.9, 3.4, 0, 2.4, -0.2], ["head", "trim", 2, 0.8, 1.8, 0, 3.1, -0.4], ["head", "eye", 0.9, 0.5, 0.9, 0, 3.7, -0.4], ["2head", "accent", 0.6, 1, 2, 3.8, 1.4, 0],
    ...ring("chest", "skin", 7.2, 16, [2, 3, 7, 8, 9], 3.4, -3.4, 1.3), ...ring("chest", "eye", 6.3, 16, [2, 3, 4, 7, 8, 9, 10], 3.4, -3.4, 0.4),
    ["chest", "accent", 1, 1.6, 1.4, 6.6, 6.7, -3.4, [0, 0, -30]], ["chest", "skin", 1.6, 1, 1, 7.6, 8.4, -3, [20, 30, 20]], ["chest", "metal", 1, 0.7, 0.8, 5.8, 9.8, -3.6, [0, 20, 50]],
    ["chest", "metal", 1.2, 1.2, 2.4, 0, 3, -2.6], ["2chest", "metal", 5.6, 0.5, 0.5, 3.4, 3.4, -3.2],
    ["chest", "trim", 2.6, 1.6, 0.4, 0, 2.2, 1.9], ["chest", "eye", 1.4, 1.4, 0.4, 0, 2.2, 2.05, [0, 0, 45]], ["2chest", "accent", 0.5, 2.5, 3.9, 2.4, 2.2, 0],
    ["sh", "skin", 3, 2.4, 3.2, 0.4, 0.4, 0, [0, 0, -15]], ["sh", "accent", 3.1, 0.4, 3.3, 0.3, 0, 0, [0, 0, -15]],
    ["el", "cloth", 2.2, 3.4, 2.4, 0, -1.8, 0], ["el", "trim", 2.3, 0.6, 2.5, 0, -1, 0],
    ["wr", "metal", 1.1, 2.4, 1.1, 0, -1.8, 0], ["wr", "eye", 1.2, 0.4, 1.2, 0, -2.8, 0],
    ["hp", "skin", 2.2, 3, 2.4, 0, -1.4, 0.1], ["kn", "metal", 1.6, 1.2, 1.6, 0, 0, 0], ["kn", "skin", 1.8, 2.6, 2, 0, -1.9, 0.1], ["kn", "accent", 1.9, 0.4, 2.1, 0, -1, 0.1],
  ]),
};

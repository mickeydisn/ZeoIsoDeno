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

/** The stick is not drawn, for who strikes with a weapon or claws of its own; its trail stays, `stick` long. */
export const OWN_WEAPON: Shape = { "stick.0": null, "stick.1": null, "stick.2": null };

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

  /** A troll with a big nose and big ears, a pale belly; its back is a turf mound with its dolmen. */
  "Mound Troll": monster("barrows", 0.2, {
    skin: "#a3bda6", orange: "#a3bda6", belly: "#dcdcb8", grey: "#6b4a30", sleeve: "#a3bda6", glove: "#8aa58e", dark: "#6f8a74",
    eye: "#ffe45c", bone: "#fbf3dc", shell: "#6fa034", shellD: "#4f7a28", metal: "#8f9296", nose: "#e0957c", mouth: "#33201c", prop: "#6b4a30", trim: "#1c1814",
  }, [arms(4.9, 3.2, 2.4, 4, 3.6, [3.2, 2.6, 3.2]), legs(2, 2.8, 2.2, 1.8, 3.2)], {
    "hips.0": [6.6, 2.6, 5, 0, 0.2, 0], "waist.0": [7.4, 2.6, 5.8, 0, 1, 0.4], "chest.0": null, "chest.1": [7.6, 4.2, 5, 0, 2.1, -0.3], "neck.0": null,
    "head.0": [5.2, 4.4, 4.4, 0, 2.2, 0], "head.4": [1.3, 1.2, 0.3, -1.5, 2.9, 2.25], "head.5": [1.3, 1.2, 0.3, 1.5, 2.9, 2.25],
  }, { neck: [0, 2.8, 2.6] }, [
    ["2head", "trim", 0.55, 0.7, 0.2, 1.3, 2.8, 2.42], ["head", "skin", 5.6, 0.9, 1.2, 0, 3.9, 2.1],
    ["head", "nose", 2, 2.8, 2.6, 0, 1.7, 3.2], ["head", "skin", 5.6, 1.5, 4.8, 0, -0.5, 0.6], ["head", "mouth", 4.4, 0.6, 0.4, 0, 0.4, 2.3], ["2head", "bone", 0.9, 2, 0.9, 1.9, 0.9, 2.9],
    ["2head", "skin", 3.2, 2, 0.8, 4, 2.8, -0.2, [0, 0, 22]], ["2head", "nose", 2, 1.1, 0.3, 4, 2.8, 0.25, [0, 0, 22]],
    ["head", "shell", 5.6, 1.2, 4.6, 0, 4.8, -0.3], ["head", "shellD", 1.2, 1.4, 1, -1.2, 5.8, 0.4, [0, 0, 12]], ["head", "shell", 1.2, 1.8, 1, 0.6, 6, 0, [0, 0, -10]],
    // the mound and its dolmen: two stones, a slab
    ["chest", "shell", 8.4, 5, 2.2, 0, 2.8, -3.2], ["chest", "shell", 8, 1.6, 5, 0, 5, -1.8], ["chest", "shellD", 8.6, 1, 2.4, 0, 0.6, -3.2],
    ["2chest", "metal", 1.8, 5.6, 2.2, 2.3, 8.2, -2.6], ["chest", "metal", 8.2, 1.7, 3.8, 0, 11.6, -2.6, [0, 0, -4]],
    ["hips", "prop", 7, 2.6, 0.5, 0, -1, 2.7],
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
    ["wr", "tailB", 3.2, 2.4, 3, 0.3, -1, 1], ["wr", "shell", 1.4, 1.8, 4, 1.5, -1, 4, [0, -10, 0]], ["wr", "shell", 1.1, 1.6, 3.4, -0.7, -1, 3.8, [0, 12, 0]],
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
  /** The mask of a sarcophagus on a mummy: the striped headcloth wider than the shoulders, a crook in hand. */
  "Drowned Pharaoh": monster("necropolis", 0.05, {
    skin: "#5fc0ac", orange: "#efe6cc", belly: "#efe6cc", grey: "#efe6cc", sleeve: "#efe6cc", glove: "#5fc0ac", dark: "#d2c4a0",
    eye: "#ffffff", hat: "#2456a6", metal: "#f2b933", cloth: "#fdf8ea", trim: "#a8966c", nose: "#12243f", prop: "#f2b933", accent: "#2456a6",
  }, [arms(3.6, 2.4, 1.7, 3.2, 2.8, [1.7, 1.6, 1.8]), legs(1.3, 2.1, 3.6, 2.8, 2.3)], {
    "hips.0": [4.6, 1.8, 3, 0, 0.2, 0], "waist.0": [4, 1.8, 2.7, 0, 0.8, 0], "chest.0": [4.4, 0.6, 2.8, 0, 0.3, 0], "chest.1": [5.4, 2.6, 3, 0, 1.9, 0],
    "neck.0": [1.8, 1, 1.8, 0, 0.2, 0], "head.0": [4, 4.6, 3.8, 0, 2.6, 0.2], "head.4": [1.2, 0.8, 0.3, -1, 3, 2.15], "head.5": [1.2, 0.8, 0.3, 1, 3, 2.15],
  }, {}, [
    ["2head", "nose", 0.6, 0.8, 0.2, 0.9, 3, 2.3], ["2head", "nose", 1.6, 0.3, 0.2, 1.1, 3.75, 2.2], ["head", "nose", 1.4, 0.35, 0.2, 0, 1.2, 2.15],
    // the headcloth: broad stripes, blue and gold
    ["head", "hat", 5.6, 1.5, 4.8, 0, 5.4, -0.2], ["head", "metal", 5.2, 0.8, 4.6, 0, 4.5, 0], ["head", "hat", 5.8, 6, 1, 0, 2, -2.2],
    ...([["hat", 1.2, 3.5], ["metal", 1.6, 2.3], ["hat", 2, 1.1], ["metal", 2.4, -0.1], ["hat", 2.4, -1.3]] as const).map(([role, w, y]): AddedBlock => ["2head", role, w, 1.25, 3.6, 2 + w / 2, y, 0]),
    ["head", "metal", 0.8, 2.4, 0.9, 0, 5.4, 2.5], ["head", "metal", 1.2, 2.4, 1.2, 0, -0.6, 2],
    ["chest", "metal", 5.8, 1, 3.4, 0, 2.4, 0],
    // a few wide bandages
    ["chest", "trim", 5.5, 0.35, 3.1, 0, 1, 0, [0, 0, 8]], ["waist", "trim", 4.1, 0.35, 2.8, 0, 0.7, 0, [0, 0, -8]], ["hp", "trim", 2.2, 0.35, 2.2, 0, -2.4, 0, [0, 0, 10]], ["kn", "trim", 2, 0.35, 2, 0, -1.2, 0, [0, 0, -10]], ["el", "trim", 1.7, 0.35, 1.7, 0, -1.4, 0, [0, 0, 10]],
    ["hips", "metal", 5, 0.9, 3.4, 0, 0.9, 0], ["hips", "accent", 2.2, 4.4, 0.5, 0, -1.6, 1.8], ["elR", "cloth", 0.4, 4, 1.1, 0.9, -2.6, -0.5],
    ["wrL", "prop", 0.7, 14, 0.7, 0, 1.6, 1.3], ["wrL", "accent", 0.8, 1.6, 0.8, 0, 5.4, 1.3], ["wrL", "prop", 0.7, 0.8, 2.8, 0, 8.8, 2.3], ["wrL", "prop", 0.7, 2, 0.8, 0, 7.8, 3.6],
  ]),

  /** A stag beetle on its hind legs, wing cases ajar, the sun held between its horns. */
  "Scarab Guard": monster("necropolis", 0.3, {
    skin: "#2b3050", orange: "#2b3050", belly: "#e3b13f", grey: "#2b3050", sleeve: "#2b3050", glove: "#e3b13f", dark: "#1a1e36",
    eye: "#ff5a3a", shell: "#1fa89e", shellD: "#12756f", metal: "#f2b933", accent: "#7ee8d8", cloth: "#ff8a2c", hat: "#3d4470", bone: "#ffe08a",
  }, [arms(3.8, 2.6, 1.2, 2.8, 2.6, [1.6, 1.5, 1.8]), legs(1.6, 1.4, 2.4, 2, 2)], {
    "hips.0": [3.8, 2, 3.2, 0, 0.2, 0], "waist.0": [4.4, 2, 3.4, 0, 0.8, 0], "chest.0": null, "chest.1": [5.4, 3.4, 3.8, 0, 1.6, 0], "neck.0": null,
    "head.0": [4.4, 2.8, 3.2, 0, 1.4, 0], "head.4": [1.4, 1.5, 1.2, -1.9, 1.6, 1.3], "head.5": [1.4, 1.5, 1.2, 1.9, 1.6, 1.3],
  }, { neck: [0, 3.2, 1.8] }, [
    // the horns and the sun
    ["2head", "metal", 1, 3.6, 1, 2, 4.2, 0.8, [0, 0, -28]], ["2head", "metal", 0.9, 3.4, 0.9, 2.3, 7.2, 0.8, [0, 0, 22]], ["2head", "metal", 0.7, 1.4, 0.7, 1.9, 5.8, 0.8, [0, 0, 55]],
    ["head", "cloth", 2.7, 2.7, 1, 0, 6.2, 0.8], ["head", "cloth", 2.7, 2.7, 0.9, 0, 6.2, 0.8, [0, 0, 45]], ["head", "bone", 1.5, 1.5, 1.2, 0, 6.2, 0.8],
    ["2head", "metal", 0.7, 0.7, 1.4, 0.7, 0.2, 2],
    // the wing cases: two smooth halves, open at the bottom
    ["chest", "shellD", 6.6, 2, 4.8, 0, 3.8, -0.8], ["chest", "metal", 6.8, 0.6, 5, 0, 2.7, -0.8],
    ["2chest", "shell", 4, 8.6, 1.8, 2.9, -0.8, -3, [0, 0, 14]], ["2chest", "shell", 3.2, 7.2, 1.4, 2.8, -0.7, -4.4, [0, 0, 14]], ["2chest", "accent", 0.8, 5, 0.4, 3.3, -0.4, -5.2, [0, 0, 14]], ["2chest", "metal", 0.6, 8.8, 2, 4.9, -1.2, -3, [0, 0, 14]],
    ["chest", "bone", 3.4, 7.4, 0.5, 0, -1.8, -2.3],
    ["waist", "skin", 4.5, 0.5, 3.5, 0, 0.8, 0],
    // the second pair of arms
    ["2waist", "hat", 2.8, 1, 1, 3.4, 0.8, 0.6, [0, -15, -25]], ["2waist", "metal", 0.8, 0.8, 2.6, 4.6, 0.2, 1.9],
    ["sh", "shell", 2, 1.4, 2, 0, 0.2, 0], ["wr", "metal", 0.6, 1.6, 0.6, 0.5, -1.9, 0.4], ["wr", "metal", 0.6, 1.6, 0.6, -0.5, -1.9, 0.4],
  ]),

  // ── La Cathédrale noyée ──
  /** The statue of the chapel, off its base: white marble in a blue robe, a gold halo, one wing whole, the other broken off. */
  "Broken Angel": monster("cathedral", 0, {
    skin: "#f4f1e6", orange: "#6f93ab", belly: "#6f93ab", grey: "#6f93ab", sleeve: "#6f93ab", glove: "#f4f1e6", dark: "#4d6d84",
    eye: "#1fb8c4", bone: "#ffffff", cloth: "#c3ced4", accent: "#5cf0e0", metal: "#f2c23f", hair: "#c9a066", trim: "#4d6d84",
  }, [arms(3, 2.5, 1.7, 3, 2.8, [1.4, 1.5, 1.5])], {
    ...NO_LEGS, "hips.0": [4.4, 2, 3.2, 0, 0.2, 0], "waist.0": [3.6, 1.8, 2.6, 0, 0.8, 0], "chest.0": [4, 0.6, 2.8, 0, 0.3, 0], "chest.1": [4.6, 2.6, 3, 0, 1.9, 0],
    "neck.0": [1.4, 1.2, 1.4, 0, 0.2, 0], "head.0": [3.6, 3.8, 3.4, 0, 2.3, 0], "head.4": [0.9, 1, 0.3, -0.9, 2.4, 1.7], "head.5": [0.9, 1, 0.3, 0.9, 2.4, 1.7],
  }, { hips: [0, 8.4, 0] }, [
    ["head", "hair", 4.2, 1.3, 4, 0, 4.4, -0.2], ["2head", "hair", 0.8, 4, 2.6, 2, 2.4, -0.7], ["head", "hair", 4.2, 5, 1, 0, 1.8, -2],
    ["2head", "accent", 0.35, 1.4, 0.2, 0.9, 1.2, 1.75],
    // the halo, flat over the head
    ["head", "metal", 4.8, 0.6, 0.8, 0, 6.6, 2], ["head", "metal", 4.8, 0.6, 0.8, 0, 6.6, -2.4], ["2head", "metal", 0.8, 0.6, 3.8, 2.4, 6.6, -0.2],
    // the robe, wider and wider, then the break: loose stones over a light
    ["hips", "orange", 5, 2.4, 3.8, 0, -1.8, 0], ["hips", "orange", 6, 2, 4.6, 0, -3.8, 0], ["hips", "bone", 1.4, 5.6, 0.4, 0, -2, 2.3],
    ["hips", "accent", 3.6, 0.8, 2.8, 0, -5.2, 0], ["hips", "trim", 2.4, 1.4, 2.2, -1.6, -6.2, 0.6, [0, 20, 12]], ["hips", "orange", 1.8, 1.2, 1.8, 1.6, -6.3, -0.4, [0, 35, -10]], ["hips", "trim", 1.1, 0.9, 1.1, 0.3, -7.7, 0.4, [0, 20, 20]],
    ["waist", "metal", 4, 0.8, 3, 0, 0.4, 0],
    // the whole wing, wide open: five feathers under its arm
    ["chest", "bone", 5, 1.8, 1.2, 3.4, 5, -2.4, [0, 0, 42]], ["chest", "bone", 6, 1.8, 1.2, 7.6, 7.6, -2.4, [0, 0, 14]],
    ...[[2.6, 1.8, 5], [4.5, 2.4, 7], [6.4, 3, 8.4], [8.3, 3.6, 9], [10.2, 4.6, 8.4]].map(([x, y, h], i): AddedBlock => ["chest", i % 2 ? "cloth" : "bone", 1.9, h, 0.7, x, y, -2.5 - i * 0.12, [0, 0, 5 + i * 3]]),
    // the other, snapped after two
    ["chest", "bone", 5, 1.8, 1.2, -3.4, 5, -2.4, [0, 0, -42]], ["chest", "trim", 0.7, 2, 1.3, -5.3, 6.8, -2.4, [0, 0, -30]],
    ["chest", "bone", 1.9, 5, 0.7, -2.6, 1.8, -2.5, [0, 0, -5]], ["chest", "cloth", 1.9, 3.4, 0.7, -4.5, 3.9, -2.6, [0, 0, -8]], ["chest", "bone", 1.6, 2, 0.7, -7.4, 5, -2.6, [0, 0, -40]],
  ]),

  /** A monk in his brown habit and rope belt; in the pointed hood two lights and a beard of tentacles. A lantern on a hook. */
  "Marsh Monk": monster("cathedral", 0.1, {
    skin: "#0b0c11", orange: "#8a5f3c", belly: "#8a5f3c", grey: "#8a5f3c", sleeve: "#8a5f3c", glove: "#7fe0a4", dark: "#5e3f28",
    eye: "#f4ff9a", hat: "#a06f46", cloth: "#6b482d", shell: "#7fe0a4", shellD: "#4fae7c", accent: "#ffd23f", trim: "#f0e2b8", prop: "#4a3a2c", metal: "#2a2e38",
  }, [arms(3, 2, 2, 2.8, 2.4, [1.5, 1.5, 1.5])], {
    ...NO_LEGS, "hips.0": [5, 2.4, 4.2, 0, 0.2, 0], "waist.0": [4.8, 1.8, 3.8, 0, 0.8, 0], "chest.0": null, "chest.1": [5, 3.4, 4, 0, 1.4, 0], "neck.0": null,
    "head.0": [3.8, 4.2, 3, 0, 2.2, 0], "head.4": [1, 1.2, 0.3, -0.95, 2.7, 1.6], "head.5": [1, 1.2, 0.3, 0.95, 2.7, 1.6],
  }, { hips: [0, 6.4, 0], neck: [0, 2.8, 0.8] }, [
    ["hips", "orange", 5.8, 2.4, 4.8, 0, -1.8, 0], ["hips", "orange", 6.8, 2.2, 5.6, 0, -3.8, 0], ["hips", "cloth", 7.2, 1.2, 6, 0, -5.4, 0],
    // the hood
    ["head", "hat", 5.8, 1.2, 4.4, 0, 4.8, 0], ["2head", "hat", 1, 5.2, 4.4, 2.4, 2.2, 0], ["head", "hat", 5.6, 5.2, 1.2, 0, 2.2, -2], ["head", "hat", 4, 1.4, 3.6, 0, 6, -0.6], ["head", "hat", 2.4, 1.6, 2.4, 0, 7.3, -1.4], ["head", "cloth", 1.3, 1.6, 1.3, 0, 8.6, -2.2],
    ...([[-1.5, 3, "shell"], [-0.5, 4.6, "shellD"], [0.5, 3.8, "shell"], [1.5, 5, "shellD"]] as const).map(([x, h, role], i): AddedBlock => ["head", role, 0.95, h, 0.95, x, 1.2 - h / 2, 2 + (i % 2) * 0.3]),
    ["chest", "cloth", 6.2, 1.4, 4.8, 0, 2.9, 0],
    // the rope and its end
    ["waist", "trim", 5.2, 0.9, 4.2, 0, 0.3, 0], ["hips", "trim", 0.7, 4, 0.5, 1.4, -1.6, 2.6], ["hips", "trim", 1.1, 0.9, 0.8, 1.4, -3.8, 2.8],
    ["el", "orange", 2.8, 1.8, 2.8, 0, -1.7, 0], ["el", "cloth", 3, 0.5, 3, 0, -2.6, 0],
    ["wrL", "prop", 0.7, 16, 0.7, 0, 2.4, 1.2], ["wrL", "prop", 4.4, 0.7, 0.7, -1.8, 10, 1.2], ["wrL", "metal", 3, 0.7, 3, -3.6, 8.6, 1.2], ["wrL", "accent", 2.4, 2.6, 2.4, -3.6, 7, 1.2], ["wrL", "metal", 3, 0.6, 3, -3.6, 5.5, 1.2],
  ]),

  // ── La Forge du colosse ──
  /** A small volcano that walks: a crater for a skull, slabs of grey rock on a body of fire, one arm far too big. */
  "Slag Golem": monster("foundry", 0, {
    skin: "#6f686e", orange: "#ff6a1a", belly: "#ff6a1a", grey: "#6f686e", sleeve: "#6f686e", glove: "#857d83", dark: "#4a4449",
    eye: "#ffe65c", accent: "#ff6a1a", bone: "#ffc52e", shell: "#857d83", shellD: "#4a4449", metal: "#6f686e",
  }, [arms(5.4, 3.8, 2.2, 3.6, 3.2, [4.8, 4.4, 4.8], "L"), arms(4.8, 3.8, 1.5, 3.2, 2.8, [2.4, 2.2, 2.4], "R"), legs(1.9, 2.4, 2.4, 2, 3)], {
    "hips.0": [5.4, 2.2, 4, 0, 0.2, 0], "waist.0": [3.6, 2, 2.8, 0, 0.8, 0], "chest.0": null, "chest.1": [6.4, 4.4, 3.6, 0, 2.2, 0], "neck.0": null,
    "head.0": [4.4, 3.2, 4, 0, 1.6, 0], "head.4": [1.2, 0.9, 0.3, -1.1, 2, 2.05], "head.5": [1.2, 0.9, 0.3, 1.1, 2, 2.05],
  }, { neck: [0, 4.6, 0.8] }, [
    // the crater, and what runs over
    ["head", "bone", 2.6, 0.6, 2.4, 0, 4.5, 0], ["2head", "shell", 1, 1.6, 3.6, 1.6, 4, 0], ["head", "shell", 3.6, 1.6, 0.9, 0, 4, -1.4], ["head", "shell", 3.6, 0.9, 0.9, 0, 3.6, 1.4],
    ["head", "accent", 0.9, 2, 0.4, 0.2, 3.6, 2], ["head", "accent", 0.4, 2.6, 0.9, -2.2, 3.4, 0.4], ["head", "accent", 2.6, 0.7, 0.3, 0, 0.6, 2.05], ["2head", "shellD", 1.7, 0.5, 0.5, 1.2, 2.75, 2.2, [0, 0, 14]],
    // the slabs, well apart: the fire shows as a cross
    ["2chest", "shell", 3, 2.4, 1.2, 1.95, 3.4, 2.1], ["2chest", "metal", 2.6, 1.5, 1.2, 1.7, 0.9, 2.1], ["chest", "metal", 7, 2.4, 1.6, 0, 3.6, -2.3], ["chest", "shellD", 6.2, 1.6, 1.6, 0, 1, -2.3], ["2chest", "metal", 1, 3.6, 3, 3.4, 2.6, 0],
    ["shL", "shell", 4.6, 2.8, 4.4, -0.6, 0.6, 0], ["shL", "shellD", 2.4, 1.6, 2.6, -1, 2.6, 0], ["shR", "shell", 2.8, 2, 2.8, 0.3, 0.6, 0],
    ["elL", "metal", 3.6, 2.2, 3.6, 0, -1.8, 0], ["elR", "metal", 2.2, 1.8, 2.2, 0, -1.6, 0],
    ["wrL", "accent", 5, 0.6, 5, 0, -1.4, 0], ["wrR", "accent", 2.6, 0.4, 2.6, 0, -0.9, 0],
    ["hp", "accent", 2.5, 0.5, 2.5, 0, -2, 0],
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

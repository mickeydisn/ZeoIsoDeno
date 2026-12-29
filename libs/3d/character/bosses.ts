/**
 * The bosses, one a dungeon (dungeonCatalogue.ts): built as the monsters are (monsters.ts).
 * Never more than twice the player, horns and tools included, up nor across: 34 units (the test measures it).
 */
import { arms, legs, monster, NO_LEGS, OWN_WEAPON, ring } from "./monsters.ts";
import type { AddedBlock, SpeciesDef } from "./species.ts";

/** A flat ring round the joint, `slope`: how much it climbs towards x > 0. */
const disc = (joint: string, role: string, r: number, n: number, gone: number[], y: number, wide: number, slope: number): AddedBlock[] =>
  Array.from({ length: n }, (_, i) => i).filter((i) => !gone.includes(i)).map((i) => {
    const a = (i / n) * Math.PI * 2, x = r * Math.sin(a);
    return [joint, role, 2 * r * Math.tan(Math.PI / n) + 0.3, 0.6, wide, x, y + x * slope, r * Math.cos(a), [0, (i / n) * 360, 0]];
  });

/** A bat's wing seen from the front: its spars, and the skin hung between them, shorter and shorter. */
const batWing: AddedBlock[] = [
  ["2chest", "metal", 1.5, 9, 1.5, 6.6, 9.4, -4.4, [0, 0, -38]], ["2chest", "metal", 7, 1.1, 1.1, 12.2, 13, -4.6, [0, 0, 8]], ["2chest", "bone", 0.8, 2.4, 0.8, 9.6, 14.4, -4.4, [0, 0, -10]],
  ...[[7.2, 6.4, 6.4], [9.6, 7.6, 9.4], [12, 8.8, 8.6], [14.2, 10.4, 6.4]].flatMap(([x, y, h], i): AddedBlock[] => [
    ["2chest", i % 2 ? "shellD" : "shell", 2.6, h, 0.5, x, y, -4.9, [0, 0, 6 + i * 3]], ["2chest", "metal", 0.6, h + 1.4, 0.7, x + 1.2, y - 0.3, -4.7, [0, 0, 6 + i * 3]],
  ]),
];

/** A cooling tower: wide, narrow, wide; its steam. */
const tower: AddedBlock[] = [
  ...[[4.9, 0], [4.3, 1.4], [3.8, 2.8], [3.5, 4.2], [3.7, 5.6], [4.1, 6.6]].map(([w, y]): AddedBlock => ["2chest", y === 5.6 ? "shell" : "orange", w, 1.5, w, 7.4, 3.4 + y, -4.6]),
  ["2chest", "trim", 3.2, 0.4, 3.2, 7.4, 10.8, -4.6], ["2chest", "cloth", 2.4, 1.8, 2.4, 7.6, 12.4, -4.8, [0, 25, 0]], ["2chest", "cloth", 3.2, 2.2, 3, 8.4, 14.6, -5.2, [0, 50, 0]],
];

/** `stick`: how long its weapon is, against the stick of a human (see SpeciesDef). */
const boss = (stick: number, ...of: Parameters<typeof monster>): SpeciesDef => ({ ...monster(...of), kind: "boss", stick });

export const BOSSES: Record<string, SpeciesDef> = {
  // ── Les Tertres des Premiers ──
  /** The eldest of the mounds: a mammoth on its hind legs, trunk, ears and tusks, a cape of turf, a totem for a staff. */
  "Mammoth Shaman": boss(1.8, "barrows", 0.12, {
    skin: "#dba873", orange: "#6e4328", belly: "#c48f5e", grey: "#6e4328", sleeve: "#7d4e30", glove: "#dba873", dark: "#dba873",
    eye: "#8dff7a", bone: "#fff8e4", nose: "#1c1814", shell: "#6fa034", shellD: "#4f7a28", hair: "#4c2c1a", wood: "#7a5636", cloth: "#d8402e", earIn: "#e0a88a", metal: "#e8dcc0",
  }, [arms(6.8, 4.8, 3, 4.6, 4.2, [3.4, 2.8, 3.6]), legs(2.7, 3.8, 3.4, 2.8, 4.4)], {
    "hips.0": [8.4, 3, 6.2, 0, 0.5, 0], "waist.0": [9, 3.4, 7, 0, 1.2, 0.3], "chest.0": null, "chest.1": [10.8, 6, 7, 0, 3, -0.6], "neck.0": null,
    "head.0": [6.6, 6.4, 5.6, 0, 3.2, 0], "head.4": [1.3, 1.5, 0.4, -2.2, 3.6, 2.9], "head.5": [1.3, 1.5, 0.4, 2.2, 3.6, 2.9],
  }, { chest: [0, 2.6, 0], neck: [0, 6, 4] }, [
    // the two domes and their tuft
    ["head", "skin", 5.6, 1.8, 4.6, 0, 7.2, -0.3], ["head", "hair", 4, 1.8, 3.6, 0, 8.8, -0.4], ["head", "hair", 2.2, 1.6, 2, 0, 10.2, -0.6], ["head", "cloth", 1.4, 3, 0.4, 0, 5.6, 2.8],
    ["2head", "nose", 0.6, 0.8, 0.2, 2, 3.4, 3.1],
    // the ears
    ["2head", "skin", 5.6, 6.4, 1, 5.8, 3.8, 0.6, [0, -12, 8]], ["2head", "earIn", 4, 4.6, 0.4, 5.9, 3.7, 1.2, [0, -12, 8]],
    // the trunk, down to the belt, its end turned up
    ["head", "skin", 3, 3.4, 2.8, 0, 1.6, 3.8], ["head", "belly", 2.6, 3, 2.6, 0, -1.4, 4.6], ["head", "skin", 2.3, 3, 2.3, 0, -4.2, 5], ["head", "belly", 2, 2, 3.4, 0, -6.2, 5.8], ["head", "skin", 1.8, 2, 1.8, 0, -5, 7.6],
    // the tusks
    ["2head", "bone", 1.7, 3.4, 1.7, 2.8, -0.8, 3.2, [-25, 0, 10]], ["2head", "bone", 1.6, 1.6, 5.4, 3.6, -2.4, 6, [0, 8, 0]], ["2head", "bone", 1.4, 4.4, 1.4, 4, -0.6, 8.8, [10, 0, 0]], ["2head", "bone", 1, 2.6, 1, 3.5, 2.4, 8.9, [-6, 0, 24]],
    // the cape of turf, a fringe of fur under it
    ["chest", "shell", 11.6, 1.8, 7.8, 0, 6.4, -1], ["chest", "shell", 10.4, 8.4, 1.2, 0, 2, -4.8], ["chest", "shellD", 10.6, 1.4, 1.4, 0, -2.6, -4.8], ["waist", "hair", 9.4, 1.6, 7.4, 0, -0.4, 0.3],
    ["sh", "shell", 4.2, 2, 4.4, 0.3, 0.9, 0], ["el", "hair", 3.6, 1.6, 3.6, 0, -3.6, 0], ["hp", "hair", 4.2, 1.4, 4.2, 0, -2.8, 0], ["toe", "metal", 3.8, 0.8, 0.4, 0, -0.4, 1.5],
    // the totem
    ["wrL", "wood", 1.3, 25, 1.3, 0, 5.6, 3], ["wrL", "bone", 4, 3.6, 3.4, 0, 18, 3], ["2head", "metal", 1.75, 0.6, 1.75, 2.8, -0.8, 3.2, [-25, 0, 10]], ["wrL", "nose", 1.1, 1.3, 0.3, 0.95, 18.3, 4.8], ["wrL", "nose", 1.1, 1.3, 0.3, -0.95, 18.3, 4.8], ["wrL", "bone", 2.4, 1.2, 2, 0, 15.8, 3.4],
    ["wrL", "bone", 1, 3.6, 1, 2.8, 20.2, 3, [0, 0, -35]], ["wrL", "bone", 1, 3.6, 1, -2.8, 20.2, 3, [0, 0, 35]], ["wrL", "cloth", 1.4, 4.4, 0.4, 1.4, 12.6, 3.4], ["wrL", "shell", 1.4, 3.4, 0.4, -1.4, 13, 3.4],
  ]),

  // ── Le Camp des sables ──
  /** What lives in the bottomless pit: a striped worm out of the sand, all mouth, two scythes. */
  "Pit Worm": boss(1.5, "camp", 0.15, {
    skin: "#f0b48c", orange: "#f0b48c", belly: "#f0b48c", grey: "#f0b48c", sleeve: "#9c3b34", glove: "#7a2a28", dark: "#7a2a28",
    eye: "#ffb03a", mouth: "#c02a3c", nose: "#24060c", bone: "#fffbe8", shell: "#b5524a", shellD: "#7a2a28", hat: "#e6c377", cloth: "#f6dc9c", tail: "#f0b48c", tailB: "#b5524a",
  }, [arms(4.8, 7, 1.7, 2.4, 2.4, [2.1, 1.9, 2.1])], {
    ...NO_LEGS, ...OWN_WEAPON, "hips.0": [9, 3, 9, 0, 0, -1], "waist.0": [7.6, 2.4, 7.6, 0, 1.8, -1.8], "chest.0": [7, 2.4, 7, 0, 1.4, -2.4], "chest.1": [6.8, 2.4, 6.8, 0, 6, -2], "neck.0": [7, 2.6, 6, 0, -0.4, -1],
    "head.0": [7.6, 7.6, 4, 0, 3, 0.4], "head.4": null, "head.5": null,
  }, { hips: [0, 4, 0], waist: [0, 1.4, 0], chest: [0, 4.4, 0], neck: [0, 9, 0], tail1: [7.4, -3.4, -5], tail2: [0, 5, 0], tail3: [0, 4, 0] }, [
    // the dark rings, between the pale ones
    ["hips", "shell", 9.8, 1.8, 9.8, 0, 2, -1.2], ["waist", "shell", 8.4, 1.8, 8.4, 0, 3.8, -2.1], ["chest", "shell", 7.8, 2.2, 7.8, 0, 3.7, -2.3], ["chest", "shell", 7.6, 1.6, 7.4, 0, 7.8, -1.6],
    ...[-1.6, 3.7, 7.8].map((y): AddedBlock => ["chest", "bone", 1.4, 1.4, 3, 0, y + 0.6, -6.6, [30, 0, 0]]),
    // the mouth: thick lips, the red, the black, eight great teeth
    ...ring("head", "skin", 4.2, 12, [], 3, 0.6, 2.8), ...ring("head", "skin", 4.6, 12, [], 3, 3.6, 1.8), ...ring("head", "mouth", 3.5, 12, [], 3, 3.2, 1.4), ["head", "nose", 5.8, 5.8, 0.6, 0, 3, 2.4], ["head", "nose", 5.2, 5.2, 0.6, 0, 3, 2.4, [0, 0, 45]],
    ...Array.from({ length: 8 }, (_, i): AddedBlock => {
      const a = i * Math.PI / 4;
      return ["head", "bone", 1.4, 1.8, 1.4, 2.9 * Math.sin(a), 3 + 2.9 * Math.cos(a), 4.4, [0, 0, -i * 45]];
    }),
    // the sand it comes out of
    ["hips", "hat", 15, 1.6, 14, 0, -3.2, -0.6], ["hips", "cloth", 12, 1.6, 12, 0, -1.8, -0.8],
    // the end of its tail comes up behind
    ["tail1", "tail", 3.4, 3, 3.4, 0, 1.6, 0], ["tail1", "tailB", 3.7, 1.4, 3.7, 0, 3.8, 0], ["tail2", "tail", 2.8, 2.6, 2.8, 0, 0.8, 0], ["tail2", "tailB", 3, 1.2, 3, 0, 2.6, 0], ["tail3", "tail", 2, 2, 2, 0, 0, 0], ["tail3", "bone", 1.1, 2.8, 1.1, 0, 2.2, 0],
    // the scythes, forward like a mantis
    ["wr", "bone", 1.2, 2, 5, 0, -1.2, 2.6, [-12, 0, 0]], ["wr", "bone", 1, 1.6, 4.6, 0, -0.8, 6.8, [12, 0, 0]], ["wr", "bone", 0.8, 1.1, 3.4, 0, -2.2, 10.2, [35, 0, 0]],
  ]),

  // ── La Nécropole engloutie ──
  /** The jackal of black stone: a blade in one hand, in the other the scales, a heart against a feather. */
  "Judge of the Dead": boss(1.7, "necropolis", 0, {
    skin: "#35394a", orange: "#35394a", belly: "#2b2f3e", grey: "#2b2f3e", sleeve: "#35394a", glove: "#454a5e", dark: "#e3b13f",
    eye: "#5cf0d8", metal: "#e3b13f", accent: "#2f5a9a", cloth: "#f4ecd8", hat: "#2f5a9a", nose: "#1a1c26", bone: "#e8dfc6", mouth: "#c0303a", prop: "#b8862c", shell: "#454a5e",
  }, [arms(6, 4.8, 2.2, 5.2, 4.8, [2.2, 2, 2.4]), legs(2, 2.6, 6, 5, 2.8)], {
    ...OWN_WEAPON, "hips.0": [6, 2.4, 4, 0, 0.2, 0], "waist.0": [4.6, 3.4, 3.4, 0, 1, 0], "chest.0": [6.4, 1.6, 4, 0, 0.6, 0], "chest.1": [9.4, 4.6, 4.8, 0, 3.4, 0], "neck.0": [2.4, 2.6, 2.4, 0, 0.6, 0],
    "head.0": [4, 4, 4.4, 0, 3, 0], "head.4": [0.4, 0.7, 1.2, -2, 3.8, 1.2], "head.5": [0.4, 0.7, 1.2, 2, 3.8, 1.2],
  }, { chest: [0, 2.6, 0], neck: [0, 5.6, 0.4] }, [
    ["head", "skin", 2.6, 2, 3.6, 0, 2.4, 3.8], ["head", "shell", 1.9, 1.5, 1.8, 0, 2.2, 6.2], ["head", "nose", 1.4, 0.8, 0.5, 0, 2.7, 7.2], ["2head", "metal", 0.3, 0.3, 4.4, 1.35, 1.8, 3.8],
    ["2head", "skin", 1.5, 5.4, 1.8, 1.4, 7.4, -0.6, [0, 0, -6]], ["2head", "metal", 0.8, 4, 0.4, 1.4, 7, 0.4, [0, 0, -6]], ["2head", "skin", 0.8, 1.8, 1.2, 1.7, 10.6, -0.6, [0, 0, -6]],
    ["2head", "hat", 1.3, 6, 3, 2.6, 0.6, -1.2], ...[-1.6, 0, 1.6, 3.2].map((y): AddedBlock => ["2head", "metal", 1.4, 0.5, 3.1, 2.6, y, -1.2]), ["head", "hat", 5, 6, 0.9, 0, 0.8, -2.6], ["head", "metal", 4.4, 0.6, 4.6, 0, 5, 0], ["head", "metal", 0.8, 2, 0.6, 0, 6, 2.2],
    ["chest", "metal", 9.8, 0.9, 5.6, 0, 5.6, 0], ["chest", "accent", 8.6, 0.8, 5.5, 0, 4.7, 0], ["chest", "metal", 7.4, 0.7, 5.4, 0, 4, 0], ["chest", "mouth", 5.4, 0.6, 5.3, 0, 3.4, 0], ["chest", "eye", 1.6, 1.6, 0.4, 0, 2.6, 2.6, [0, 0, 45]],
    ["2chest", "metal", 2.6, 0.5, 0.3, 2.4, 1.8, 2.5, [0, 0, 20]],
    ["hips", "metal", 6.6, 1, 4.6, 0, 1.4, 0], ["hips", "cloth", 6.4, 5, 4.4, 0, -1.6, 0], ["hips", "accent", 2.2, 8.6, 0.6, 0, -3, 2.6], ["hips", "metal", 2.4, 0.7, 0.7, 0, -7, 2.6], ["hips", "metal", 1.2, 1.2, 0.8, 0, 0.4, 2.8, [0, 0, 45]], ["hips", "accent", 1.8, 7, 0.5, 0, -2.4, -2.5],
    ["sh", "metal", 3.2, 1.2, 3.2, 0, 0.6, 0], ["sh", "accent", 2.7, 0.8, 2.7, 0, -3, 0], ["el", "metal", 2.5, 2, 2.5, 0, -3.6, 0], ["el", "accent", 2.6, 0.5, 2.6, 0, -3.6, 0], ["kn", "metal", 2.7, 2.6, 2.7, 0, -1, 0.1], ["an", "metal", 2.9, 0.8, 2.9, 0, 0.6, 0],
    // the scales
    ["wrL", "prop", 0.8, 28, 0.8, 0, 5.6, 2.2], ["wrL", "metal", 1.6, 1.6, 1.6, 0, 19.6, 2.2, [0, 45, 0]], ["wrL", "metal", 9.6, 0.8, 0.8, -2, 18.2, 2.2, [0, 0, 6]],
    ["wrL", "prop", 0.25, 5.4, 0.25, -6.4, 15, 2.2], ["wrL", "metal", 3.4, 0.5, 3.4, -6.4, 12.2, 2.2], ["wrL", "mouth", 1.6, 1.6, 1.4, -6.4, 13.2, 2.2, [0, 0, 45]],
    ["wrL", "prop", 0.25, 5.4, 0.25, 2.4, 15.8, 2.2], ["wrL", "metal", 3.4, 0.5, 3.4, 2.4, 13, 2.2], ["wrL", "cloth", 0.8, 3, 0.3, 2.4, 14.7, 3, [0, 0, -15]],
    // the hooked blade
    ["wrR", "prop", 1.1, 1.1, 8, 0, -1, 1.4], ["wrR", "metal", 1.6, 1.6, 1, 0, -1, -2.8], ["wrR", "metal", 2.6, 1.2, 0.9, 0, -1, 5.4], ["wrR", "metal", 0.8, 1.9, 5, 0, -1, 8.2], ["wrR", "metal", 0.8, 3.6, 2.2, 0, 0.6, 11, [20, 0, 0]], ["wrR", "metal", 0.8, 2.4, 5.4, 0, 2.8, 13.6, [-25, 0, 0]], ["wrR", "eye", 0.9, 0.6, 5, 0, 4, 13.9, [-25, 0, 0]], ["wrR", "accent", 1.2, 1.2, 2, 0, -1, 1],
  ]),

  // ── La Cathédrale noyée ──
  /** The cathedral itself, come down from its roof: spires for a spine, the rose window lit in the chest. */
  "Rose Gargoyle": boss(1.8, "cathedral", 0, {
    skin: "#b9c2ca", orange: "#8f9aa8", belly: "#7c8796", grey: "#7c8796", sleeve: "#a3adb9", glove: "#b9c2ca", dark: "#404653",
    eye: "#c6fff2", metal: "#545d6a", bone: "#d9d0b2", shell: "#cf4452", shellD: "#a3323f", accent: "#5cf0d8", cloth: "#ffd76a", mouth: "#c0406a", hat: "#404653", nose: "#0b0c11", trim: "#e6e0cc", tail: "#8f9aa8", tailB: "#7c8796", pad: "#56723a",
  }, [arms(7, 5, 2.9, 4.4, 4, [3.4, 2.4, 3.6]), legs(3, 3.4, 3, 2.6, 4.4)], {
    "hips.0": [7.4, 3, 6, 0, 0.4, 0], "waist.0": [7, 3.4, 6, 0, 1.2, 0], "chest.0": [8.6, 1.6, 6.6, 0, 0.4, 0], "chest.1": [10.6, 7, 7, 0, 4, 0], "neck.0": [3.4, 2, 3, 0, 0.4, -1],
    "head.0": [4.6, 3.6, 4.4, 0, 1.8, 0], "head.4": [1.1, 0.7, 0.3, -1.2, 2.4, 2.3], "head.5": [1.1, 0.7, 0.3, 1.2, 2.4, 2.3],
  }, { chest: [0, 2.8, 0], neck: [0, 7.4, 2.8], tail1: [0, 0.4, -3], tail2: [0, -1.6, -4.4], tail3: [0, 0.6, -4.4] }, [
    ["head", "skin", 3.2, 1.6, 2.6, 0, 1.2, 3.2], ["head", "nose", 2.6, 0.7, 2.6, 0, 0.2, 2.8], ["head", "metal", 3, 0.8, 2.8, 0, -0.5, 2.6, [12, 0, 0]], ["2head", "bone", 0.5, 1.2, 0.5, 1.1, 0.2, 4.2], ["head", "metal", 4.8, 0.9, 1.4, 0, 3.4, 2],
    ["2head", "bone", 1.2, 1.2, 3, 2, 3.6, -1.4, [20, 15, 0]], ["2head", "bone", 1, 3, 1, 2.6, 5.2, -2.8, [-20, 0, -15]], ["2head", "bone", 0.7, 2.4, 0.7, 3, 7.4, -2.8, [25, 0, 5]], ["2head", "skin", 2.4, 1.4, 0.6, 3.2, 2, -0.8, [0, 20, 25]],
    // the rose window
    ["chest", "nose", 6.6, 6.6, 0.5, 0, 3.8, 3.5], ...ring("chest", "trim", 3.4, 12, [], 3.8, 3.9, 0.8),
    ...Array.from({ length: 8 }, (_, i): AddedBlock => {
      const a = i * Math.PI / 4;
      return ["chest", ["accent", "mouth", "cloth", "mouth"][i % 4], 1.2, 1.5, 0.4, 2.1 * Math.sin(a), 3.8 + 2.1 * Math.cos(a), 3.85, [0, 0, -i * 45]];
    }), ["chest", "cloth", 1.3, 1.3, 0.5, 0, 3.8, 3.9, [0, 0, 45]],
    // the spires
    ["chest", "metal", 3.2, 6, 3.2, 0, 9.4, -2.4], ["chest", "skin", 3.8, 0.8, 3.8, 0, 12.2, -2.4], ["chest", "hat", 2.4, 3, 2.4, 0, 14, -2.4], ["chest", "hat", 1.4, 3, 1.4, 0, 16.6, -2.4], ["chest", "cloth", 0.5, 2.2, 0.5, 0, 19, -2.4], ["chest", "cloth", 1.6, 0.5, 0.5, 0, 19, -2.4], ["chest", "accent", 1, 3, 0.3, 0, 9.6, -0.75],
    ...batWing,
    ["sh", "skin", 4, 2, 4, 0.3, 0.8, 0], ["sh", "hat", 1.4, 2, 1.4, 1, 2.6, 0], ["sh", "pad", 2, 0.4, 3, 0, 1.9, 0.4], ["el", "trim", 3.2, 0.8, 3.2, 0, -0.6, 0], ["el", "metal", 1, 1, 2.4, 0, -1, -2, [25, 0, 0]],
    ...[-1.1, 0, 1.1].map((x): AddedBlock => ["wr", "bone", 0.7, 2, 0.8, x, -3, 1, [-15, 0, 0]]), ["hp", "skin", 4, 2.6, 4.4, 0.2, -1.2, 0.2], ["kn", "trim", 3.6, 0.8, 3.6, 0, -0.4, 0], ["toe", "bone", 0.8, 0.8, 1.4, 1.2, -0.4, 1.8], ["toe", "bone", 0.8, 0.8, 1.4, -1.2, -0.4, 1.8],
    ["hips", "shell", 3, 5, 0.5, 0, -1.6, 3.2], ["hips", "cloth", 3.1, 0.5, 0.6, 0, -3.6, 3.2],
    ["tail1", "tail", 3, 2.8, 5, 0, -0.6, -2, [-20, 0, 0]], ["tail2", "tailB", 2.2, 2, 5, 0, 0, -2, [5, 0, 0]], ["tail3", "tail", 1.6, 1.6, 4, 0, 0.6, -1.6, [15, 0, 0]], ["tail3", "hat", 2.6, 2.6, 2.6, 0, 1.4, -4.2, [45, 0, 0]], ["2hips", "pad", 1.6, 0.4, 2, 2.4, 2, -1.6],
  ]),

  // ── La Forge du colosse ──
  /** The metal giant on its feet again: the furnace in its chest, a hammer, a ladle that runs over. */
  "Forge Colossus": boss(1.5, "foundry", 0.06, {
    skin: "#8b8f93", orange: "#8b8f93", belly: "#3a3436", grey: "#5d6064", sleeve: "#a3512d", glove: "#5d6064", dark: "#3a3436",
    eye: "#fff0a0", metal: "#a9adb1", trim: "#e8b325", accent: "#ff6a1a", bone: "#ffc03a", shell: "#a3512d", shellD: "#8a3f24", hat: "#2b2628", cloth: "#b8b0ae", prop: "#bd6a38", pad: "#5d6064",
  }, [arms(8.6, 6, 3.4, 5, 4.4, [4, 3.2, 4]), legs(3.2, 3.8, 5, 4.2, 5)], {
    ...OWN_WEAPON, "hips.0": [8.6, 3, 5.6, 0, 0.2, 0], "waist.0": [6, 3.8, 5, 0, 1.4, 0], "chest.0": [9, 1.8, 6.6, 0, 0.6, 0], "chest.1": [13, 6.4, 8, 0, 4.4, 0], "neck.0": [3.4, 2, 3.4, 0, 0, 0],
    "head.0": [4.2, 4, 4.4, 0, 2.4, 0], "head.4": [3.2, 0.7, 0.4, 0, 2.8, 2.25], "head.5": null,
  }, { chest: [0, 3.2, 0], neck: [0, 7.6, 1.4] }, [
    ["head", "shell", 4.8, 1.2, 5, 0, 4.4, 0], ["head", "trim", 0.9, 2.4, 4.6, 0, 5.6, -0.2], ["head", "hat", 3.4, 1.4, 0.4, 0, 1.2, 2.3], ...[-1, 0, 1].map((x): AddedBlock => ["head", "metal", 0.4, 1.6, 0.4, x, 1.2, 2.5]), ["2head", "metal", 1, 1.8, 1.8, 2.4, 2.6, 0], ["2head", "shellD", 0.7, 2.6, 0.7, 2.8, 4.6, 0, [0, 0, -15]],
    // the furnace
    ["chest", "hat", 6.8, 5.2, 0.6, 0, 4.2, 4], ["chest", "accent", 5.6, 4, 0.5, 0, 4.2, 4.2], ["chest", "bone", 3.8, 1.8, 0.5, 0, 3.3, 4.35], ...[-2, -0.7, 0.7, 2].map((x): AddedBlock => ["chest", "hat", 0.5, 4.6, 0.5, x, 4.2, 4.6]), ["chest", "metal", 7.6, 0.9, 1.2, 0, 7, 4.2], ["chest", "metal", 7.6, 0.9, 1.2, 0, 1.4, 4.2],
    ["2chest", "shell", 2, 5.6, 0.7, 5, 4.2, 4], ...[2, 4.2, 6.4].map((y): AddedBlock => ["2chest", "metal", 0.6, 0.6, 0.4, 5, y, 4.5]), ["chest", "shell", 13.4, 1.2, 8.4, 0, 7.6, 0], ["chest", "trim", 13.2, 0.7, 8.2, 0, 1.6, 0],
    // chimneys and the great wheel behind
    ["2chest", "hat", 2.2, 6, 2.2, 3.6, 10.8, -2.4], ["2chest", "shell", 2.8, 0.9, 2.8, 3.6, 13.4, -2.4], ["2chest", "accent", 1.5, 0.4, 1.5, 3.6, 13.9, -2.4], ["2chest", "cloth", 2.2, 1.8, 2.2, 3.8, 15.4, -2.6, [0, 25, 0]], ["2chest", "cloth", 2.8, 2.2, 2.8, 4.4, 17.6, -3, [0, 50, 0]],
    ...ring("chest", "prop", 3.8, 10, [], 4, -5, 1.6), ...ring("chest", "shellD", 5.2, 20, Array.from({ length: 10 }, (_, i) => 2 * i + 1), 4, -5, 1.5), ["chest", "metal", 2.4, 2.4, 1.8, 0, 4, -5, [0, 0, 45]], ["chest", "prop", 7, 1, 1, 0, 4, -5], ["chest", "prop", 1, 7, 1, 0, 4, -5],
    ["waist", "metal", 6.6, 0.8, 5.6, 0, 0.6, 0], ["waist", "metal", 6.6, 0.8, 5.6, 0, 2.2, 0], ["waist", "accent", 6.2, 0.4, 5.2, 0, 1.4, 0], ["hips", "trim", 9, 0.9, 6, 0, 1.4, 0], ["hips", "shell", 3.6, 3.4, 1, 0, -1, 3],
    ["sh", "shell", 5.4, 3.4, 5.8, 0.6, 1, 0, [0, 0, -10]], ["sh", "trim", 5.6, 0.7, 6, 0.4, -0.6, 0, [0, 0, -10]], ["sh", "metal", 1.2, 1.2, 1.2, 1.2, 3, 0], ["el", "metal", 4.2, 1.4, 4.2, 0, 0, 0], ["el", "hat", 3.6, 0.7, 3.6, 0, -2.6, 0], ["el", "metal", 0.7, 4, 0.7, 2, -2.2, 0],
    ["hp", "shell", 4.4, 3, 4.6, 0.2, -1.8, 0.2], ["kn", "metal", 4.2, 1.8, 4.6, 0, 0, 0.2], ["kn", "shell", 4.4, 2.4, 4.6, 0, -2.6, 0.1], ["kn", "trim", 4.5, 0.5, 4.7, 0, -1.6, 0.1],
    // the hammer
    ["wrR", "hat", 1.3, 1.3, 13, 0, -1.6, 3.4], ["wrR", "metal", 5, 6.6, 4.6, 0, -1.6, 10], ["wrR", "shellD", 5.4, 1.2, 5, 0, 1.4, 10], ["wrR", "shellD", 5.4, 1.2, 5, 0, -4.6, 10], ["wrR", "accent", 5.1, 0.5, 4.7, 0, -3.4, 10],
    // the ladle
    ["wrL", "hat", 0.6, 2.4, 0.6, -2.2, -3.6, 0], ["wrL", "hat", 0.6, 2.4, 0.6, 2.2, -3.6, 0], ["wrL", "hat", 5.2, 4, 5.2, 0, -6.2, 0], ["wrL", "trim", 5.6, 0.7, 5.6, 0, -4.6, 0], ["wrL", "bone", 4.6, 0.5, 4.6, 0, -4.1, 0], ["wrL", "accent", 1.2, 3.4, 0.6, 0.6, -5.8, 2.8], ["wrL", "bone", 0.6, 1.8, 0.7, 0.6, -5, 2.85],
  ]),

  // ── La Cité du réacteur mort ──
  /** The reactor walking off with its cooling towers: a lit core in a cage, on eight legs. */
  "Core Crawler": boss(1.7, "junction", 0.08, {
    skin: "#343c4e", orange: "#e6dfd2", belly: "#a86cff", grey: "#343c4e", sleeve: "#c2703d", glove: "#343c4e", dark: "#1d212c",
    eye: "#dcc4ff", accent: "#a86cff", bone: "#dcc4ff", metal: "#8f887e", trim: "#1d212c", cloth: "#e9e4f2", shell: "#c2703d", shellD: "#8a4a28", hat: "#c3bcae", mouth: "#e8b325", prop: "#4a5570",
  }, [arms(6, 3, 1.5, 4.6, 4.6, [2.4, 1.6, 2.4]), legs(3.2, 1.9, 4, 4, 2.4)], {
    "hips.0": [8.4, 2.6, 8.4, 0, 0.4, 0], "waist.0": [5.8, 1.6, 5.8, 0, 1.4, 0], "chest.0": [6, 5.6, 6, 0, 2.6, 0], "chest.1": [9, 1.8, 9, 0, 6.2, 0], "neck.0": null,
    "head.0": [5.4, 2.6, 5, 0, 1.4, 0], "head.4": [1.4, 1.4, 0.4, -1.1, 1.5, 2.6], "head.5": [0.8, 0.8, 0.4, 0.8, 1.9, 2.6],
  }, { neck: [0, 7, 0.8] }, [
    ["head", "eye", 0.6, 0.6, 0.4, 1.9, 1.4, 2.6], ["head", "eye", 0.5, 0.5, 0.4, 0.7, 0.8, 2.6], ["head", "trim", 5.8, 0.6, 5.4, 0, 0.2, 0], ["head", "mouth", 5.6, 0.5, 5.2, 0, 2.7, 0],
    // the rods, pulled out at different heights
    ...[[-1.6, -1, 5], [0, -1.4, 7.4], [1.6, -1, 3.8], [-0.8, 0.8, 3.4], [0.9, 0.7, 5.6]].flatMap(([x, z, h]): AddedBlock[] => [["head", "metal", 0.8, h, 0.8, x, 2.6 + h / 2, z], ["head", "accent", 1.1, 1, 1.1, x, 2.8 + h, z]]),
    // the cage round the core
    ...Array.from({ length: 12 }, (_, i): AddedBlock => {
      const a = i * Math.PI / 6;
      return ["chest", i % 3 ? "trim" : "orange", i % 3 ? 0.6 : 1.3, 5.6, 0.8, 4 * Math.sin(a), 2.6, 4 * Math.cos(a), [0, i * 30, 0]];
    }),
    ["chest", "bone", 3.4, 3.6, 6.4, 0, 2.6, 0], ["chest", "bone", 6.4, 3.6, 3.4, 0, 2.6, 0], ...disc("chest", "mouth", 4.7, 12, [], 5.2, 0.5, 0), ["chest", "trim", 7, 0.6, 7, 0, 7.3, 0],
    ["waist", "orange", 9.4, 1.6, 9.4, 0, 1.4, 0], ["waist", "metal", 7.4, 1, 10.4, 0, 1.4, 0], ["hips", "shell", 6.4, 1.6, 6.4, 0, -1.4, 0], ["hips", "accent", 3.6, 1.2, 3.6, 0, -2.6, 0],
    ...tower, ["2chest", "prop", 4, 1.2, 1.6, 5.4, 3.4, -3.4, [0, 30, 0]], ["2chest", "shell", 0.9, 0.9, 5, 4.4, 7.6, -3, [0, -20, 0]],
    ["chest", "mouth", 2.8, 2.6, 0.4, 0, 6, 4.7, [0, 0, 45]], ["chest", "trim", 0.6, 1.4, 0.4, 0, 6.3, 5], ["chest", "trim", 0.6, 0.5, 0.4, 0, 5, 5],
    // six more legs
    ...[[4, -28], [-0.6, 0], [-5, 28]].flatMap(([z, turn]): AddedBlock[] => [
      ["2hips", "prop", 7, 1.3, 1.5, 6.8, 2.2, z * 1.15, [0, turn, 28]], ["2hips", "shell", 1.9, 1.9, 1.9, 9.8, 3.8, z * 1.4], ["2hips", "skin", 1.4, 8, 1.4, 11.2, -0.4, z * 1.5, [0, 0, 18]], ["2hips", "metal", 0.9, 5.4, 0.9, 12.6, -6.6, z * 1.55, [0, 0, 4]],
    ]),
    ["kn", "shell", 2.4, 1.8, 2.4, 0, 0, 0], ["hp", "prop", 2.3, 2, 2.3, 0, -1.6, 0], ["sh", "metal", 2.8, 2.2, 2.8, 0, 0, 0], ["el", "metal", 2.2, 1.6, 2.2, 0, 0, 0], ["el", "accent", 1.7, 0.5, 1.7, 0, -2.6, 0],
    ["wr", "orange", 0.8, 3.2, 1.2, 1.2, -2.8, 0, [0, 0, 12]], ["wr", "orange", 0.8, 3.2, 1.2, -1.2, -2.8, 0, [0, 0, -12]], ["wr", "accent", 1, 1, 1, 0, -2, 0, [0, 45, 0]],
  ]),

  // ── La Porte du ciel ──
  /** What came through the ring: a piece of night with a sun going round its waist, a rocket in its fist. */
  "Star Eater": boss(1.5, "launchsite", 0.1, {
    skin: "#3f45a0", orange: "#363b8c", belly: "#282c6c", grey: "#282c6c", sleeve: "#4d55b8", glove: "#7a62cc", dark: "#171a36",
    eye: "#9ffcff", accent: "#ff8a2c", bone: "#ffd76a", cloth: "#ffffff", metal: "#eef1ec", shell: "#e8742c", nose: "#07081a", trim: "#4fe0e0", hat: "#7a62cc", prop: "#6e7c80", mouth: "#e8742c",
  }, [arms(6, 4.8, 1.8, 6.4, 6, [2, 2, 2.2])], {
    ...NO_LEGS, ...OWN_WEAPON, "hips.0": [4.6, 3, 3.4, 0, 0, 0], "waist.0": [3.4, 3.4, 2.8, 0, 1.2, 0], "chest.0": [5.4, 1.8, 3.6, 0, 0.6, 0], "chest.1": [9, 4.6, 4.8, 0, 3.6, 0], "neck.0": [1.8, 3, 1.8, 0, 0.4, 0],
    "head.0": [4, 5.4, 4, 0, 3.6, 0], "head.4": [1.1, 1.8, 0.3, -1, 4.2, 2.1], "head.5": [1.1, 1.8, 0.3, 1, 4.2, 2.1],
  }, { hips: [0, 12, 0], chest: [0, 2.8, 0], neck: [0, 5.8, 0.6] }, [
    ["2head", "eye", 0.5, 1, 0.3, 1.7, 2.4, 2.1], ["head", "nose", 2.8, 1.2, 1, 0, 0.9, 1.4], ["head", "skin", 2.6, 1.6, 3.2, 0, 6.8, -0.2],
    // the crown: pieces of the launch ring
    ...[-64, -34, 0, 34, 64].map((deg, i): AddedBlock => {
      const a = deg * Math.PI / 180, r = 5.2 + (i % 2 ? 0 : 0.5);
      return ["head", i === 1 ? "shell" : "metal", 1.5, i % 2 ? 2.4 : 3.4, 1, r * Math.sin(a), 4 + r * Math.cos(a), -1.6, [0, 0, -deg]];
    }),
    ...[-49, -17, 17, 49].map((deg): AddedBlock => ["head", "trim", 0.5, 1.6, 0.5, 4.4 * Math.sin(deg * Math.PI / 180), 4 + 4.4 * Math.cos(deg * Math.PI / 180), -1.6, [0, 0, -deg]]),
    // the hole in the chest
    ["chest", "nose", 3.4, 3.4, 0.4, 0, 3.4, 2.4, [0, 0, 45]], ...ring("chest", "accent", 1.9, 10, [], 3.4, 2.6, 0.7), ["chest", "cloth", 0.7, 0.7, 0.4, 0, 3.4, 2.7, [0, 0, 45]], ["chest", "accent", 6, 0.35, 0.4, 0, 3.4, 2.75, [0, 0, 20]],
    // the burning disc
    ...disc("waist", "bone", 6, 16, [], 0.8, 1.3, 0.22), ...disc("waist", "accent", 7.7, 18, [5], 0.8, 1.5, 0.22), ...disc("waist", "shell", 9.6, 20, [2, 3, 8, 14], 0.8, 1, 0.22), ["waist", "cloth", 1.6, 1.6, 1.6, 10.6, 3.2, 3, [30, 30, 0]], ["waist", "trim", 1, 1, 1, -10.4, -1.6, -3, [30, 30, 0]],
    // it frays out into nothing
    ["hips", "skin", 5.4, 2.4, 4, 0, -2, 0, [0, 10, 0]], ["hips", "grey", 4, 3, 3, 0.3, -4.2, 0, [0, -10, 0]], ["hips", "sleeve", 2.8, 3, 2.2, -0.2, -6.6, 0.2, [0, 20, 0]], ["hips", "hat", 1.8, 2.6, 1.6, 0.2, -8.8, 0], ["hips", "trim", 0.8, 2, 0.8, 0, -10.8, 0], ["hips", "sleeve", 1, 4, 0.8, 2.4, -4.6, 0.6, [0, 0, 12]], ["hips", "sleeve", 0.9, 5, 0.8, -2.4, -5, -0.6, [0, 0, -10]],
    ["2chest", "sleeve", 1.4, 9, 0.6, 3.2, 0.4, -2.8, [0, 0, 6]], ["chest", "hat", 2, 11, 0.6, 0, -0.6, -2.9],
    ...[[-3, 5, 2.45], [3.4, 1.8, 2.45], [-3.6, 2, 2.45], [2.6, 5.4, 2.45], [-1.6, 5.6, -2.45], [2, 2, -2.5]].map(([x, y, z]): AddedBlock => ["chest", "cloth", 0.4, 0.4, 0.2, x, y, z]),
    ["sh", "hat", 3.4, 2.6, 3.4, 0.2, 0.4, 0, [0, 0, -20]], ["sh", "trim", 1, 2.6, 1, 1.2, 2.6, 0, [0, 0, -25]], ["sh", "cloth", 0.35, 0.35, 0.2, 0.3, -3, 0.95], ["el", "cloth", 0.35, 0.35, 0.2, -0.3, -1.8, 0.9], ["el", "hat", 2, 2.4, 2, 0, -5, 0], ["el", "trim", 0.5, 2.6, 0.5, 0, 0.4, -1.2, [25, 0, 0]],
    ...[-0.8, 0, 0.8].map((x): AddedBlock => ["wrL", "trim", 0.5, 3.6, 0.6, x, -3.4, 0.3, [-10, 0, x * 14]]),
    // the rocket
    ["wrR", "metal", 3.2, 3.2, 11, 0, -1, 4], ["wrR", "metal", 2.5, 2.5, 2, 0, -1, 10.4], ["wrR", "shell", 1.6, 1.6, 2, 0, -1, 12.3], ["wrR", "prop", 0.5, 0.5, 1.6, 0, -1, 14], ["wrR", "shell", 3.3, 3.3, 1.1, 0, -1, 7.2], ["wrR", "nose", 0.3, 1.2, 1.2, 1.6, -1, 5.2], ["wrR", "nose", 0.3, 1.2, 1.2, -1.6, -1, 5.2], ["wrR", "prop", 2.3, 2.3, 1.4, 0, -1, -2.2], ["wrR", "accent", 1.8, 1.8, 1.4, 0, -1, -3.5], ["wrR", "bone", 1.1, 1.1, 2, 0, -1, -5],
    ["wrR", "shell", 6, 0.5, 3, 0, -1, -0.4], ["wrR", "shell", 0.5, 6, 3, 0, -1, -0.4], ["wrR", "glove", 3.8, 3.8, 1, 0, -1, 1.8],
  ]),
};

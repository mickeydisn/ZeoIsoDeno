/**
 * The small beasts of the dungeons, one each (dungeonCatalogue.ts), in the menu with the monsters and built as they
 * are (monsters.ts). None stands like a man: on four legs the arms of the rig are the forelegs, on wings they beat.
 */
import { arms, legs, monster, OWN_WEAPON } from "./monsters.ts";
import type { AddedBlock, SpeciesDef } from "./species.ts";
import { D2R } from "./constants.ts";

/** A solar panel for a wing: its frame, its cells, turned by `turn` degrees in its own plane. */
function panel(x: number, y: number, z: number, w: number, h: number, turn: number, columns: number, rows: number): AddedBlock[] {
  const c = Math.cos(turn * D2R), s = Math.sin(turn * D2R);
  const at = (role: string, bw: number, bh: number, d: number, u: number, v: number): AddedBlock => ["2chest", role, bw, bh, d, x + u * c - v * s, y + u * s + v * c, z, [0, 0, turn]];
  const cw = w / columns, ch = h / rows, out = [at("metal", w + 0.5, h + 0.5, 0.35, 0, 0)];
  for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) out.push(at((i + k) % 3 ? "accent" : "hat", cw - 0.3, ch - 0.3, 0.6, (i + 0.5) * cw - w / 2, (k + 0.5) * ch - h / 2));
  return out;
}

/** None holds a stick: in the attacks a short trail follows the right paw. */
const critter = (...of: Parameters<typeof monster>): SpeciesDef => {
  const made = monster(...of);
  return { ...made, stick: 0.5, shape: { ...made.shape, ...OWN_WEAPON } };
};

const NO_ARMS = { "sh.0": null, "el.0": null, "wr.0": null };

export const CRITTERS: Record<string, SpeciesDef> = {
  /** Les Tertres des Premiers: a toad as wide as it is long, a garden of mushrooms on its back. */
  "Bog Toad": critter("barrows", 0.3, {
    skin: "#8a9a3c", orange: "#8a9a3c", belly: "#7a8a34", grey: "#7a8a34", sleeve: "#8a9a3c", glove: "#a8b454", dark: "#a8b454",
    eye: "#ffb52e", nose: "#1c1814", muzzle: "#f0d890", mouth: "#c0485a", bone: "#ece3c8", cloth: "#c8402e", shell: "#5f6e28", hat: "#a86a3a",
  }, [arms(3.7, 0, 1.4, 1.8, 1.8, [2.4, 0.8, 2.8]), legs(3.6, 1.8, 1.4, 1, 2.6)], {
    "hips.0": [6.6, 3.4, 4.6, 0, 0.8, 0], "waist.0": [7.8, 4.4, 5, 0, 0.6, 2.2], "chest.0": null, "chest.1": [7, 3.6, 4, 0, 0.6, 0], "neck.0": null,
    "head.0": [7.6, 2.2, 5, 0, 1.4, 0.6], "head.4": [1.3, 1.3, 0.3, -2.3, 3.4, 1.35], "head.5": [1.3, 1.3, 0.3, 2.3, 3.4, 1.35],
  }, { hips: [0, 3.8, -2.6], chest: [0, 0, 4.4], neck: [0, 0.6, 1.8] }, [
    ["2head", "skin", 2, 2, 2.2, 2.3, 3.2, 0.2], ["2head", "nose", 1, 0.35, 0.2, 2.3, 3.4, 1.55], ["head", "nose", 7.2, 0.5, 4.8, 0, 0.1, 0.7], ["head", "muzzle", 7.2, 1.4, 4.6, 0, -0.8, 0.6], ["head", "muzzle", 4.6, 1.8, 2, 0, -1.6, 1.8], ["2head", "nose", 0.4, 0.4, 0.2, 0.6, 2, 3.15],
    ["head", "mouth", 1.4, 0.4, 1.6, 1.6, 0, 3.6], ["head", "mouth", 1.4, 1.6, 0.4, 1.6, -0.8, 4.3],
    ["hp", "skin", 2.4, 3, 4.4, 0.4, 0.2, 0.6], ["hp", "shell", 2.5, 0.8, 1.2, 0.4, 1.5, 0.2], ["toe", "dark", 0.7, 0.6, 1.8, 1, -0.4, 1.6], ["toe", "dark", 0.7, 0.6, 1.8, -1, -0.4, 1.6], ["wr", "glove", 0.6, 0.6, 1.4, 0.9, -0.5, 1.8], ["wr", "glove", 0.6, 0.6, 1.4, -0.9, -0.5, 1.8],
    ...[[-2.6, 2.9, 0.6, 1.2], [2.4, 2.9, 3, 1.4], [0.6, 2.9, 4, 0.9], [-1.6, 2.9, 3.6, 0.8]].map(([x, y, z, w]): AddedBlock => ["waist", "shell", w, 0.5, w, x, y, z]),
    ["hips", "bone", 0.9, 2.6, 0.9, -0.8, 3.6, 0, [0, 0, 8]], ["hips", "cloth", 3.4, 1.1, 3.4, -1, 5.2, 0, [0, 0, 8]], ["hips", "cloth", 2, 0.7, 2, -1.1, 6, 0, [0, 0, 8]], ["hips", "bone", 0.7, 0.3, 0.7, -0.2, 5.9, 0.9, [0, 0, 8]], ["hips", "bone", 0.6, 0.3, 0.6, -2.1, 5.6, 0.9, [0, 0, 8]],
    ["waist", "bone", 0.7, 1.8, 0.7, 1.8, 3.6, 1, [0, 0, -12]], ["waist", "cloth", 2.2, 0.9, 2.2, 2, 4.7, 1, [0, 0, -12]], ["hips", "bone", 0.6, 1.4, 0.6, 1.8, 3, -1.4], ["hips", "hat", 1.8, 0.7, 1.8, 1.8, 3.9, -1.4],
  ]),

  /** Le Camp des sables: bald neck, dirty ruff, the wings held like a coat. */
  "Carrion Vulture": critter("camp", 0.15, {
    skin: "#e08a86", orange: "#4a3a3a", belly: "#5a4844", grey: "#d8b46a", sleeve: "#3a2e30", glove: "#2c2326", dark: "#d8b46a",
    eye: "#fff06a", nose: "#2a1c1c", bone: "#f0e6d0", cloth: "#f4eee2", shell: "#5a4844", shellD: "#3a2e30", hat: "#2c2326", metal: "#e3b13f", tail: "#3a2e30", accent: "#a8442f",
  }, [arms(3, 2.4, 1.1, 3.4, 3, [0.9, 2.4, 1.6]), legs(1.1, 1, 2.6, 2, 1.7)], {
    "hips.0": [4, 3.6, 4.6, 0, 1.2, -0.6], "waist.0": [4.4, 3, 4.6, 0, 1, 0], "chest.0": null, "chest.1": [5, 3.2, 4.6, 0, 1.4, 0],
    "neck.0": [1.3, 3, 1.3, 0, 1, 0.4], "head.0": [2.3, 2.1, 2.8, 0, 3.2, 1], "head.4": [0.3, 0.7, 0.7, -1.2, 3.5, 1.5], "head.5": [0.3, 0.7, 0.7, 1.2, 3.5, 1.5],
  }, { chest: [0, 1.6, 0.8], neck: [0, 2.6, 2.2], tail1: [0, 1, -2.8] }, [
    ["head", "nose", 1.4, 1.2, 1.6, 0, 3, 3], ["head", "bone", 1.1, 1.1, 1.4, 0, 2.9, 4.2], ["head", "bone", 0.9, 1.4, 0.7, 0, 2.1, 4.9], ["head", "skin", 0.6, 1.4, 0.4, 0, 1.7, 3], ["2head", "hat", 0.7, 0.3, 1.4, 0.9, 4.3, 1.3, [0, 0, -15]], ["head", "hat", 0.4, 1.6, 0.4, 0, 4.8, 0, [-35, 0, 0]],
    ["chest", "cloth", 4.6, 1.5, 3.6, 0, 3.1, 1.2, [15, 0, 0]], ["chest", "cloth", 3.4, 1.4, 2.8, 0, 3.9, 1.8, [15, 0, 0]], ["2chest", "cloth", 1.2, 1.8, 1.2, 1.7, 2.2, 2.6, [0, 0, 15]], ["chest", "shell", 5.4, 2, 4, 0, 3, -1.2, [-15, 0, 0]],
    // the feathers, from the shoulder to the ground
    ["sh", "shell", 1.5, 3.8, 4.2, 0.3, -1.4, -1.2], ["sh", "shellD", 0.9, 3.6, 2, 0.4, -2.6, -3.4], ["el", "shellD", 1.2, 3.6, 4.4, 0.3, -1.2, -1.6], ["el", "hat", 0.7, 4.2, 1.6, 0.3, -2.4, -4.2, [10, 0, 0]], ["wr", "hat", 0.8, 3.4, 1.2, 0.3, -1.6, 0.4], ["wr", "hat", 0.8, 3.8, 1.2, 0.3, -1.8, -1.1], ["wr", "hat", 0.8, 3.4, 1.2, 0.3, -1.6, -2.6],
    ["tail1", "tail", 3.6, 0.7, 4, 0, -0.6, -1.6, [-25, 0, 0]], ["2tail1", "hat", 1, 0.6, 3, 1.4, -2, -4, [-25, -8, 0]], ["tail1", "hat", 1, 0.6, 3.6, 0, -2.2, -4.2, [-25, 0, 0]],
    ["toe", "dark", 0.5, 0.6, 1.8, 0.6, -0.5, 1.6, [0, 20, 0]], ["toe", "dark", 0.5, 0.6, 1.8, -0.6, -0.5, 1.6, [0, -20, 0]], ["hp", "shell", 2, 2.2, 2.4, 0, -0.6, 0],
    ["chest", "accent", 0.4, 1.8, 0.3, -0.8, 1.2, 2.5, [0, 0, 20]], ["chest", "accent", 0.4, 1.8, 0.3, 0.8, 1.2, 2.5, [0, 0, -20]], ["chest", "metal", 1.5, 1.5, 0.4, 0, 0.2, 2.6, [0, 0, 45]],
  ]),

  /** La Nécropole engloutie: a cobra that keeps its jar, and the jar walks. */
  "Urn Cobra": critter("necropolis", 0.1, {
    skin: "#c8552e", orange: "#c8552e", belly: "#ead9b0", grey: "#d8c08a", sleeve: "#c8552e", glove: "#c8552e", dark: "#d8c08a",
    eye: "#7dff9e", nose: "#1a1c26", metal: "#e3b13f", accent: "#2f5a9a", bone: "#fdf6e0", mouth: "#e0304a", muzzle: "#f0b45a", trim: "#8a7448",
  }, [legs(1.6, 1.3, 1, 0.8, 2)], {
    ...NO_ARMS, "hips.0": [4.6, 1.4, 4.6, 0, 0.2, 0], "waist.0": [6.6, 3.4, 6.6, 0, 1.6, 0], "chest.0": null, "chest.1": [2.2, 3, 2, 0, 1.2, 0],
    "neck.0": [2.4, 5.4, 1.8, 0, 2.2, 0], "head.0": [2.8, 1.7, 3.4, 0, 0.9, 1.1], "head.4": [0.3, 0.7, 0.8, -1.4, 1.2, 1.8], "head.5": [0.3, 0.7, 0.8, 1.4, 1.2, 1.8],
  }, { chest: [0, 5, -0.2], neck: [0, 2.6, 0], head: [0, 5, 0.4] }, [
    ["waist", "belly", 5.6, 1.1, 5.6, 0, 3.8, 0], ["waist", "belly", 4.2, 1, 4.2, 0, 4.7, 0], ["waist", "metal", 5, 0.7, 5, 0, 5.4, 0], ["waist", "nose", 4, 0.2, 4, 0, 5.75, 0], ["waist", "accent", 6.8, 0.6, 6.8, 0, 2.9, 0], ["waist", "metal", 6.8, 0.4, 6.8, 0, 0.3, 0], ["hips", "trim", 5.2, 0.5, 5.2, 0, 0.7, 0],
    // the painted eye, the crack
    ["waist", "accent", 2.6, 1.1, 0.3, 0, 1.6, 3.35], ["waist", "eye", 0.9, 0.9, 0.4, 0, 1.6, 3.4], ["waist", "accent", 0.4, 1, 0.3, -0.8, 0.8, 3.35, [0, 0, -15]], ["waist", "nose", 0.3, 1.8, 0.2, 2.3, 1.9, 3.3, [0, 0, 25]], ["waist", "nose", 0.3, 1.2, 0.2, 2.2, 0.8, 3.3, [0, 0, -30]], ["2waist", "metal", 0.8, 2.4, 1, 3.8, 3.2, 0], ["2waist", "metal", 1.2, 0.7, 1, 3.4, 4.4, 0],
    // the hood
    ["neck", "skin", 8.4, 3, 1, 0, 3, -0.4], ["neck", "skin", 6.8, 1.6, 1, 0, 5, -0.4], ["neck", "skin", 6.2, 1.8, 1, 0, 0.8, -0.4], ["neck", "muzzle", 2.6, 6.2, 0.4, 0, 2.4, 0.85], ...[0, 1.5, 3, 4.5].map((y): AddedBlock => ["neck", "skin", 2.65, 0.4, 0.45, 0, y, 0.9]), ["2neck", "metal", 1.7, 2.2, 0.3, 2.7, 3, 0.15], ["2neck", "nose", 0.8, 1.1, 0.3, 2.7, 3, 0.25], ["neck", "accent", 1.6, 5, 0.3, 0, 2.8, -1],
    ["head", "muzzle", 2.4, 0.5, 2.8, 0, -0.2, 1.1], ["2head", "bone", 0.35, 1.1, 0.35, 0.8, -0.5, 2.6], ["head", "mouth", 0.4, 0.2, 2, 0, -0.1, 3.4], ["2head", "mouth", 0.25, 0.2, 0.9, 0.25, -0.1, 4.6, [0, 25, 0]], ["head", "metal", 1.4, 0.4, 1.4, 0, 1.9, 0.8], ["2head", "nose", 0.3, 0.3, 0.2, 0.6, 1.2, 2.85],
  ]),

  /** La Cathédrale noyée: a hermit crab in a fallen bell. */
  "Bell Crab": critter("cathedral", 0.12, {
    skin: "#b7d3dc", orange: "#b7d3dc", belly: "#dfeaea", grey: "#8fb2c0", sleeve: "#b7d3dc", glove: "#b7d3dc", dark: "#7396a6",
    eye: "#1c1814", shell: "#e0aa44", shellD: "#8a6420", metal: "#c98f30", accent: "#5cf0d8", bone: "#eef6f4", trim: "#7d6128", pad: "#56723a", mouth: "#e88a78",
  }, [arms(4, 0.4, 1.2, 1.4, 1.2, [2, 1.6, 2]), legs(1.9, 1.1, 1.2, 1, 1.4)], {
    "hips.0": [6, 2, 5.4, 0, 0.3, 0.4], "waist.0": [5.4, 1.8, 4, 0, 0.2, 1.8], "chest.0": null, "chest.1": [5.4, 1.8, 2.6, 0, 0.3, 0], "neck.0": null,
    "head.0": [3.8, 1.6, 2, 0, 0.5, 0], "head.4": [1.1, 1.1, 1.1, -1.1, 3.1, 1], "head.5": [1.1, 1.1, 1.1, 1.1, 3.1, 1],
  }, { chest: [0, 0.2, 3], neck: [0, 0.2, 1.6] }, [
    ["2head", "skin", 0.5, 2.2, 0.5, 1.1, 2, 0.8], ["2head", "bone", 0.4, 0.4, 0.3, 1.3, 3.4, 1.5], ["2head", "mouth", 0.6, 1.2, 0.5, 0.6, -0.4, 1.1, [0, 0, 12]], ["2head", "skin", 0.3, 0.3, 3, 1.8, 1.2, 2, [-25, 25, 0]],
    // the bell, a little askew, green where the water stood
    ...([["shellD", 10.4, 1, 2.2], ["metal", 9.2, 1.2, 3.2], ["metal", 7.8, 1.4, 4.4], ["metal", 7, 3.4, 6.6], ["shell", 7.2, 0.6, 5.4], ["shell", 7.2, 0.6, 8], ["metal", 6, 1.2, 8.9], ["metal", 4, 0.8, 9.8]] as const).map(([role, w, h, y]): AddedBlock => ["hips", role, w, h, w, 0.12 * (y - 2), y, -1.6 - 0.16 * (y - 2), [-9, 0, -7]]),
    ["2hips", "trim", 0.6, 1.6, 0.8, 0.9, 10.6, -3, [-9, 0, 0]], ["hips", "trim", 2.8, 0.6, 0.8, 0.9, 11.5, -3.1, [-9, 0, -7]],
    ["hips", "accent", 0.35, 2.6, 0.3, 2, 5.6, 1.9, [-9, 0, 22]], ["hips", "accent", 0.35, 1.8, 0.3, 1.2, 7.4, 1.5, [-9, 0, -28]], ["hips", "pad", 2.4, 0.4, 2.2, -1.6, 9.2, -2.2, [-9, 0, -7]], ["hips", "pad", 0.7, 3.4, 0.4, -2.4, 7.4, 1.3, [-9, 0, -5]], ["hips", "bone", 1.1, 1.1, 0.6, -2.6, 3.6, 2.7], ["hips", "bone", 0.8, 0.8, 0.6, -1.7, 4.4, 2.6],
    ...[[2, 24], [0, 0], [-2.2, -24]].flatMap(([z, turn]): AddedBlock[] => [["2hips", "grey", 3.4, 0.9, 0.9, 4.4, 0.7, z, [0, -turn, 22]], ["2hips", "dark", 0.8, 4.2, 0.8, 6.2, -1.3, z * 1.3, [0, 0, 14]]]),
    // one claw to work, one to close the door
    ["wrR", "skin", 3.6, 3.4, 2.4, 0.6, -1.6, 1.4], ["wrR", "bone", 1.4, 1.2, 3.2, 1.6, -0.6, 3.6, [0, -10, 0]], ["wrR", "bone", 1.2, 1.2, 2.8, 0, -2.6, 3.4, [0, 12, 0]], ["wrR", "mouth", 2.4, 0.4, 2.5, 0.6, -0.2, 1.4], ["wrL", "bone", 0.7, 0.8, 1.8, -0.5, -0.6, 1.8, [0, 10, 0]], ["wrL", "bone", 0.7, 0.8, 1.6, 0.5, -1, 1.7, [0, -10, 0]],
  ]),

  /** La Forge du colosse: a hound of ash with the fire still in, showing between its iron ribs. */
  "Cinder Hound": critter("foundry", 0.05, {
    skin: "#b9b1ad", orange: "#b9b1ad", belly: "#ff6a1a", grey: "#a39a97", sleeve: "#a39a97", glove: "#4a4346", dark: "#4a4346",
    eye: "#ffe08a", accent: "#ff6a1a", bone: "#ffc03a", hat: "#4a4346", metal: "#6f7478", nose: "#2b2628", cloth: "#dcd5d0", trim: "#e8b325", tail: "#ff6a1a",
  }, [arms(2.2, -0.2, 1.5, 2.8, 2.2, [1.9, 1.4, 2.5]), legs(1.7, 1.5, 2.6, 2, 1.9)], {
    "hips.0": [4, 3.2, 3.6, 0, 0.4, 0], "waist.0": [3, 2.6, 4.4, 0, -0.4, 2.8], "chest.0": null, "chest.1": [5, 4.4, 4.6, 0, 0.4, 0],
    "neck.0": [2.8, 3, 2.8, 0, 0.2, -0.6], "head.0": [3.4, 2.8, 3.2, 0, 1.6, 0.6], "head.4": [0.9, 0.5, 0.3, -1, 2.1, 2.3], "head.5": [0.9, 0.5, 0.3, 1, 2.1, 2.3],
  }, { hips: [0, 6, -3.6], chest: [0, -0.4, 6], neck: [0, 2.2, 1.8], tail1: [0, 1.4, -1.6], tail2: [0, 1.6, -1.8], tail3: [0, 1.8, -0.8] }, [
    ["head", "skin", 2.2, 1.3, 2.8, 0, 1.4, 3.4], ["head", "nose", 1.2, 0.7, 0.5, 0, 1.9, 4.8], ["head", "accent", 1.8, 0.5, 2.6, 0, 0.5, 3.2], ["head", "hat", 2, 0.7, 2.8, 0, -0.1, 3, [10, 0, 0]], ...[2.6, 3.5, 4.4].map((z): AddedBlock => ["2head", "cloth", 0.3, 0.6, 0.4, 0.9, 0.6, z]),
    ["2head", "skin", 1, 2.4, 1.2, 1.2, 3.8, -0.4, [-20, 0, -12]], ["2head", "accent", 0.5, 1.6, 0.3, 1.2, 3.7, 0.2, [-20, 0, -12]], ["head", "accent", 0.3, 0.3, 1.8, 0, 3.05, 0.8],
    ["neck", "metal", 3.6, 1.2, 3.6, 0, 0.6, -0.4, [-20, 0, 0]], ...[-1.9, 1.9].map((x): AddedBlock => ["neck", "trim", 0.8, 0.8, 0.8, x, 0.6, -0.4, [0, 0, 45]]), ["neck", "metal", 0.8, 1.4, 0.4, 0, -0.8, 1.6], ["neck", "metal", 0.4, 1.4, 0.8, 0, -1.9, 1.7], ["neck", "metal", 0.8, 1.2, 0.4, 0, -2.8, 1.8],
    ...[1.2, 2.6, 4].flatMap((z): AddedBlock[] => [["2waist", "hat", 0.5, 3, 0.7, 1.6, -0.4, z, [0, 0, 6]], ["waist", "hat", 3.6, 0.6, 0.7, 0, 1.1, z]]), ["waist", "metal", 1, 0.8, 5, 0, 1.4, 2.6],
    // the mane, and what it leaves along the back
    ...[[1.6, 3.6, 2.4], [0, 3.8, 3], [-1.6, 3.2, 2.2]].flatMap(([z, y, h], i): AddedBlock[] => [["chest", "accent", 1.6, h, 1.3, 0, y, z, [-25, 0, 0]], ["chest", "bone", 0.8, h * 0.7, 0.8, 0, y + 1.2, z - 0.7, [-25, 0, 0]], ["2chest", "accent", 0.9, h * 0.6, 0.9, 1.4, y - 0.7, z - 0.2 * i, [-25, 0, -15]]]), ["hips", "accent", 1, 1.6, 1, 0, 2.4, 0.6, [-25, 0, 0]],
    ["2chest", "accent", 0.2, 2, 0.4, 2.5, 0.6, 0.8, [25, 0, 0]], ["2hips", "accent", 0.2, 1.6, 0.4, 2, 0.4, 0, [-25, 0, 0]], ["hp", "skin", 2, 2.6, 2.6, 0.1, -0.6, 0.2], ["sh", "skin", 1.9, 2.6, 2.2, 0.1, -0.4, 0], ["el", "accent", 1.5, 0.3, 1.5, 0, -1.2, 0], ["kn", "accent", 1.5, 0.3, 1.5, 0, -1, 0], ["wr", "cloth", 0.4, 0.5, 0.8, 0.5, -1.1, 1.5], ["wr", "cloth", 0.4, 0.5, 0.8, -0.5, -1.1, 1.5],
    ["tail1", "skin", 1, 1, 2.4, 0, 0.6, -0.8, [35, 0, 0]], ["tail2", "accent", 1.4, 2.4, 1.4, 0, 0.6, 0, [-20, 0, 0]], ["tail3", "bone", 1, 1.8, 1, 0, 0.6, 0, [-10, 0, 0]],
  ]),

  /** La Cité du réacteur mort: a lamp that went on living without its ceiling, on its own wires. */
  "Isotope Jelly": critter("junction", 0.35, {
    skin: "#5cf0d8", orange: "#5cf0d8", belly: "#36c4b4", grey: "#36c4b4", sleeve: "#36c4b4", glove: "#c2703d", dark: "#c2703d",
    eye: "#12343a", accent: "#c6fff2", metal: "#c2703d", trim: "#343c4e", bone: "#eafffa", cloth: "#a86cff", mouth: "#12343a", tail: "#36c4b4", shell: "#8a4a28",
  }, [arms(3.6, 0.6, 0.9, 3, 3, [1.1, 1.2, 1.1]), legs(1.3, 0.9, 3.2, 2.6, 1)], {
    "hips.0": [3.4, 1.6, 3.4, 0, 0.4, 0], "waist.0": [5.4, 1.4, 5.4, 0, 0.8, 0], "chest.0": null, "chest.1": [8.6, 2.6, 8.6, 0, 1.6, 0], "neck.0": null, "head.0": null,
    "head.4": [0.9, 1.5, 0.3, -1.5, 0.8, 4.3], "head.5": [0.9, 1.5, 0.3, 1.5, 0.8, 4.3], "toe.0": null, "an.0": [1.1, 1.3, 1.1, 0, -0.5, 0],
  }, { chest: [0, 1.2, 0], neck: [0, 1, 0] }, [
    ["chest", "skin", 7.6, 2, 7.6, 0, 3.6, 0], ["chest", "skin", 5.8, 1.6, 5.8, 0, 5.1, 0], ["2head", "bone", 0.35, 0.5, 0.3, 1.7, 1.2, 4.45], ["head", "mouth", 1, 0.35, 0.3, 0, -0.1, 4.35], ["2head", "cloth", 1, 0.5, 0.3, 2.7, 0, 4.3],
    ["chest", "accent", 1.8, 0.8, 1.6, -1.8, 5.5, 1.8], ["chest", "accent", 0.8, 1.8, 0.3, -2.8, 3.8, 3.8], ["2chest", "cloth", 1.3, 0.3, 1.3, 2.4, 4.7, -1.4], ["2chest", "cloth", 0.3, 1.4, 1.4, 3.85, 3.4, -0.6],
    // the socket it hung by
    ["chest", "metal", 3.2, 0.8, 3.2, 0, 6.2, 0], ["chest", "shell", 2.8, 0.5, 2.8, 0, 6.8, 0], ["chest", "metal", 3.2, 0.7, 3.2, 0, 7.3, 0], ["chest", "trim", 1.8, 1, 1.8, 0, 8, 0], ["chest", "trim", 0.5, 2.6, 0.5, 0.3, 9.4, 0, [0, 0, -15]], ["chest", "metal", 0.25, 1.2, 0.25, 0.9, 11, 0, [0, 0, -40]], ["chest", "metal", 0.25, 1.2, 0.25, 0.4, 11.1, 0, [0, 0, 20]],
    // the frill, then the wires, some with the plug still on
    ...Array.from({ length: 12 }, (_, i): AddedBlock => {
      const side = Math.floor(i / 3), u = (i % 3 - 1) * 2.9, [x, z] = [[u, 3.9], [3.9, -u], [-u, -3.9], [-3.9, u]][side];
      return ["chest", i % 2 ? "accent" : "belly", 1.9, 1.4, 1.9, x, 0, z];
    }),
    ...[[2.6, 2.6, 4.6], [-2.6, 2.4, 6.2], [2.4, -2.8, 6.6], [-2.8, -2.6, 5], [0, 3, 3.6], [0, -3.2, 7.2]].flatMap(([x, z, h], i): AddedBlock[] => [["chest", i % 2 ? "trim" : "belly", 0.55, h, 0.55, x, -h / 2, z, [z * -1.5, 0, x * 1.5]], ["chest", i % 2 ? "metal" : "accent", 0.9, 0.9, 0.9, x * 1.06, -h, z * 1.06]]),
    ["el", "accent", 1.1, 0.4, 1.1, 0, -1.4, 0], ["sh", "accent", 1.2, 0.4, 1.2, 0, -1.6, 0], ["kn", "accent", 1.1, 0.4, 1.1, 0, -1.2, 0], ["wr", "trim", 0.25, 0.8, 0.25, 0.3, -1.5, 0], ["wr", "trim", 0.25, 0.8, 0.25, -0.3, -1.5, 0],
  ]),

  /** La Porte du ciel: a white moth that grew its wings out of solar panels. */
  "Solar Moth": critter("launchsite", 0.2, {
    skin: "#f6f2ea", orange: "#f6f2ea", belly: "#e8742c", grey: "#d8d2c8", sleeve: "#d8d2c8", glove: "#e8742c", dark: "#e8742c",
    eye: "#17223c", accent: "#2f4f9a", hat: "#4f86d8", metal: "#c9d0d4", cloth: "#ffffff", bone: "#4fe0e0", shell: "#e8742c", tail: "#f6f2ea", tailB: "#e8742c", trim: "#6e7c80",
  }, [arms(2.4, 1.2, 0.8, 1.6, 1.4, [0.9, 0.8, 0.9]), legs(1, 0.9, 1.6, 1.4, 1.2)], {
    "hips.0": [3.4, 2.4, 3, 0, 0.4, 0], "waist.0": [3.8, 1.6, 3.4, 0, 0.8, 0], "chest.0": null, "chest.1": [4.6, 3, 3.8, 0, 1.4, 0], "neck.0": null,
    "head.0": [3.6, 2.8, 3, 0, 1.6, 0.2], "head.4": [1.5, 1.8, 1.3, -1.4, 1.7, 1.3], "head.5": [1.5, 1.8, 1.3, 1.4, 1.7, 1.3],
  }, { waist: [0, 0.8, 0], chest: [0, 1.4, 0], neck: [0, 3, 0.4], tail1: [0, 0.6, -1.4], tail2: [0, -0.8, -2.2], tail3: [0, -0.8, -2] }, [
    ["2head", "cloth", 0.5, 0.5, 0.3, 1.7, 2.2, 1.95], ["head", "cloth", 2.6, 1, 2.4, 0, 3.2, 0], ["head", "nose", 0.35, 1.8, 0.35, 0, 0, 1.9], ["head", "nose", 0.35, 0.35, 0.9, 0, -0.9, 2.2],
    ["2head", "trim", 0.35, 4, 0.35, 1.5, 4.8, 0.6, [15, 0, -28]], ...[3.8, 4.8, 5.8].map((y): AddedBlock => ["2head", "bone", 1.7 - (y - 3.8) * 0.4, 0.35, 0.3, 1 + (y - 3.8) * 0.55, y, 0.4 + (y - 3.8) * 0.25, [15, 0, -28]]), ["2head", "bone", 0.7, 0.7, 0.7, 2.6, 6.8, 1.2],
    ["chest", "cloth", 5.6, 1.6, 4.8, 0, 2.8, 0.1], ["chest", "cloth", 4.4, 1.2, 4, 0, 3.7, 0.2], ["2chest", "cloth", 1.5, 1.8, 1.4, 1.5, 1.9, 1.9, [0, 0, 12]], ["chest", "cloth", 1.6, 2, 1.4, 0, 1.5, 2],
    ...panel(6.8, 4.8, -2.3, 7.6, 5.4, 20, 4, 3), ...panel(5.8, -0.6, -2.6, 5, 4, -18, 3, 2), ["2chest", "trim", 3, 0.7, 0.7, 2.8, 2.6, -2.2, [0, 0, 25]], ["2chest", "trim", 2.4, 0.6, 0.6, 2.6, 0.8, -2.3, [0, 0, -25]], ["2chest", "shell", 1.4, 1.4, 0.4, 8.6, 5.6, -1.9, [0, 0, 65]], ["2chest", "bone", 0.7, 0.7, 0.5, 8.6, 5.6, -1.8, [0, 0, 65]],
    ["tail1", "tail", 3.4, 2.8, 2.2, 0, 0, -0.8, [-20, 0, 0]], ["tail2", "tailB", 3, 2.4, 1, 0, 0.2, 0, [-20, 0, 0]], ["tail2", "tail", 2.7, 2.2, 1.6, 0, -0.1, -1, [-20, 0, 0]], ["tail3", "tailB", 2.2, 1.8, 0.9, 0, 0.1, 0, [-20, 0, 0]], ["tail3", "tail", 1.6, 1.3, 1.4, 0, -0.2, -0.9, [-20, 0, 0]], ["tail3", "bone", 0.8, 0.8, 0.6, 0, -0.5, -1.8],
    ["hp", "cloth", 1.6, 1.4, 1.8, 0, -0.4, 0],
  ]),
};

/**
 * The names of the game's recorded sounds: one file of iso-config/game-sounds/ each, rendered most used first.
 * A new sound: its JSON file, its name here (and, for a short one, its fallback bip in effects.ts).
 */
import type { SoundName } from "./effects.ts";

/** Sounds that run on until told to stop. */
export const LOOP_NAMES = [
  "wind", "river", "crickets", "rain", "downpour", "storm",
  "leaves", "insects", "village", "hull", "sail", "paddle", "boatEngine",
  "workshop", "belt", "saw", "campfire", "furnace", "drill", "press", "generator", "train",
] as const;
export type LoopName = typeof LOOP_NAMES[number];
export type ClipName = SoundName | LoopName;

/** Rendering order: what the first minutes need, then the world, then what comes late. */
export const RENDER_ORDER: readonly ClipName[] = [
  "click", "hover", "stepGrass", "stepEarth", "stepStone", "pickup", "chop", "pick", "wind", "stepWood", "stepWater", "stepSand",
  "place", "placeWood", "placeStone", "confirm", "error", "menu", "notify", "research", "alert", "dig", "flint", "treeFall", "bird",
  "river", "crickets", "placeSoft", "placeMetal", "buildWood", "buildStone", "buildSoft", "buildMetal", "demolish", "sort", "puff", "thud",
  "campfire", "workshop", "saw", "rain", "downpour", "thunderFar", "thunderNear", "storm", "stepSnow",
  "forge", "furnace", "belt", "drill", "press", "steam", "train", "whistle", "generator", "robot", "countdown", "rocket", "orbit",
  "headFlint", "headMetal", "headPower", "rockBreak", "leaves", "blackbird", "warbler", "insects", "village", "talk", "knock", "owl", "frog", "crow", "gull", "animal", "wolf",
  "hull", "sail", "paddle", "boatEngine", "bell",
];

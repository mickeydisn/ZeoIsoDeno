/**
 * The short sounds of the game (gestures, buttons, alerts) and which event of the rules plays which.
 * Data and pure functions: tested without a browser.
 */
import type { GameEvent, Rules } from "@iso-engine/game/types.ts";

export type Material = "Wood" | "Stone" | "Metal" | "Soft";

export type SoundName =
  | "pickup" | "chop" | "pick" | "dig" | "flint" | "treeFall" | "place" | "demolish" | "sort" | "puff" | "thud"
  | "click" | "hover" | "confirm" | "error" | "menu" | "notify" | "research" | "alert"
  | "workshop" | "forge" | "steam" | "robot" | "bird" | "thunderNear" | "thunderFar" | "countdown" | "whistle" | "rocket" | "orbit"
  | `step${"Grass" | "Earth" | "Wood" | "Stone" | "Water" | "Snow" | "Sand"}`
  | `place${Material}` | `build${Material}`
  | "rockBreak" | "headFlint" | "headMetal" | "headPower" | "owl" | "crow" | "gull" | "animal" | "bell" | "blackbird" | "warbler" | "frog" | "wolf" | "talk" | "knock";

/** One note or one burst of filtered noise. `from`/`to` are in hertz, `dur`/`at` in seconds. */
export interface Tone {
  wave: "sine" | "triangle" | "square" | "noise";
  from: number;
  to: number;
  dur: number;
  peak: number;
  at?: number;
}

/** One knock of each material. */
const KNOCKS: Record<Material, readonly Tone[]> = {
  Wood: [{ wave: "triangle", from: 240, to: 150, dur: 0.09, peak: 0.28 }, { wave: "noise", from: 1100, to: 500, dur: 0.04, peak: 0.16 }],
  Stone: [{ wave: "noise", from: 2600, to: 900, dur: 0.06, peak: 0.26 }, { wave: "sine", from: 120, to: 70, dur: 0.1, peak: 0.24 }],
  Metal: [{ wave: "sine", from: 1250, to: 1240, dur: 0.22, peak: 0.12 }, { wave: "sine", from: 2040, to: 2030, dur: 0.14, peak: 0.07 }, { wave: "noise", from: 3000, to: 1500, dur: 0.03, peak: 0.12 }],
  Soft: [{ wave: "noise", from: 600, to: 200, dur: 0.14, peak: 0.24 }, { wave: "sine", from: 130, to: 80, dur: 0.1, peak: 0.2 }],
};

const later = (tones: readonly Tone[], at: number, level: number): Tone[] => tones.map((t) => ({ ...t, at, peak: t.peak * level }));
/** A finished building: three knocks, the last one stronger. */
const built = (m: Material) => [...later(KNOCKS[m], 0, 0.8), ...later(KNOCKS[m], 0.17, 0.7), ...later(KNOCKS[m], 0.42, 1)];

/** The bip of each step sound until it is rendered (steps.ts has them). */
const NONE: readonly Tone[] = [];
const PING: readonly Tone[] = [{ wave: "sine", from: 880, to: 880, dur: 0.12, peak: 0.16 }];
const RUMBLE: readonly Tone[] = [{ wave: "noise", from: 300, to: 50, dur: 2.2, peak: 0.28 }];

export const RECIPES: Record<SoundName, readonly Tone[]> = {
  pickup: [{ wave: "triangle", from: 520, to: 780, dur: 0.09, peak: 0.22 }],
  chop: [{ wave: "noise", from: 1400, to: 500, dur: 0.08, peak: 0.3 }, { wave: "triangle", from: 190, to: 90, dur: 0.12, peak: 0.25 }],
  place: [{ wave: "sine", from: 160, to: 80, dur: 0.16, peak: 0.3 }, { wave: "noise", from: 700, to: 300, dur: 0.06, peak: 0.14 }],
  demolish: [{ wave: "noise", from: 900, to: 120, dur: 0.4, peak: 0.28 }],
  click: [{ wave: "sine", from: 660, to: 520, dur: 0.04, peak: 0.14 }],
  research: [
    { wave: "sine", from: 523, to: 523, dur: 0.18, peak: 0.2 },
    { wave: "sine", from: 659, to: 659, dur: 0.18, peak: 0.2, at: 0.12 },
    { wave: "sine", from: 784, to: 784, dur: 0.35, peak: 0.2, at: 0.24 },
  ],
  alert: [{ wave: "square", from: 440, to: 440, dur: 0.1, peak: 0.1 }, { wave: "square", from: 330, to: 330, dur: 0.16, peak: 0.1, at: 0.14 }],
  workshop: [{ wave: "noise", from: 500, to: 250, dur: 0.07, peak: 0.12 }, { wave: "noise", from: 420, to: 220, dur: 0.07, peak: 0.09, at: 0.3 }],
  pick: KNOCKS.Stone,
  dig: KNOCKS.Soft,
  flint: KNOCKS.Stone,
  treeFall: [{ wave: "noise", from: 900, to: 100, dur: 0.8, peak: 0.26, at: 0.2 }],
  // a building that grows: a soft puff at each beat, a thud when the roof lands
  puff: [{ wave: "noise", from: 900, to: 260, dur: 0.12, peak: 0.09 }],
  thud: [{ wave: "sine", from: 95, to: 45, dur: 0.24, peak: 0.18 }, { wave: "noise", from: 420, to: 90, dur: 0.3, peak: 0.13 }],
  sort: [{ wave: "noise", from: 1500, to: 700, dur: 0.12, peak: 0.12 }],
  hover: NONE,
  confirm: PING,
  error: [{ wave: "triangle", from: 220, to: 180, dur: 0.18, peak: 0.16 }],
  menu: NONE,
  notify: PING,
  forge: KNOCKS.Metal,
  steam: [{ wave: "noise", from: 4000, to: 1500, dur: 0.5, peak: 0.1 }],
  robot: NONE,
  bird: NONE, // the bird, the thunder and the steps have their bips in ambience.ts and steps.ts
  thunderNear: RUMBLE,
  thunderFar: RUMBLE,
  stepGrass: NONE,
  stepEarth: NONE,
  stepWood: NONE,
  stepStone: NONE,
  stepWater: NONE,
  stepSnow: NONE,
  stepSand: NONE,
  rockBreak: NONE, // only rendered: the knock of the gesture is heard anyway
  headFlint: NONE,
  headMetal: NONE,
  headPower: NONE,
  owl: NONE,
  crow: NONE,
  gull: NONE,
  animal: NONE,
  blackbird: NONE,
  warbler: NONE,
  frog: NONE,
  wolf: NONE,
  talk: NONE,
  knock: NONE,
  countdown: PING,
  whistle: [{ wave: "sine", from: 620, to: 600, dur: 0.9, peak: 0.12 }, { wave: "sine", from: 740, to: 715, dur: 0.9, peak: 0.08 }, { wave: "noise", from: 2200, to: 1500, dur: 0.9, peak: 0.05 }],
  rocket: RUMBLE,
  orbit: PING,
  bell: [{ wave: "sine", from: 880, to: 870, dur: 0.9, peak: 0.2 }, { wave: "sine", from: 880, to: 870, dur: 0.9, peak: 0.2, at: 0.55 }],
  placeWood: KNOCKS.Wood,
  placeStone: KNOCKS.Stone,
  placeMetal: KNOCKS.Metal,
  placeSoft: KNOCKS.Soft,
  buildWood: built("Wood"),
  buildStone: built("Stone"),
  buildMetal: built("Metal"),
  buildSoft: built("Soft"),
};

/** The sounds of the screen itself: they follow the "interface" volume. */
export const INTERFACE_SOUNDS: ReadonlySet<SoundName> = new Set<SoundName>(["click", "hover", "confirm", "error", "menu", "notify", "alert", "research", "bell"]);

/** Tunes, which keep their pitch every time. */
export const TUNES: ReadonlySet<SoundName> = new Set<SoundName>(["confirm", "error", "notify", "alert", "research", "countdown", "rocket", "orbit", "bell"]);

/** What the hand is taking: stone is picked, earth is dug, wood is chopped. */
function gestureSound(item: string): SoundName {
  if (/wood|stick|plank|log/.test(item)) return "chop";
  if (/stone|ore|coal|rock/.test(item)) return "pick";
  return /clay|sand|earth/.test(item) ? "dig" : "pickup";
}

/** What a building is mostly made of, from the ids of what it costs. */
export function materialOf(cost: readonly { id: string; n: number }[]): Material {
  const score: Record<Material, number> = { Wood: 0, Stone: 0, Metal: 0, Soft: 0 };
  for (const c of cost) {
    const m: Material = /iron|steel|copper|nail|hinge|rail|wire|metal|gear|pipe/.test(c.id)
      ? "Metal"
      : /stone|brick|glass|cement/.test(c.id) ? "Stone" : /wood|plank|beam|peg|bark/.test(c.id) ? "Wood" : "Soft";
    score[m] += c.n * (m === "Metal" ? 3 : 1); // a little metal is heard
  }
  return (Object.keys(score) as Material[]).reduce((best, m) => (score[m] > score[best] ? m : best), "Wood");
}

/** What an event of the rules sounds like (null = silent). Only the player's own gestures: the citizens stay quiet. */
export function soundFor(e: GameEvent, rules?: Rules): SoundName | null {
  const material = (build: string) => {
    const def = rules?.builds.find((b) => b.id === build);
    return def ? materialOf(def.cost) : null;
  };
  switch (e.type) {
    case "gesture":
      return gestureSound(e.item);
    case "crafted":
      return e.item === "flint" ? "flint" : "pickup";
    case "gain":
    case "taken":
      return "pickup";
    case "placed": {
      const m = material(e.build);
      return m ? `place${m}` : "place";
    }
    case "built": {
      const m = material(e.build);
      return m ? `build${m}` : null;
    }
    case "dismantled":
      return "demolish";
    case "moved":
      return "place";
    case "pathChanged":
    case "canalChanged":
      return e.on ? "place" : "demolish";
    case "groundChanged":
      return "place";
    case "unlocked":
      return "research";
    case "researchStarted":
      return "confirm";
    case "citizenArrived":
      return "notify";
    case "refused":
      return "error";
    case "deposited":
      return "placeSoft";
    case "wolvesNear":
    case "wolvesCame":
      return "wolf";
    case "beastsIn":
    case "beastBorn":
      return "animal";
    case "growOrdered":
    case "queued":
      return "confirm";
    case "cancelled":
    case "freed":
      return "menu";
    case "growReady":
    case "orderDone":
      return "notify";
    case "growFailed":
    case "growCutFailed":
      return "error";
    case "growCut":
      return "demolish";
    case "rankUp":
      return "research"; // the new age, the visits and the outings are cheered by messages.ts
    case "objectiveDone":
      return "confirm";
    case "stage":
    case "upgraded":
    case "leveled":
    case "graded":
    case "reconverted": {
      const m = "build" in e ? material(e.build) : null;
      return `build${m ?? "Wood"}`;
    }
    case "stamped":
      return "place";
    case "rite":
      return "bell";
    default:
      return null;
  }
}

/** A workshop is heard only near: 1 on it, 0 from `WORKSHOP_RANGE` tiles. */
export const WORKSHOP_RANGE = 14;
export function workshopLoudness(me: { x: number; y: number }, places: readonly { x: number; y: number }[]): number {
  let near = Infinity;
  for (const p of places) near = Math.min(near, Math.hypot(p.x - me.x, p.y - me.y));
  return near >= WORKSHOP_RANGE ? 0 : 1 - near / WORKSHOP_RANGE;
}

/** The causes of `now` that were not there before (nothing on the first look). */
export function newCauses(before: ReadonlySet<string> | null, now: readonly string[]): string[] {
  return before ? now.filter((c) => !before.has(c)) : [];
}

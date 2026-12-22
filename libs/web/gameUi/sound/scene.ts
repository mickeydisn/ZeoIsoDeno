/**
 * Which rendered sound goes with what the world does: workshops by kind, loops of the weather and of the machines.
 * Pure data and functions, tested without a browser.
 */
import type { Mix } from "./ambience.ts";
import type { LoopName } from "./catalog.ts";

export type MachineKind = "workshop" | "belt" | "saw" | "campfire" | "furnace" | "drill" | "press" | "generator" | "train" | "forge" | "steam" | "robot";

/** Kinds heard now and then instead of all the time, with their chances per second when next to them. */
export const NOW_AND_THEN = { forge: 0.7, steam: 0.3, robot: 0.4 } as const;

const KINDS: readonly (readonly [MachineKind, RegExp])[] = [
  ["campfire", /^campfire$/],
  ["forge", /^(forge|smelter_.+|steelworks|steamfoundry|toolroom|alloyfurnace)$/],
  ["saw", /^(carpenter|steamsaw|framer|sleeperyard|wagonworks)$/],
  ["furnace", /^(kiln|lime_kiln|lens_oven|bakery|smokehouse|glassworks|stoneware)$/],
  ["press", /^(cannery|canworks|papermill|bindery|steammill|hullworks|plasticworks|batteryworks)$/],
  ["steam", /^(steamengine|boilershop|refinery)$/],
  ["drill", /(mine|quarry|well|drill|sandwasher|saltworks)/],
  ["generator", /^(powerplant|solarfarm|dynamoworks)$/],
  ["robot", /^(robothub|circuitfab|chiplab|engineworks|crystalgrower|bulbworks)$/],
];

/** The sound of a building at work. */
export function machineKind(build: string): MachineKind {
  return KINDS.find(([, id]) => id.test(build))?.[0] ?? "workshop";
}

/** Rain this strong is a storm. */
export const STORM = 0.8;

/** The loudness (0 to 1) of every loop of the place, the weather and the machines near by. */
export function loopLevels(mix: Mix, power: number, near: Partial<Record<MachineKind, number>>): Partial<Record<LoopName, number>> {
  const storm = mix.rain > 0 && power >= STORM, heavy = mix.rain > 0 && power >= 0.55;
  const n = (k: MachineKind) => near[k] ?? 0;
  return {
    wind: storm ? mix.wind * 0.3 : mix.wind,
    river: mix.river,
    crickets: mix.crickets,
    rain: heavy ? 0 : mix.rain,
    downpour: heavy ? mix.rain : 0,
    storm: storm ? 1 : 0,
    workshop: n("workshop"),
    belt: n("belt"),
    saw: n("saw"),
    campfire: n("campfire"),
    furnace: n("furnace"),
    drill: n("drill"),
    press: n("press"),
    generator: n("generator"),
    train: n("train"),
  };
}

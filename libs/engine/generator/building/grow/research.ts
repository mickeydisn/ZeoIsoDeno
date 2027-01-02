/**
 * The layout of a growing site: a court with a way round it, and buildings about them. The research buildings and the
 * homes share it, each with its own `Family` (quarters/<name>.json): its kinds, its courts, its manners.
 *
 *   start      a sign at the gate, the way in and the core of the building's age (one to four tiles), the walk round it. A quarter with a court of five by five keeps it
 *   units      each one stands whole where it fits best: near the court, facing it, what is tall on the far side from
 *              the camera, one tile free about it. Towers and lofts lean on the houses; a gallery covers one side of the
 *              way round the court; things stand in the gaps
 *   houses     the halls are laid tile by tile (bodies.ts): few houses, each with a plan of its own that its units follow,
 *              straight, L, T, U or Z, one tile free about each. A trade with a `head` is the end of a wing: past a gable,
 *              round a bend or out of a side, its front to the camera rather; the first of its roof begins the house
 *   ground     the way round the court and the shortest way to each door, in the paving of its age, its edge ragged
 *   slim       the trades of the camp, the farm and the workshops of ages 2 and 3 are houses two tiles wide (slim.ts):
 *              an end lengthens at its own end, a few units of a trade at most; a second trade of the roof takes a free
 *              end rather than start a house; I, L or U, one tile free about each, halls of the same quarter too
 *   edge       no fence: the halls, the galleries, bits of hedge, stones and trees say where it ends
 *
 *   levels     each building stands on one level, the one that moves the least earth near it; the ground follows the land
 *              between them (earth.ts). What moves much earth is a worse place, what no level fits is none
 *   flag       a point the player gave: the places toward it are better ones, and a way goes that way
 *
 * A run goes in that order: what stands, where the next unit stands (placement), what goes round it (ways). The ways are
 * laid anew each time and only read what stands. What was grown stays: everything is read back from the tiles. Pure.
 *
 * The files are in research/ (see its README).
 */
import type { GrowAnswer } from "../../../game/growing/types.ts";
import type { Family } from "./quarters/siteKinds.ts";
import { close } from "./research/ground/close.ts";
import { readSite } from "./research/site.ts";
import { reshape } from "./research/standing/standing.ts";
import { layStart } from "./research/ground/start.ts";
import type { Ask } from "./research/types.ts";
import { placeUnits } from "./research/place/units.ts";
import { layWays, streetPlan } from "./research/ground/ways.ts";

export type { Stamp } from "./research/types.ts";

/** `heart` (a dungeon grown place by place, dungeonTown.ts): what is asked for stands about this tile rather than about the court. */
export function researchGrow(age: number, ask: Ask, family: Family): GrowAnswer {
  const site = readSite(age, ask, family);
  if (!ask.from && !layStart(site)) return { ok: false, why: "no_room" };
  site.side = site.stamps.find((s) => s.kind === site.startKind)!;
  reshape(site);
  if (site.streets) {
    site.planned = streetPlan(site);
    for (const k of [...site.planned.flat(2), ...site.gateSide]) site.reserved.add(k);
  }
  const steps = placeUnits(site);
  if (!steps) return { ok: false, why: "no_room" };
  return close(site, layWays(site), steps);
}

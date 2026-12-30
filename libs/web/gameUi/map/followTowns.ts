/** The second towns on the map that follows the player: their streets, buildings, cleared ground and people. Pure. */
import { footprintOf } from "@iso-engine/game/sites/footprints.ts";
import { townHomes, townPeople, townRank } from "@iso-engine/game/towns/townLife.ts";
import { planCover, townPlan } from "@iso-engine/game/towns/townPlan.ts";
import { walkerAt } from "@iso-engine/game/towns/townDay.ts";
import { clockOf } from "@iso-engine/game/day/clock.ts";
import type { GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";

export interface MapTown {
  paths: GameState["paths"];
  /** The buildings as if placed, for the drawing of the plates. */
  placed: Placed[];
  /** The tiles whose trees are cleared. */
  cover: Set<string>;
}

/** Changes when a town is founded or looks otherwise. */
export const townSizeKey = (s: GameState): string => (s.towns ?? []).map((t) => `${t.x},${t.y}:${townRank(t)}:${townHomes(t)}:${t.choice ?? ""}`).join(";");

/** The plans of the towns, made again only when one changes: the people on them are drawn at each frame. */
let made: { key: string; rules: Rules; plans: ReturnType<typeof townPlan>[] } | null = null;
function plans(s: GameState, rules: Rules, wet: (x: number, y: number) => boolean) {
  const towns = s.towns ?? [], key = `${s.world.id}:${s.seed}:${s.planet ?? ""}|${townSizeKey(s)}`;
  if (made?.key !== key || made.rules !== rules) {
    const size = (build: string) => footprintOf(rules.builds.find((b) => b.id === build)?.building ?? build) ?? { w: 2, h: 2 };
    made = { key, rules, plans: towns.map((t) => townPlan(t, size, wet, wet)) };
  }
  return towns.map((t, i) => ({ t, plan: made!.plans[i] }));
}

export function mapTowns(s: GameState, rules: Rules, wet: (x: number, y: number) => boolean): MapTown {
  const out: MapTown = { paths: {}, placed: [], cover: new Set() };
  for (const { plan } of plans(s, rules, wet)) {
    Object.assign(out.paths, plan.paving);
    for (const k of planCover(plan)) out.cover.add(k);
    for (const a of plan.things) {
      const cells = Array.from({ length: a.w * a.h }, (_, i) => ({ x: a.x + i % a.w, y: a.y + Math.floor(i / a.w) }));
      out.placed.push({ id: -1, build: a.build, x: a.x, y: a.y, cells, built: true } as unknown as Placed);
    }
  }
  return out;
}

/** Where the people of the towns are now (seconds of the page), at most 12 a town. */
export function townWalkers(s: GameState, rules: Rules, now: number, wet: (x: number, y: number) => boolean): Point[] {
  const k = clockOf(s.time, rules.settings, s.clockStart);
  return plans(s, rules, wet).flatMap(({ t, plan }) =>
    Array.from({ length: Math.min(townPeople(t), 12) }, (_, i) => walkerAt(plan, i, k.hour, k.rise, k.set, now)).flatMap((w) => w ? [{ x: w.x, y: w.y }] : [])
  );
}

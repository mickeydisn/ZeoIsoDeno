/**
 * How large the places of this page are, and how they differ from a game to the next. The files of the game say how a
 * dungeon and an outpost grow (`growth`): here they go on for some steps more, and the seed turns the whole of it, so that
 * the same place is never laid twice the same way. Nothing of the game reads this. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { type DungeonId, type DungeonRelief, type DungeonSize, GROWTHS } from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import { growDungeon, type GrowingDungeon, startDungeon } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import type { Growth } from "@iso-engine/generator/building/grow/places/placeConfig.ts";

/** The last step of each size: that of the quarters (deliveries, feasts), of the fires, of the outposts, of the dungeons. */
export const STEPS: Record<"haul" | "feast" | "fire" | "outpost" | "dungeon", Record<DungeonSize, number>> = {
  haul: { small: 2, medium: 4, large: 6 }, feast: { small: 3, medium: 5, large: 7 }, fire: { small: 2, medium: 3, large: 4 },
  outpost: { small: 2, medium: 4, large: 6 }, dungeon: { small: 3, medium: 6, large: 9 },
};
/** Of the steps added: which one of the file each is like, how much further out it goes, and how far round (degrees). */
const MORE = { outpost: [[2, 6, 150], [3, 7, 70]], dungeon: [[5, 10, 155], [6, 9, 100]] };

function grown(id: string, seed: number, own: Growth, sizes: Record<DungeonSize, number>, more: number[][], turn: number): Growth {
  const steps = [...own.steps, ...more.map(([i, out, round]) => { const { flag, units } = own.steps[i]; return { units, flag: { ...flag!, angle: flag!.angle + round, distance: flag!.distance + out } }; })];
  // (a court or two more, and its buildings more or less often)
  const courts = Array<string>(1 + Math.floor(subRng(seed, `courts ${id}`)() * 2)).fill("court");
  const units = varied(id, steps.map((s) => s.units), seed, courts, ["way", "work", "great"]);
  return { sizes, steps: steps.map((s, i) => s.flag ? { units: units[i], flag: { ...s.flag, angle: s.flag.angle + turn } } : { ...s, units: units[i] }) };
}
const turnOf = (id: string, seed: number): number => Math.floor(subRng(seed, `turn ${id}`)() * 360);
export const outpostGrowthOf = (id: OutpostPeople, seed: number): Growth => grown(id, seed, OUTPOSTS[id].growth, STEPS.outpost, MORE.outpost, turnOf(id, seed));
export const dungeonGrowthOf = (id: DungeonId, seed: number): Growth => grown(id, seed, GROWTHS[id]!, STEPS.dungeon, MORE.dungeon, turnOf(id, seed));

/** How many times a kind comes, by the seed: fewer, about as many, or many more; in all, about an eighth more than as written. */
const WEIGHTS = [0.65, 1.15, 1.6];
/**
 * The words of the steps as a world has them: each kind that is written twice or more comes more or less often, never less
 * than once; what is written once is a landmark and stays. `more`: what is added on top, each to a step after the first.
 */
export function varied(id: string, steps: readonly (readonly string[])[], seed: number, more: readonly string[] = [], fixed: readonly string[] = []): string[][] {
  const rng = subRng(seed, `mix ${id}`), written = new Map<string, number>(), weight = new Map<string, number>(), seen = new Set<string>();
  for (const w of steps.flat()) written.set(w, (written.get(w) ?? 0) + 1);
  for (const [w, n] of written) weight.set(w, n < 2 || fixed.includes(w) ? 1 : WEIGHTS[Math.floor(rng() * WEIGHTS.length)]);
  const out = steps.map((units, i) => units.flatMap((w) => {
    // (the first step stays whole, and each kind stands at least once)
    const n = !i || !seen.has(w) ? Math.max(1, Math.floor(weight.get(w)! + rng())) : Math.floor(weight.get(w)! + rng());
    return seen.add(w), Array<string>(n).fill(w);
  }));
  if (out.length > 1) for (const w of more) out[1 + Math.floor(rng() * (out.length - 1))].push(w);
  return out;
}

/** What a quarter grows, for that seed: turned as a whole, and what comes after its first step in another order (`mixed`). */
export function stepsOf<T extends { units: string; toward?: number }>(id: string, steps: readonly T[], seed: number, mixed: boolean): { units: string; toward?: number }[] {
  const rng = subRng(seed, `steps ${id}`), turn = rng() * 360, rest = steps.slice(1).map((s) => s.units);
  if (mixed) for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return steps.map((s, i) => i ? { units: rest[i - 1], toward: (s.toward ?? 0) + turn } : { units: s.units, ...(s.toward === undefined ? {} : { toward: s.toward + turn }) });
}

/** The steps of a place one after the other; one that finds no room ends it there: it is then the last. */
export function* untilShut<T>(steps: Iterable<T>): Generator<T, void> {
  const all = steps[Symbol.iterator]();
  for (let n = 0; ; n++) {
    let next: IteratorResult<T>;
    try {
      next = all.next();
    } catch (e) {
      if (!n) throw e;
      return;
    }
    if (next.done) return;
    yield next.value;
  }
}

/** A dungeon after each of its steps, up to that size. */
export const growDungeonTo = (id: DungeonId, seed: number, size: DungeonSize, relief: DungeonRelief): Generator<GrowingDungeon, void> => untilShut(function* () {
  let now: GrowingDungeon | null = startDungeon(id, seed, relief, dungeonGrowthOf(id, seed));
  while (now) {
    yield now;
    now = now.step < STEPS.dungeon[size] ? growDungeon(now) : null;
  }
}());

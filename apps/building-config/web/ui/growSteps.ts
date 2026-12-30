/**
 * A growing building tried unit by unit, as the game grows it: each unit is asked with the tiles that stand (`from`,
 * as `askOf` of libs/engine/game/growing.ts does), so a step only adds tiles and its close. Pure.
 */
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { growRoom } from "@iso-engine/game/growRoom.ts";
import type { GrowAnswer, GrowsDef } from "@iso-engine/game/growTypes.ts";

type Grown = GrowAnswer & { ok: true };

/** The building after one more unit; the first one is its start, before any unit. */
export interface GrowStep {
  /** The kind of the unit; "" for the start. */
  kind: string;
  answer: Grown;
  tiles: LayoutTile[];
  /** The tiles this unit grew, in order; none: it found no room. */
  added: { x: number; y: number }[];
  /** The flag the unit was asked toward, from the start tile; none: none was given. */
  at?: readonly [number, number];
}

/** Two pictures of the building, some units apart. `from` empty: nothing stands yet. */
export interface Change {
  from: LayoutTile[];
  to: LayoutTile[];
  /** The units between the two that found room, and how many the building has after them. */
  units: number;
  done: number;
}

const sameAt = (a?: readonly [number, number], b?: readonly [number, number]) => a?.[0] === b?.[0] && a?.[1] === b?.[1];

/** `cfg`: normalized. The steps `had` that begin the same order (and flags, `at` per unit) are used again. Null: the config cannot grow. */
export function growSteps(cfg: BuildingConfig, grows: GrowsDef, seed: number, units: readonly string[], had: readonly GrowStep[] = [], at?: (readonly [number, number] | undefined)[]): GrowStep[] | null {
  let same = had.length ? 1 : 0;
  while (same && same < had.length && same <= units.length && had[same].kind === units[same - 1] && sameAt(had[same].at, at?.[same - 1])) same++;
  const steps = had.slice(0, same);
  for (let n = steps.length; n <= units.length; n++) {
    const last = steps.at(-1), k = n ? grows.kinds.find((x) => x.id === units[n - 1]) : undefined, flag = n ? at?.[n - 1] : undefined;
    if (n && !k) return null;
    const a = grow(cfg, {
      config: cfg.id,
      seed,
      ...(last ? { from: { names: last.answer.names, grown: last.answer.grown, closed: last.answer.closed, done: units.slice(0, n - 1).map((kind) => ({ kind, n: 1 })) } } : {}),
      units: k ? [{ target: k.target, bias: k.bias ?? "radial", targetFirst: !!k.targetFirst, steps: k.steps }] : [],
      blocked: [],
      reach: grows.reach,
      ...(flag ? { flag: [flag[0], flag[1]] as [number, number] } : {}),
    });
    if (!a.ok) {
      if (!last) return null;
      // no room: the building stays as it was
      steps.push({ ...last, kind: k!.id, added: [], at: flag });
      continue;
    }
    const added = a.grown.slice(last?.answer.grown.length ?? 0).map(([x, y]) => ({ x, y }));
    steps.push({ kind: k?.id ?? "", answer: a, tiles: layoutOf(cfg, a.names, a.grown, a.closed), added, at: flag });
  }
  return steps;
}

/** The unit that owns a tile, as its place among the steps; null: the start, or a wall that only closes the building. */
export function stepAt(steps: readonly GrowStep[], at: { x: number; y: number }): number | null {
  const i = steps.findIndex((s, n) => n > 0 && s.added.some((t) => t.x === at.x && t.y === at.y));
  return i < 0 ? null : i;
}

/**
 * Units taken down as the game does (grow/shrink.ts): `out` are places among the steps; `same`: another unit of the kind
 * does as well. The order left, its steps, and the change to play. Null: the building does not hold without them.
 */
export function takeOut(cfg: BuildingConfig, grows: GrowsDef, seed: number, steps: readonly GrowStep[], out: readonly number[], same = false): { units: string[]; steps: GrowStep[]; change: Change } | null {
  const there = steps.map((_, i) => i).filter((i) => i && room(steps[i])), last = steps.at(-1)!;
  const places = out.map((i) => there.indexOf(i)).sort((a, b) => a - b), base = { config: cfg.id, seed, units: [], blocked: [], reach: grows.reach };
  if (!places.length || places[0] < 0) return null;
  const from = (a: Pick<Grown, "names" | "grown">, n: number) => ({ names: a.names, grown: a.grown, closed: last.answer.closed, done: [{ kind: "", n }] });
  const a = grow(cfg, {
    ...base,
    from: from(last.answer, there.length),
    undo: {
      out: places, ...(same ? { same: true as const } : {}), tiles: there.map((i) => steps[i].added.length),
      units: there.map((i) => {
        const k = grows.kinds.find((x) => x.id === steps[i].kind)!;
        return { target: k.target, bias: k.bias ?? "radial", targetFirst: !!k.targetFirst, steps: k.steps };
      }),
    },
  });
  if (!a.ok || !a.undone) return null;
  const gone = new Set(a.undone.out.map((i) => there[i])), { tiles, again } = a.undone, kept = there.filter((i) => !gone.has(i));
  // the steps before the first tile that moved are the same; the others are closed anew on what is left
  const first = Math.min(...gone, ...again.map((i) => kept[i])), left = steps.slice(0, first);
  let to = a.grown.length - tiles.reduce((n, t) => n + t, 0), n = 0;
  for (const i of steps.keys()) {
    if (!i || gone.has(i)) continue;
    const mine = room(steps[i]) ? tiles[n++] : 0, added = a.grown.slice(to, to += mine).map(([x, y]) => ({ x, y }));
    if (i < first) continue;
    const answer = n === kept.length ? a : grow(cfg, { ...base, from: from({ names: a.names, grown: a.grown.slice(0, to) }, n) });
    if (!answer.ok) return null;
    left.push({ kind: steps[i].kind, answer, tiles: layoutOf(cfg, answer.names, answer.grown, answer.closed), added, at: steps[i].at });
  }
  return { units: left.slice(1).map((s) => s.kind), steps: left, change: { from: last.tiles, to: layoutOf(cfg, a.names, a.grown, a.closed), units: gone.size, done: kept.length } };
}

const room = (s: GrowStep): boolean => s.added.length > 0;
/** From step `a` (-1: bare ground) to step `b`, all at once. */
export const between = (steps: readonly GrowStep[], a: number, b: number): Change => ({
  from: a < 0 ? [] : steps[a].tiles,
  to: steps[b].tiles,
  units: steps.slice(Math.max(1, a + 1), b + 1).filter(room).length,
  done: steps.slice(1, b + 1).filter(room).length,
});

/** The same change the other way. */
export const back = (c: Change): Change => ({ ...c, from: c.to, to: c.from });

/** Fewer new tiles than this is too little to see. */
const ENOUGH = 6;

/**
 * The last `n` units that found room, as one change; more of them while they grew too little to see (`decor`: the kinds
 * that only decorate, not counted). The start always stays. Null: there is only the start.
 */
export function lastUnits(steps: readonly GrowStep[], n: number, decor: readonly string[] = []): Change | null {
  let from = steps.length - 1, units = 0, tiles = 0;
  for (; from > 0 && (units < n || tiles < ENOUGH); from--) {
    const s = steps[from];
    if (room(s)) units++;
    if (!decor.includes(s.kind)) tiles += s.added.length;
  }
  return units ? between(steps, from, steps.length - 1) : null;
}

/** The whole construction: the start on bare ground, then `n` units at once until the last. */
export function construction(steps: readonly GrowStep[], n: number): Change[] {
  if (!steps.length) return [];
  const out = [between(steps, -1, 0)];
  let from = 0, units = 0;
  steps.forEach((s, i) => {
    if (i && room(s)) units++;
    if (units && (units === n || i === steps.length - 1)) out.push(between(steps, from, i)), from = i, units = 0;
  });
  return out;
}

/** The order with `n` units of `kind`: more come last, fewer leave from the last ones, the others keep their place. */
export function withCount(units: readonly string[], kind: string, n: number): string[] {
  const out = [...units];
  let has = out.filter((u) => u === kind).length;
  for (; has < n; has++) out.push(kind);
  for (; has > Math.max(0, n); has--) out.splice(out.lastIndexOf(kind), 1);
  return out;
}

/** The units of an order the tiers would refuse where they are. */
export function overOf(grows: GrowsDef, units: readonly string[]): number {
  const unlocks = grows.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
  return units.filter((u, i) => !growRoom(grows, units.slice(0, i).map((kind) => ({ kind, n: 1 })), [], unlocks).next.includes(u)).length;
}

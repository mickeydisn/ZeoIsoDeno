/** The way of the mayor and what lies at its end, like one of the town: by its streets to the one nearest his goal, then to the goal. Pure. */
import { detour, newGraphIndex } from "@iso-engine/game/roads/graph.ts";
import { ledWay } from "@iso-engine/game/roads/walls.ts";
import type { Ctx } from "@iso-engine/game/ctx.ts";
import type { Action, GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { buildOf, harvestRuleFor, nameOf } from "@iso-engine/game/rules/lookup.ts";

/** Tiles: nearer than this he goes straight; how far he looks for the street under his feet. */
const CLOSE = 4, REACH = 8;
/** The streets are not taken when they make the way this much longer than straight. */
const ROUND = 1.5;

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const length = (from: Point, way: readonly Point[]): number => way.reduce((n, p, i) => n + apart(i ? way[i - 1] : from, p), 0);

/** The street tile nearest to `at`. */
function street(paths: Record<string, unknown>, at: Point): Point | undefined {
  let best: Point | undefined, least = Infinity;
  for (const key in paths) {
    const i = key.indexOf(","), x = Number(key.slice(0, i)), y = Number(key.slice(i + 1)), d = (x - at.x) ** 2 + (y - at.y) ** 2;
    if (d < least) least = d, best = { x, y };
  }
  return best;
}

export function townWay(c: Ctx, from: Point, to: Point): Point[] {
  const straight = apart(from, to);
  if (straight < 1.5) return [to];
  const on = straight > CLOSE ? street(c.s.paths, from) : undefined, off = on && apart(on, from) <= REACH ? street(c.s.paths, to) : undefined;
  const led = on && off && detour(c.s, on, [off], c.rules, c.view, c.graph ??= newGraphIndex());
  if (led) {
    // the first tiles may lie behind him: he does not turn back to them
    let first = 0;
    while (first < led.length - 1 && apart(from, led[first + 1]) <= apart(led[first], led[first + 1]) + 0.3) first++;
    const way = [...led.slice(first), to];
    if (length(from, way) <= straight * ROUND) return way;
  }
  return ledWay(c, from, [to]);
}

/** What he walks to, in the words of the game, with the age of a building or a quarter; "": nothing to name. */
export function destination(s: GameState, rules: Rules, at: Point, a?: Action): string {
  const x = Math.round(at.x), y = Math.round(at.y), id = a && "id" in a && typeof a.id === "number" ? a.id : undefined;
  const rule = a?.type === "harvest" ? harvestRuleFor(rules, a.sheet, a.label) : undefined;
  const there = s.placed.find((p) => id !== undefined ? p.id === id : !rule && p.cells.some((c) => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1));
  const def = there && buildOf(rules, there.build);
  if (def) return `${def.name} (âge ${def.age ?? 1})`;
  return rule?.gives ? nameOf(rules, rule.gives.id) : "";
}

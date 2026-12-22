/**
 * What the tests of the new tree (schools, research line, effects of age 3) share: the rules of
 * hameau.ts plus a few things added by hand (a school, a second colour of vial, a water wheel...),
 * and the same little street as hameau.ts, but for any set of rules.
 */
import { assertEquals } from "@std/assert";
import { add } from "../inventory.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Point, Rules, Stack, WorldView } from "../types.ts";
import { R as HAMEAU } from "./hameau.ts";

const st = (id: string, n: number): Stack => ({ id, n });

/** The raw rules of hameau.ts plus the things of the new tree (not checked yet). */
export function arbreRaw(change: (raw: Record<string, any>) => void = () => {}): Record<string, any> {
  const raw = structuredClone(HAMEAU) as unknown as Record<string, any>;
  raw.items.push(
    { id: "soot", name: "Fiole de suie", stack: 20 },
    { id: "bread", name: "Pain", stack: 20 },
  );
  raw.builds.push(
    { id: "school", name: "École", building: "ecole", look: "ecole", role: "school", age: 1, seconds: 1, cost: [], school: { seconds: 3, inCap: 10 } },
    { id: "wheel", name: "Roue à eau", building: "roue_eau", look: "roue_eau", role: "other", age: 1, seconds: 1, cost: [], boost: { radius: 5, bonus: 0.5 }, needWater: true },
    { id: "cabane_c", name: "Cabane", building: "cabane_a", look: "cabane_a", role: "house", age: 1, seconds: 1, cost: [], houses: 3 },
  );
  raw.texts.ore_unknown = "Tu ne sais pas travailler ça. Pas encore.";
  raw.texts.need_plan = "Il faut le plan de quartier.";
  raw.texts.need_water = "Au bord de l'eau seulement.";
  raw.settings.mealSeconds = 60;
  change(raw);
  return raw;
}

/** The rules of the tests of the new tree. Checked: no problem. */
export function arbreRules(change: (raw: Record<string, any>) => void = () => {}): Rules {
  const checked = checkRules(arbreRaw(change));
  assertEquals(checked.problems, []);
  return checked.rules;
}

/** A world where `water` says which tiles are water. */
export const waterAt = (isWater: (x: number, y: number) => boolean): WorldView => ({
  water: (tiles: Point[]) => tiles.filter((t) => isWater(t.x, t.y)),
});

export function harness(R: Rules) {
  const sim = (s: GameState, a: Action, v?: WorldView) => reduce(s, a, R, v);
  const give = (s: GameState, items: Record<string, number>): GameState => {
    const out = structuredClone(s);
    out.inventory.size = Math.max(out.inventory.size, 40);
    for (const [id, n] of Object.entries(items)) out.inventory = add(out.inventory, R.items, id, n).inv;
    return out;
  };
  const pass = (s: GameState, seconds: number, view?: WorldView): GameState => {
    for (let t = 0; t < seconds - 1e-9; t += 0.25) s = sim(s, { type: "tick", dt: Math.min(0.25, seconds - t) }, view).state;
    return s;
  };
  /** Seconds until `done` is true (stepping by 0.25 s), or Infinity after `max`. */
  const until = (s: GameState, done: (s: GameState) => boolean, max = 600): { s: GameState; t: number } => {
    for (let t = 0; t < max; t += 0.25) {
      if (done(s)) return { s, t };
      s = sim(s, { type: "tick", dt: 0.25 }).state;
    }
    return { s, t: Infinity };
  };
  const put = (s: GameState, build: string, x: number, y: number, view?: WorldView): { s: GameState; id: number } => {
    s = sim(s, { type: "move", x: x + 1, y }).state;
    const p = sim(s, { type: "place", build, x, y, r: 0, cells: [{ x, y }] }, view);
    const placed = p.events.find((e) => e.type === "placed");
    if (!placed || placed.type !== "placed") throw new Error(`place ${build}: ${JSON.stringify(p.events)}`);
    return { s: sim(p.state, { type: "work", id: placed.id, dt: 100 }).state, id: placed.id };
  };
  const street = (from: number, to: number): Point[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y: 0 }));
  /** Three huts and a fire above the street y = 0, the `parts` under it (x = their place), then citizens come and take the jobs. */
  const hamlet = (parts: [name: string, build: string, x: number, view?: WorldView][], stock: Record<string, number> = {}) => {
    let s = give(newGame(R, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), { wood: 200, stone: 100, fiber: 100, rope: 20 });
    const id: Record<string, number> = {};
    for (const [name, build, x, view] of [["hut1", "hut", 0], ["hut2", "hut", -2], ["hut3", "hut", -4], ["fire", "campfire", -6], ...parts] as [string, string, number, WorldView?][]) {
      const y = name.startsWith("hut") || name === "fire" ? -1 : 1;
      const r = put(s, build, x, y, view);
      s = r.s;
      id[name] = r.id;
    }
    s = sim(s, { type: "path", tiles: street(-5, 40), on: true }).state;
    for (const [item, n] of Object.entries(stock)) {
      s = give(s, { [item]: n });
      const pile = parts.find((p) => p[0] === "pile");
      s = sim(s, { type: "move", x: pile?.[2] ?? 0, y: 2 }).state;
      s = sim(s, { type: "deposit", id: id.pile, item, n }).state;
    }
    return { s: sim(s, { type: "move", x: 0, y: 3 }).state, id };
  };
  return { sim, give, pass, until, put, street, hamlet, st };
}

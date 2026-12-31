/** The fixture rules with every World entry on top (fog, parts, villages, towns, launch). */
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameEvent, GameState, WorldView } from "../types.ts";

const base = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const s = (...p: (string | number)[]) => Array.from({ length: p.length / 2 }, (_, i) => ({ id: p[2 * i], n: p[2 * i + 1] }));
const item = (id: string) => ({ id, name: id, stack: 20 });

export const raw = {
  ...base,
  ages: [{ ...base.ages[0], reveal: 2 }, ...base.ages.slice(1)],
  items: [...base.items, item("beacon_broken"), item("beacon_fixed"), item("salt"), item("hull")],
  recipes: [...base.recipes, { id: "beacon_fixed", name: "Réparer", at: "hand", in: s("beacon_broken", 1, "stone", 2), out: { id: "beacon_fixed", n: 1 }, seconds: 1 },
    { id: "hull", name: "Coque", at: "hand", in: s("salt", 2, "wood", 1), out: { id: "hull", n: 1 }, seconds: 1 }],
  builds: [...base.builds, { id: "pad", name: "Pas de tir", building: "hut", look: "hut", role: "launchpad", age: 1, seconds: 1, cost: s("wood", 1) },
    { id: "lookout", name: "Guet", building: "hut", look: "hut", role: "decor", age: 1, seconds: 1, cost: s("wood", 1), scout: { areas: 3 } }],
  unlocks: [...base.unlocks, { id: "villes", name: "Villes", text: "", cost: s("wood", 1), seconds: 1, effects: { towns: true } }],
  biomes: [{ id: "meadow", name: "Prairie", home: true, gives: s("wood", 4) }, { id: "coast", name: "Côte", gives: s("salt", 6) }, { id: "moonrock", name: "Lune", world: "moon", gives: s("stone", 6) }],
  parts: [{ id: "beacon", name: "Balise", age: 1, item: "beacon_broken", fixed: "beacon_fixed", distance: [1, 2], angle: 0, text: "t" }],
  relics: [{ id: "grotto", name: "Grotte", age: 1, kind: "cave", distance: [2, 3], gives: s("stone", 3), text: "t" }],
  neighbours: [{ id: "fishers", name: "Pêcheurs", age: 1, biome: "coast", distance: [3, 3], angle: 90, exchanges: [{ want: { id: "wood", n: 2 }, give: { id: "salt", n: 4 } }], road: s("wood", 1), trust: 2, text: "t" }],
  links: [{ id: "porters", name: "Porteurs", cost: s("rope", 1), load: 10, tripSeconds: 1 }, { id: "boat", name: "Bateau", cost: s("wood", 1), load: 30, tripSeconds: 1, water: true }, { id: "horse", name: "Cheval", cost: [], load: 30, tripSeconds: 1, needs: "villes" }],
  townLevels: [{ id: 1, wants: s("wood", 5), mult: 1, cap: 20 }, { id: 2, wants: s("wood", 6), mult: 2, cap: 40 }],
  launch: { seconds: 5, needs: s("hull", 3) },
};

const checked = checkRules(raw);
export const rules = checked.rules;
export const problems = checked.problems;

export const game = (seed = 7): GameState => newGame(rules, { seed, start: { x: 0, y: 0 } });
export const act = (st: GameState, a: Action, view?: WorldView) => reduce(st, a, rules, view);
export function pass(st: GameState, seconds: number, step = 0.25): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += step) {
    const r = reduce(st, { type: "tick", dt: Math.min(step, seconds - t) }, rules);
    st = r.state;
    events.push(...r.events);
  }
  return { state: st, events };
}
export const why = (events: GameEvent[]) => events.flatMap((e) => e.type === "refused" ? [e.reason] : [])[0];

/** Ten inhabitants without work at the camp: a town is founded with people who leave it. */
export function peopled(s: GameState): GameState {
  s.citizens = Array.from({ length: 10 }, (_, i) => ({ id: 900 + i, name: `c${i}`, home: 0, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0 } as unknown as GameState["citizens"][number]));
  return s;
}

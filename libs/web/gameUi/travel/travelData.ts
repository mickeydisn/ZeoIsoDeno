/** What the travel screen says: the worlds, what the reserves hold, the size of a cargo. Pure. */
import { buildOf } from "@iso-engine/game/rules/lookup.ts";
import { HOME, planetOf, rulesOn } from "@iso-engine/game/land/planets.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";

export interface WorldCard {
  id: string;
  name: string;
  text: string;
  notes: string[];
  here: boolean;
  /** Already visited (or home): a cargo flight can be sent. */
  visited: boolean;
}

export function worldCards(s: GameState, rules: Rules): WorldCard[] {
  const now = planetOf(s);
  const card = (id: string, name: string, text: string, notes: string[]): WorldCard => ({ id, name, text, notes, here: id === now, visited: id === HOME || !!s.worlds?.[id] || id === now });
  return [
    card(HOME, "La première ville", "Chez toi : tout est resté comme tu l'as laissé.", []),
    ...(rules.planets ?? []).map((p) => card(p.id, p.name, p.text, [p.noRain ? "Jamais de pluie" : "", p.coldNights ? "Nuits froides" : ""].filter(Boolean))),
  ];
}

/** What the reserves and the pad hold: what a cargo is taken from. */
export function reserves(s: GameState, rules: Rules): Stack[] {
  const total = new Map<string, number>();
  for (const p of s.placed) {
    if (!p.built || !["depot", "launchpad"].includes(buildOf(rules, p.build)?.role ?? "")) continue;
    for (const st of p.store) total.set(st.id, (total.get(st.id) ?? 0) + st.n);
  }
  return [...total].filter(([, n]) => n > 0).map(([id, n]) => ({ id, n }));
}

/** What a first camp on `planet` needs: a fire, three huts, carriers, its own workshops, what its beacon asks that is not made there, and meals. */
export function campNeeds(s: GameState, rules: Rules, planet: string): Stack[] {
  const there = rulesOn(rules, planet), own = there.builds.filter((b) => b.planet === planet), made = new Set(own.flatMap((b) => [b.extractor?.item, ...(b.workshop?.out ?? []).map((o) => o.id)]));
  const need = new Map<string, number>(), add = (id: string, n: number) => void need.set(id, (need.get(id) ?? 0) + n);
  for (const id of ["campfire", "hut", "hut", "hut", "relay"]) for (const c of buildOf(there, id)?.cost ?? []) add(c.id, c.n);
  for (const b of own) {
    for (const c of b.cost) {
      const recipe = b.flag ? rules.recipes.find((r) => r.out.id === c.id) : undefined;
      // a part made by hand there: what it asks from home
      if (recipe) recipe.in.filter((i) => !made.has(i.id)).forEach((i) => add(i.id, i.n * c.n));
      else if (!made.has(c.id)) add(c.id, c.n);
    }
  }
  const held = new Map(reserves(s, rules).map((x) => [x.id, x.n])), food = (rules.settings.foods ?? []).find((id) => (held.get(id) ?? 0) >= 20) ?? "ration";
  add(food, 20);
  return [...need].map(([id, n]) => ({ id, n }));
}

/** The hold of a first camp: no more than the reserves have. */
export function firstCargo(s: GameState, rules: Rules, planet: string): Stack[] {
  const held = new Map(reserves(s, rules).map((x) => [x.id, x.n]));
  return campNeeds(s, rules, planet).map(({ id, n }) => ({ id, n: Math.min(n, held.get(id) ?? 0) })).filter((x) => x.n > 0);
}

/** What the reserves still lack for a first camp on `planet`, the fuel of the way included: without it one is stopped there. */
export function campLacks(s: GameState, rules: Rules, planet: string): Stack[] {
  const held = new Map(reserves(s, rules).map((x) => [x.id, x.n])), t = rules.travel;
  const all = [...campNeeds(s, rules, planet), ...(t ? [{ id: t.item, n: t.fuel }] : [])];
  return all.map(({ id, n }) => ({ id, n: n - (held.get(id) ?? 0) })).filter((x) => x.n > 0);
}

export const cargoSize = (cargo: Stack[]): number => cargo.reduce((n, x) => n + x.n, 0);

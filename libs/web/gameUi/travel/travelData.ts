/** What the travel screen says: the worlds, what the reserves hold, the size of a cargo. Pure. */
import { buildOf } from "@iso-engine/game/rules.ts";
import { HOME, planetOf } from "@iso-engine/game/planets.ts";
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

export const cargoSize = (cargo: Stack[]): number => cargo.reduce((n, x) => n + x.n, 0);

/** The launch pad as the screen tells it: what is missing and where it comes from, and the end figures. Pure. */
import { launchMissing, launchNeeds } from "@iso-engine/game/goals/ending.ts";
import { nameOf, openBuilds, standsAs } from "@iso-engine/game/rules/lookup.ts";
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import type { Figures } from "@iso-engine/game/types/world.ts";

export const padBuilt = (s: GameState, rules: Rules): boolean => s.placed.some((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "launchpad");

/** "Atelier : Scierie", "Récolte : Mine", "Pièce à retrouver : Antenne"... */
export function sourceOf(rules: Rules, item: string): string {
  const part = rules.parts?.find((p) => p.fixed === item);
  const id = part ? part.item : item;
  const out: string[] = [];
  if (part) out.push(`retrouve « ${part.name} » (voir la carte), puis répare-la`);
  const recipe = rules.recipes.find((r) => r.out.id === item);
  if (recipe && !part) out.push("fabrication à la main");
  const builds = rules.builds.filter((b) => b.extractor?.item === id && !part || b.workshop?.out.some((o) => o.id === item));
  if (builds.length) out.push(builds.map((b) => b.name).join(" ou "));
  const village = rules.neighbours?.find((n) => n.exchanges.some((x) => x.give.id === item));
  if (village) out.push(`échange avec ${village.name}`);
  return out.join(" ; ") || "récolte dans la nature";
}

/** The buildings that give `item`. */
const makersOf = (rules: Rules, item: string): string[] =>
  rules.builds.filter((b) => b.extractor?.item === item || b.workshop?.out.some((o) => o.id === item)).map((b) => b.id);

/** Where to go for it: one that stands (the camera goes there), else one that can be built; neither: null. */
export function placeFor(s: GameState, rules: Rules, item: string): { see: Point } | { build: string } | null {
  const ids = makersOf(rules, item);
  const at = s.placed.find((p) => p.built && ids.some((id) => standsAs(rules, p.build, id)));
  if (at) return { see: centerOf(at) };
  const open = openBuilds(s, rules).find((b) => ids.includes(b.id));
  return open ? { build: open.id } : null;
}

export interface LaunchLine {
  id: string;
  name: string;
  have: number;
  need: number;
  source: string;
}

export function launchLines(s: GameState, rules: Rules): LaunchLine[] {
  const missing = new Map(launchMissing(s, rules).map((m) => [m.id, m.n]));
  return launchNeeds(rules).map((n) => ({ id: n.id, name: nameOf(rules, n.id), need: n.n, have: n.n - (missing.get(n.id) ?? 0), source: sourceOf(rules, n.id) }));
}

export function duration(seconds: number): string {
  const min = Math.round(seconds / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

export function figureLines(f: Figures, towns: number, rules: Rules): [string, string][] {
  return [
    ["Temps de jeu", duration(f.time)],
    ["Habitants", String(f.people)],
    ["Objets fabriqués", String(f.made)],
    ["Meilleure cadence", `${Math.round(f.bestPerMin)} par minute`],
    ["Villes", String(towns + 1)],
    ["Bâtiments", String(f.buildings)],
    ["Pièces de capsule", String(f.parts)],
    ["Reliques", String(f.relics)],
    ["Échanges", String(f.trades)],
    ["Fabriqués à la main", String(f.handCrafts)],
    ...Object.entries(f.ages).map(([a, t]): [string, string] => [rules.ages.find((x) => String(x.id) === a)?.name ?? `Âge ${a}`, duration(t)]),
  ];
}

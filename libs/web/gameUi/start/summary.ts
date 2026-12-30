/** "Where I was": the lines shown before a saved game is taken up again. Pure. */
import { wordOf } from "@iso-engine/game/rules/lookup.ts";
import { difficultyOf } from "@iso-engine/game/day/difficulty.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

export function whereIWas(s: GameState, rules: Rules, name: string): string[] {
  const minutes = Math.max(1, Math.round(s.time / 60));
  const time = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  const built = s.placed.filter((p) => p.built).length;
  const sites = s.placed.length - built;
  const people = s.citizens.length;
  const lines = [
    `${name} · âge ${s.age} · ${difficultyOf(s, rules).name} · ${time} de jeu`,
    `${people} habitant${people > 1 ? "s" : ""}, ${built} bâtiment${built > 1 ? "s" : ""}${sites ? `, ${sites} chantier${sites > 1 ? "s" : ""} en cours` : ""}`,
  ];
  if (s.research) {
    const u = rules.unlocks.find((x) => x.id === s.research!.unlock);
    if (u) lines.push(`Recherche en cours : ${u.name}`);
  }
  if (s.queue[0]) {
    const r = rules.recipes.find((x) => x.id === s.queue[0].recipe);
    if (r) lines.push(`Fabrication en cours : ${wordOf(rules, r.out.id)}`);
  }
  return lines;
}

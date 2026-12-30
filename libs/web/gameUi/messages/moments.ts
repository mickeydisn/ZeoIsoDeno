/**
 * The big moments, in data only (no page): first hut, 10, 25, 50 and 100 people, a new age, a feast
 * after a wish granted. Each one is a short banner with pictures of what it brings; nothing is paused.
 */
import { wordOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameEvent, GameState, Rules } from "@iso-engine/game/types.ts";

export interface Moment {
  title: string;
  text: string;
  /** Items and buildings whose pictures are shown. */
  items: string[];
  builds: string[];
}

const PEOPLE = [10, 25, 50, 100];

export function momentsOf(events: readonly GameEvent[], s: GameState, rules: Rules): Moment[] {
  const out: Moment[] = [];
  const add = (title: string, text: string, items: string[] = [], builds: string[] = []) => out.push({ title, text, items, builds });
  const homes = () => s.placed.filter((p) => p.built && rules.builds.find((b) => b.id === p.build)?.houses).length;
  const raised = () => s.placed.filter((p) => p.built && !rules.builds.find((b) => b.id === p.build)?.salvage).length;
  for (const e of events) {
    if (e.type === "built" && raised() === 1) add("Premier bâtiment !", "Ton camp commence.", [], [e.build]);
    else if (e.type === "citizenArrived" && s.citizens.length === 1) add("Premier habitant !", "Il va travailler avec toi.");
    else if (e.type === "objectiveDone" && e.id === "m_path") add("Ça travaille sans toi !", "Le bois rentre tout seul.", ["wood"]);
    else if (e.type === "built" && rules.builds.find((b) => b.id === e.build)?.houses && homes() === 1) add("Premier toit !", "Des habitants vont venir.", [], [e.build]);
    else if (e.type === "citizenArrived" && PEOPLE.includes(s.citizens.length)) add(`${s.citizens.length} habitants !`, "Le village est en fête.");
    else if (e.type === "ageUp") add(rules.ages.find((a) => a.id === e.age)?.name ?? "Nouvel âge", "Nouveau :", [], e.builds.slice(0, 8));
    else if (e.type === "outingDone") add(e.plan ? "Plan trouvé !" : e.kind === "lost" ? "Retrouvé : fête !" : "Bien joué !", e.plan ?? `+${e.n} ${wordOf(rules, e.item)}`, [e.item]);
    else if (e.type === "visitDone") add(e.kind === "wish" ? "Fête au village !" : e.kind === "trade" ? "Marché conclu" : "Cadeau reçu", `+${e.n} ${wordOf(rules, e.item)}`, [e.item]);
  }
  return out;
}

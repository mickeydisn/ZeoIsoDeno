/// <reference lib="dom" />
/** On another planet the tutorial is over: this card lists the goals of the planet, as the rules say them. */
import { h } from "../../dom.ts";
import { progressOf } from "@iso-engine/game/objectives.ts";
import { planetTodo } from "../todo.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

export interface PlanetGoal {
  id: string;
  text: string;
  done: boolean;
  have: number;
  need: number;
}

/** `rules` may be the whole rules or those of the planet: only the goals of the planet are kept. */
export function planetGoals(s: GameState, rules: Rules): PlanetGoal[] {
  return rules.objectives.filter((o) => s.planet && o.planet === s.planet).slice(0, 6).map((o) => {
    const done = s.done.includes(o.id), p = progressOf(o.when, s, rules);
    return { id: o.id, text: o.text, done, have: done ? p.need : Math.min(p.have, p.need), need: p.need };
  });
}

/** What to do now, in a game whose town lives by itself (lively.ts); null elsewhere, and when all is done. */
export function nextLine(s: GameState, rules: Rules): string | null {
  const todo = rules.settings.lively ? planetTodo(s, rules) : null;
  return todo && (todo.need === undefined ? todo.line : `${todo.line} (${Math.floor(todo.have ?? 0)} / ${todo.need})`);
}

export function planetCard(s: GameState, rules: Rules): Node[] {
  const name = rules.planets?.find((p) => p.id === s.planet)?.name ?? "Ce monde";
  const next = nextLine(s, rules);
  return [
    h("div", { class: "head" }, h("b", {}, name)),
    ...(next ? [h("p", { class: "goal now" }, `À faire : ${next}`)] : []),
    ...planetGoals(s, rules).map((g) => h("p", { class: g.done ? "goal ok" : "goal" }, `${g.done ? "✓" : "○"} ${g.text} (${Math.floor(g.have)} / ${g.need})`)),
  ];
}

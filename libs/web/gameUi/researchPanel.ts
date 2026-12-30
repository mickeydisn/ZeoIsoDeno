/// <reference lib="dom" />
/**
 * The tab "Recherche" of a research building's window: the research running (or the one to choose) beside the state of
 * the current age (research/ageProgress.ts).
 */
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../dom.ts";
import { picture } from "./kit/icons.ts";
import { button, row, well } from "./kit/pieces.ts";
import { nextUseful, runningProgress } from "./researchTree.ts";
import { ageProgress } from "./research/ageProgress.ts";
import { unlockPicture } from "./research/pictures.ts";
import { costSquares, runningBlock, sentence } from "./research/side.ts";
import { statusOf } from "./research/status.ts";
import { showResearch } from "./research/text.ts";
import { unlockOf } from "@iso-engine/game/rulesLookup.ts";

/** The research the tab shows: the one running, else the one to search. */
function subject(s: GameState, rules: Rules): string | undefined {
  return s.research?.unlock ?? ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ??
    nextUseful(s, rules, (c, v) => say(rules, c, v))?.id;
}

/** The running one and what comes after it, or the one to search now. */
function current(s: GameState, rules: Rules, id: string | undefined, send?: (a: Action) => void): HTMLElement {
  const run = runningProgress(s, rules), u = id ? unlockOf(rules, id) : undefined;
  const card = (body: (HTMLElement | null)[], foot: (HTMLElement | null)[]) =>
    well(h("h3", {}, run ? "Recherche en cours" : "À chercher"), ...body, row(...foot));
  const act = (text: string, press: () => void, data: Record<string, string>, go = false) => button({ text, kind: go ? "go" : undefined, data, press });
  if (!u) return card([h("p", { class: "dim" }, "Rien à chercher pour l’instant.")], [act("Choisir une recherche", () => showResearch(), { research: "", k: "sv:choose" }, true)]);
  const name = h("button", { type: "button", class: "ui-pick", dataset: { research: u.id, k: `sv:card:${u.id}` }, onclick: () => showResearch(u.id) },
    row(picture(unlockPicture(rules, u)), h("b", {}, u.name)));
  if (run) {
    const line = s.studies.flatMap((x) => unlockOf(rules, x) ?? []);
    return card([
      name,
      ...runningBlock(s, rules),
      ...line.map((x, i) => button({ text: `${i + 1}. ${x.name}`, mini: true, title: `Ensuite : ${x.name}`, data: { research: x.id }, press: () => showResearch(x.id) })),
    ], [
      send ? act("Arrêter", () => send({ type: "stopResearch" }), { stop: "1", k: "sv:stop" }) : null,
      act("Tout le savoir", () => showResearch(u.id), { k: "sv:all" }, true),
    ]);
  }
  const can = statusOf(s, rules, u).kind === "possible";
  return card([name, h("p", { class: "dim", title: u.text }, sentence(u.text)), costSquares(s, rules, u)], [
    act("Choisir une recherche", () => showResearch(u.id), { research: "", k: "sv:choose" }, !(send && can)),
    send && can ? act("Chercher", () => send({ type: "research", unlock: u.id }), { start: u.id, k: "sv:start" }, true) : null,
  ]);
}

/** For any building that teaches; `place` starts placing a build, `send` gives the game an action. */
export function researchPanel(s: GameState, rules: Rules, place: (build: string) => void, send?: (a: Action) => void): HTMLElement {
  const id = subject(s, rules);
  return h("div", { class: "research-panel ui-stack" }, current(s, rules, id, send),
    h("div", { class: "sv" }, ageProgress(s, rules, "full", { open: showResearch, build: place, ...(send ? { send } : {}), ...(id ? { shown: id } : {}) })));
}

/// <reference lib="dom" />
/**
 * The tab "Recherche" of a research building's window: the research running (or the one to choose) beside the state of
 * the current age (research/ageProgress.ts).
 */
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { say, unlockOf } from "@iso-engine/game/rules.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../dom.ts";
import { nextUseful, runningProgress } from "./researchTree.ts";
import { ageProgress } from "./research/ageProgress.ts";
import { badge, button, pic, square, squares } from "./research/parts.ts";
import { unlockPicture } from "./research/pictures.ts";
import { costSquares, runningBlock, sentence } from "./research/side.ts";
import { statusOf } from "./research/status.ts";
import { showResearch } from "./research/text.ts";

/** The research the tab shows: the one running, else the one to search. */
function subject(s: GameState, rules: Rules): string | undefined {
  return s.research?.unlock ?? ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ??
    nextUseful(s, rules, (c, v) => say(rules, c, v))?.id;
}

/** The running one and what comes after it, or the one to search now. */
function current(s: GameState, rules: Rules, id: string | undefined, send?: (a: Action) => void): HTMLElement {
  const run = runningProgress(s, rules), u = id ? unlockOf(rules, id) : undefined;
  const card = (body: (HTMLElement | null)[], foot: (HTMLElement | null)[]) =>
    h("aside", { class: "sv-card" }, h("div", { class: "sv-cardbody" }, h("h3", { class: "sv-h3" }, run ? "Recherche en cours" : "À chercher"), ...body), h("div", { class: "sv-foot" }, ...foot));
  if (!u) return card([h("p", { class: "sv-desc" }, "Rien à chercher pour l’instant.")], [button("Choisir une recherche", () => showResearch(), "sv-main", { research: "", k: "sv:choose" })]);
  const name = h("button", { type: "button", class: "sv-rhead", dataset: { research: u.id, k: `sv:card:${u.id}` }, onclick: () => showResearch(u.id) },
    h("span", { class: "sv-art" }, pic(unlockPicture(rules, u))), h("h2", { class: "sv-h2" }, u.name));
  if (run) {
    const line = s.studies.flatMap((x) => unlockOf(rules, x) ?? []);
    return card([
      name,
      ...runningBlock(s, rules),
      line.length ? squares(...line.map((x, i) =>
        square({ url: unlockPicture(rules, x), title: `Ensuite : ${x.name}`, cls: "sv-k-line", mark: badge("line", i + 1), data: { research: x.id }, onclick: () => showResearch(x.id) }))) : null,
    ], [
      send ? button("Arrêter", () => send({ type: "stopResearch" }), "", { stop: "1", k: "sv:stop" }) : null,
      button("Tout le savoir", () => showResearch(u.id), "sv-main", { k: "sv:all" }),
    ]);
  }
  const can = statusOf(s, rules, u).kind === "possible";
  return card([name, h("p", { class: "sv-desc", title: u.text }, sentence(u.text)), costSquares(s, rules, u)], [
    button("Choisir une recherche", () => showResearch(u.id), send && can ? "" : "sv-main", { research: "", k: "sv:choose" }),
    send && can ? button("Chercher", () => send({ type: "research", unlock: u.id }), "sv-main sv-go", { start: u.id, k: "sv:start" }) : null,
  ]);
}

/** For any building that teaches; `place` starts placing a build, `send` gives the game an action. */
export function researchPanel(s: GameState, rules: Rules, place: (build: string) => void, send?: (a: Action) => void): HTMLElement {
  const id = subject(s, rules);
  return h("div", { class: "research-panel sv sv-tab" }, current(s, rules, id, send),
    h("div", { class: "sv-tab-age" }, ageProgress(s, rules, "full", { open: showResearch, build: place, ...(send ? { send } : {}), ...(id ? { shown: id } : {}) })));
}

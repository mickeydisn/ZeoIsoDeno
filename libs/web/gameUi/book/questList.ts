/// <reference lib="dom" />
/** The tab "Quêtes" of the journal: the quests of each line, the ones of now, the next ones, those done. */
import { h } from "../../dom.ts";
import { say as ruleText } from "@iso-engine/game/rules.ts";
import type { GameState, ObjectiveLine, Rules } from "@iso-engine/game/types.ts";
import { icon } from "../kit/icons.ts";
import { bar, fold, grow, row, say, stack, title } from "../kit/pieces.ts";
import { keyText } from "../messages/keyTexts.ts";
import { type Quest, questsOf } from "../windows/quests.ts";

const LINES: [ObjectiveLine, string][] = [["minute", "Pas à pas"], ["long", "Grands projets"], ["phase", "Changer d'âge"], ["grow", "Bâtiments qui grandissent"]];
/** The lines whose done quests are shown. */
const unfolded = new Set<ObjectiveLine>();

function line(q: Quest, rules: Rules): HTMLElement {
  const now = q.state === "now";
  return say([
    h("b", { class: now ? "" : "dim" }, q.text),
    now ? h("small", {}, keyText(q.help, ruleText(rules, q.help))) : null,
    now ? row(bar(q.need ? q.have / q.need : 0, q.text), h("small", { class: "ui-num" }, `${Math.floor(q.have)} / ${q.need}`)) : null,
  ], "", { picture: icon(q.state === "done" ? "check" : now ? "quest" : "lock"), data: { part: q.id } });
}

export function questList(s: GameState, rules: Rules, again: () => void): HTMLElement[] {
  const all = questsOf(s, rules);
  return LINES.flatMap(([id, name]) => {
    const list = all.filter((q) => q.line === id), now = list.filter((q) => q.state === "now"), past = list.filter((q) => q.state === "done");
    const next = list.filter((q) => q.state === "later" && !q.hidden).slice(0, id === "grow" ? 0 : 2);
    if (!list.length) return [];
    const open = unfolded.has(id), done = `Déjà faites (${past.length})`;
    const flip = () => (open ? unfolded.delete(id) : unfolded.add(id), again());
    return [h("section", { dataset: { group: id } }, title(name), stack(...[...now, ...next].map((q) => line(q, rules)),
      past.length ? fold(open, done, flip, grow(done)) : null, ...(open ? past.toReversed().map((q) => line(q, rules)) : [])))];
  });
}

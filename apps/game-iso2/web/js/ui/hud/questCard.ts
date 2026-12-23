/// <reference lib="dom" />
/** The quest of the moment, at the top left: its text, how far it is. A click opens the journal. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { type Quest, questsOf } from "../../../../../../libs/web/gameUi/quests.ts";
import { icon } from "../icons.ts";
import { bar } from "../strips/card.ts";

/** The step-by-step quest first, else the first one of the other lines. */
export const mainQuest = (s: GameState, rules: Rules): Quest | undefined => {
  const now = questsOf(s, rules).filter((q) => q.state === "now" && !q.hidden);
  return now.find((q) => q.line === "minute") ?? now[0];
};

export class QuestCard {
  readonly root: HTMLButtonElement;
  private key = "";

  constructor(open: () => void) {
    this.root = h("button", { type: "button", class: "i2-quest i2-panel", hidden: true, attrs: { title: "Ouvrir le journal des quêtes" }, onclick: open });
  }

  update(s: GameState, rules: Rules): void {
    const q = mainQuest(s, rules), key = JSON.stringify(q && [q.id, q.have]);
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !q;
    if (q) this.root.replaceChildren(icon("quest"), h("span", { class: "i2-wide-text" }, h("small", {}, "Quête"), h("b", {}, q.text), h("span", { class: "i2-run" }, bar(q.need ? q.have / q.need : 0), h("small", {}, `${Math.floor(q.have)} / ${q.need}`))));
  }
}

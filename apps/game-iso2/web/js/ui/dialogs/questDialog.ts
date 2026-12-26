/// <reference lib="dom" />
/** The journal: the quests of each line, those done, the ones of now, the next one. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, ObjectiveLine, Rules } from "@iso-engine/game/types.ts";
import { type Quest, questsOf } from "../../../../../../libs/web/gameUi/quests.ts";
import { icon } from "../icons.ts";
import { bar } from "../strips/card.ts";
import { anchor, busy, morph } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../windows/frames.ts";

const ID = "quests";
const LINES: [ObjectiveLine, string][] = [["minute", "Pas à pas"], ["long", "Grands projets"], ["phase", "Changer d'âge"], ["grow", "Bâtiments qui grandissent"]];

export class QuestDialog {
  private key = "";
  private state: GameState | null = null;
  constructor(private frames: Frames, private rules: Rules, private say: Say) {}

  toggle(): void {
    if (this.frames.close(ID)) return;
    this.frames.open(ID, { title: "Journal des quêtes", icon: "quest", width: 620, height: 470 });
    this.key = "";
    if (this.state) this.render(this.state);
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame) return;
    const all = questsOf(s, this.rules), key = JSON.stringify(all.map((q) => [q.id, q.state, q.have]));
    const held = busy(frame.root);
    if (key === this.key || this.key && held) return;
    this.key = key;
    const done = all.filter((q) => q.state === "done").length;
    frame.extra.replaceChildren(h("span", { class: "i2-chip" }, `${done} faites`));
    const keep = anchor(frame.body);
    morph(frame.body, LINES.flatMap(([line, name]) => {
      const list = all.filter((q) => q.line === line), now = list.filter((q) => q.state === "now"), next = list.filter((q) => q.state === "later" && !q.hidden).slice(0, line === "grow" ? 0 : 2), past = list.filter((q) => q.state === "done");
      if (!list.length) return [];
      return [h("h3", {}, name), ...now.map((q) => this.row(q)), ...next.map((q) => this.row(q)),
        ...(past.length ? [h("details", { class: "i2-past" }, h("summary", {}, `Déjà faites (${past.length})`), ...past.reverse().map((q) => this.row(q)))] : [])];
    }));
    keep();
  }

  private row(q: Quest): HTMLElement {
    const now = q.state === "now";
    return h("div", { class: `i2-row ${q.state}` }, icon(q.state === "done" ? "check" : now ? "quest" : "lock"),
      h("span", { class: "i2-wide-text" }, h("b", {}, q.text), now ? h("small", {}, this.say(q.help)) : null, now ? h("span", { class: "i2-run" }, bar(q.need ? q.have / q.need : 0), h("small", {}, `${Math.floor(q.have)} / ${q.need}`)) : null));
  }
}

/// <reference lib="dom" />
/** The journal: the quests of each line, the ones of now, the next ones, those done. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, ObjectiveLine, Rules } from "@iso-engine/game/types.ts";
import { type Quest, questsOf } from "../../../../../../libs/web/gameUi/windows/quests.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, fold, grow, row, say, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { anchor, busy, morph } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../windows/frames.ts";

const ID = "quests";
const LINES: [ObjectiveLine, string][] = [["minute", "Pas à pas"], ["long", "Grands projets"], ["phase", "Changer d'âge"], ["grow", "Bâtiments qui grandissent"]];

export class QuestDialog {
  private key = "";
  private state: GameState | null = null;
  /** The lines whose done quests are shown. */
  private unfolded = new Set<ObjectiveLine>();
  constructor(private frames: Frames, private rules: Rules, private say: Say) {}

  toggle(): void {
    if (this.frames.close(ID)) return;
    this.frames.open(ID, { title: "Journal des quêtes", icon: "quest", size: "m" });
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
    frame.say(`${all.filter((q) => q.state === "done").length} faites`);
    const keep = anchor(frame.body);
    morph(frame.body, LINES.flatMap(([line, name]) => {
      const list = all.filter((q) => q.line === line), now = list.filter((q) => q.state === "now"), next = list.filter((q) => q.state === "later" && !q.hidden).slice(0, line === "grow" ? 0 : 2), past = list.filter((q) => q.state === "done");
      if (!list.length) return [];
      const open = this.unfolded.has(line);
      const flip = () => {
        open ? this.unfolded.delete(line) : this.unfolded.add(line);
        this.key = "";
        setTimeout(() => this.state && this.render(this.state));
      };
      const done = `Déjà faites (${past.length})`;
      return [h("section", { dataset: { group: line } }, title(name), stack(...[...now, ...next].map((q) => this.row(q)),
        past.length ? fold(open, done, flip, grow(done)) : null, ...(open ? past.toReversed().map((q) => this.row(q)) : [])))];
    }));
    keep();
  }

  private row(q: Quest): HTMLElement {
    const now = q.state === "now";
    return say([
      h("b", { class: now ? "" : "dim" }, q.text),
      now ? h("small", {}, this.say(q.help)) : null,
      now ? row(bar(q.need ? q.have / q.need : 0, q.text), h("small", { class: "ui-num" }, `${Math.floor(q.have)} / ${q.need}`)) : null,
    ], "", { picture: icon(q.state === "done" ? "check" : now ? "quest" : "lock"), data: { part: q.id } });
  }
}

/// <reference lib="dom" />
/**
 * What is wrong in the village: a line with how many troubles and the colour of the worst, then the three gravest and
 * "Tout voir", which opens the whole list in the town window. What only waits is not counted.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { troublesNow, urgent } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { cls, fold, grow, plural } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Say } from "../types.ts";
import { act, Block, type Folds, inside } from "./block.ts";
import { troubleLines } from "./troubleLines.ts";

/** A new trouble makes the count blink this long (ms). */
const PULSE = 2100;
const SHOWN = 3;

export class AlertsBlock extends Block {
  /** The cause whose buildings are shown. */
  private shown = "";
  private known: Set<string> | null = null;
  private until = 0;
  private last: [GameState, Rules] | null = null;

  constructor(private say: Say, private folds: Folds, private goTo: (id: number) => void, private send: (ids: number[]) => void, private all: () => void) {
    super("alerts");
  }

  private again(): void {
    if (this.last) this.update(...this.last);
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    const list = troublesNow(s, rules, this.say), bad = urgent(list), n = bad.length;
    // a new one: the line blinks once
    const codes = new Set(bad.map((t) => t.code)), now = performance.now();
    if (this.known && [...codes].some((code) => !this.known!.has(code))) this.until = now + PULSE;
    this.known = codes;
    if (!list.length) return this.draw(null, () => []);
    const open = this.folds.isOpen("alerts", true), pulse = now < this.until, worst = bad.slice(0, SHOWN);
    const label = n ? plural(n, "alerte") : "Rien d’urgent";
    const tone = bad.some((t) => t.level === "red") ? "bad" : n ? "warn" : "dim";
    const said = [label, tone, pulse, open && [this.shown, worst.map((t) => [t.code, t.level, t.text, t.count, t.item])]];
    this.draw(said, () => {
      const head = fold(open, label, () => (this.folds.flip("alerts", true), this.again()), icon("warn"), grow(h("b", { class: cls(tone, pulse && "pulse") }, label)));
      if (!open) return [head];
      const lines = troubleLines(worst, { s, rules, say: this.say, shown: this.shown, show: (code) => (this.shown = code, this.again()), goTo: this.goTo, send: this.send, again: () => this.again() });
      return [head, inside(...lines, act("all", "Tout voir", () => this.all(), { kind: "link" }))];
    }, open);
  }
}

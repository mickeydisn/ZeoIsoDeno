/// <reference lib="dom" />
/**
 * What is stopped in the village: one line with how many causes and the colour of the worst, closed until the player
 * opens it. Then a line for each, with "Voir" (the next click goes to the next building) or "Envoyer"; a tap on a
 * cause says its buildings and how to repair. A reached limit is no problem: amber, and alone it is no alarm.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { type Alert, alertDetail, alertsOf } from "../../../../../../libs/web/gameUi/messages/alerts.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { itemPicture } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { cap, cls, fold, grow, note, plural } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { showChoice } from "../dialogs/choiceArt.ts";
import type { Say } from "../types.ts";
import { act, Block, type Folds, inside } from "./block.ts";

/** A new serious alert makes the count blink this long (ms). */
const PULSE = 2100;

const limit = (a: Alert) => a.code === "enough_stock";
const serious = (a: Alert) => a.level === "stuck" && !limit(a);
/** The serious ones first, the reached limits last. */
const rank = (a: Alert) => (serious(a) ? 0 : limit(a) ? 2 : 1);

export class AlertsBlock extends Block {
  /** The cause whose buildings are shown. */
  private shown = "";
  private turn = new Map<string, number>();
  private known: Set<string> | null = null;
  private until = 0;
  private last: [GameState, Rules] | null = null;

  constructor(private say: Say, private folds: Folds, private goTo: (id: number) => void, private send: (ids: number[]) => void) {
    super("alerts");
  }

  private again(): void {
    if (this.last) this.update(...this.last);
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    const list = alertsOf(s, rules, this.say, { all: true }).sort((a, b) => rank(a) - rank(b));
    // a new serious one: the line blinks once, it never opens by itself
    const bad = new Set(list.filter(serious).map((a) => a.code)), now = performance.now();
    if (this.known && [...bad].some((code) => !this.known!.has(code))) this.until = now + PULSE;
    this.known = bad;
    if (!list.length) return this.draw(null, () => []);
    const open = this.folds.isOpen("alerts"), pulse = now < this.until;
    const detail = open ? list.find((a) => a.code === this.shown) : undefined;
    const lines = detail ? alertDetail(s, rules, this.say, detail) : [];
    const calm = list.every(limit), n = list.length;
    const label = calm ? (n > 1 ? "Limites atteintes" : "Limite atteinte") : plural(n, "alerte");
    const said = [label, bad.size > 0, pulse, open ? list.map((a) => [a.code, a.level, a.short, a.ids.length, a.item]) : list[0].item, detail && [detail.code, detail.text, lines]];
    this.draw(said, () => {
      const head = fold(open, label, () => (this.folds.flip("alerts"), this.again()),
        calm && list[0].item ? itemPicture(list[0].item) : icon("warn"), grow(h("b", { class: cls(bad.size ? "bad" : calm ? "" : "gold", pulse && "pulse") }, label)));
      return open ? [head, inside(...list.flatMap((a) => this.line(a, detail === a ? lines : null)))] : [head];
    }, open);
  }

  private line(a: Alert, detail: { name: string; why: string; n: number }[] | null): HTMLElement[] {
    const see = () => {
      const i = (this.turn.get(a.code) ?? 0) % a.ids.length;
      this.turn.set(a.code, i + 1);
      this.goTo(a.ids[i]);
    };
    const [cause, repair] = a.text.split(" → ");
    // how to repair; else the whole sentence, when the line says only its start
    const advice = repair ? cap(repair) : a.nobody || cause.replace(/\.$/, "") === a.short ? "" : detail?.some((d) => d.why) ? "" : cause;
    const short = a.short ?? cause;
    const line = h("div", { class: "ui-row", dataset: { kind: a.code } },
      a.nobody ? icon("people") : a.item ? itemPicture(a.item) : icon("warn"),
      // the text wraps on at most two lines; the number and the button stay at the right
      h("button", { type: "button", class: cls("ui-grow", "al-text", serious(a) && "bad"), dataset: { do: "detail" }, title: a.text, attrs: { "aria-expanded": String(!!detail), "aria-label": `${short}, ${a.ids.length}` }, onclick: () => {
        this.shown = this.shown === a.code ? "" : a.code;
        this.again();
      } }, short),
      a.ids.length ? h("b", {}, String(a.ids.length)) : null,
      a.choice ? act("choose", "Choisir", () => showChoice(a.choice)) : a.nobody ? act("send", "Envoyer", () => this.send(a.ids)) : a.ids.length ? act("see", "Voir", see) : null);
    if (!detail) return [line];
    return [line, h("div", { class: "ui-well", dataset: { kind: a.code } },
      ...detail.map((d) => h("p", {}, `${d.name}${d.n > 1 ? ` ×${d.n}` : ""}${d.why ? ` : ${d.why}` : ""}`)), advice ? note(advice, "gold") : null)];
  }
}

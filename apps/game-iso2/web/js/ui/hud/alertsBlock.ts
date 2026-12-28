/// <reference lib="dom" />
/**
 * What is stopped in the village: one line with how many causes and the colour of the worst, closed until the player
 * opens it. Then a line for each, with "Voir" (the next click goes to the next building) or "Envoyer"; a tap on a
 * cause says its buildings and how to repair. A reached limit is no problem: amber, and alone it is no alarm.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { type Alert, alertDetail, alertsOf } from "../../../../../../libs/web/gameUi/alerts.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { icon, picture } from "../icons.ts";
import { showChoice } from "../dialogs/choiceArt.ts";
import type { Say } from "../types.ts";
import { Block, button, foldLine, type Folds } from "./block.ts";

/** A new serious alert makes the count blink this long (ms). */
const PULSE = 2100;

const limit = (a: Alert) => a.code === "enough_stock";
const serious = (a: Alert) => a.level === "stuck" && !limit(a);
/** The serious ones first, the reached limits last. */
const rank = (a: Alert) => (serious(a) ? 0 : limit(a) ? 2 : 1);
const cap = (t: string) => `${t[0].toUpperCase()}${t.slice(1)}`;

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
    const label = calm ? (n > 1 ? "Limites atteintes" : "Limite atteinte") : `${n} alerte${n > 1 ? "s" : ""}`;
    const said = [label, bad.size > 0, pulse, open ? list.map((a) => [a.code, a.level, a.short, a.ids.length, a.item]) : list[0].item, detail && [detail.code, detail.text, lines]];
    this.draw(said, () => {
      const tone = calm ? "calm" : bad.size ? "bad" : "warn";
      const head = foldLine(open, label, () => (this.folds.flip("alerts"), this.again()),
        calm && list[0].item ? picture(iconUrl(list[0].item)) : icon("warn"), h("b", { class: "i2-col-count" }, label));
      head.className = `i2-line ${tone}${pulse ? " pulse" : ""}`;
      return open ? [head, h("div", { class: "i2-col-body" }, ...list.flatMap((a) => this.line(a, detail === a ? lines : null)))] : [head];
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
    const tone = serious(a) ? "bad" : "warn", short = a.short ?? cause;
    const row = h("div", { class: `i2-col-alert ${tone}`, dataset: { kind: a.code } },
      h("span", { class: "i2-col-pic" }, a.nobody ? icon("people") : a.item ? picture(iconUrl(a.item)) : icon("warn"), h("em", {}, String(a.ids.length))),
      h("button", { type: "button", class: "i2-col-cause", dataset: { do: "detail" }, title: a.text, attrs: { "aria-expanded": String(!!detail), "aria-label": `${short}, ${a.ids.length}` }, onclick: () => {
        this.shown = this.shown === a.code ? "" : a.code;
        this.again();
      } }, short),
      ...(a.choice ? [button("choose", "Choisir", () => showChoice(a.choice))] : a.nobody ? [button("send", "Envoyer", () => this.send(a.ids))] : a.ids.length ? [button("see", "Voir", see)] : []));
    if (!detail) return [row];
    return [row, h("div", { class: "i2-col-detail", dataset: { kind: a.code } },
      ...detail.map((d) => h("p", {}, `${d.name}${d.n > 1 ? ` ×${d.n}` : ""}${d.why ? ` : ${d.why}` : ""}`)),
      ...(advice ? [h("p", { class: "i2-col-advice" }, advice)] : []))];
  }
}

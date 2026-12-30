/// <reference lib="dom" />
/**
 * The day, at the top of the right column: the hour, the strip of the 24 hours, the speed of the time, the people, and
 * what the village lacks.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { DayInfo } from "../../../../../../libs/web/gameUi/day/dayText.ts";
import type { DayFace } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { type Speed, SPEEDS } from "../../../../../../libs/web/gameUi/day/speed.ts";
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { grow, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { pixelText } from "../../../../../../libs/web/gameUi/kit/pixelText.ts";
import { dayParts, hourShort, nextPart, PART_NAME, partNow } from "./dayModel.ts";
import { dial } from "./dayView.ts";

const SPEED_TEXT: Record<Speed, string> = { 0: "Pause", 1: "Vitesse normale", 2: "Deux fois plus vite", 4: "Quatre fois plus vite", 8: "Huit fois plus vite" };
const SKY: Record<string, IconName> = { rain: "rain", fog: "fog", snow: "snow" };
/** The hour shown goes by this many minutes: it does not flicker. */
const STEP = 10;
/** A need is said only when it is getting low. */
const LOW = 0.8;

export interface DayAsks {
  /** The window that explains the day. */
  explain(d: DayInfo): void;
  /** What the village lacks. */
  need(id: string): void;
}

export class DayCard implements DayFace {
  speed: Speed = 1;
  asks: DayAsks | null = null;
  private last: DayInfo | null = null;
  private shown = "";
  private said = "";
  private main = h("button", { type: "button", class: "day-main", onclick: () => this.last && this.asks?.explain(this.last) });
  private needs = h("div", {});
  private buttons = SPEEDS.map((s) => h("button", { type: "button", class: s === 1 ? "on" : "", dataset: { speed: String(s) }, attrs: { title: SPEED_TEXT[s], "aria-label": SPEED_TEXT[s] }, onclick: () => this.set(s) }, s ? `×${s}` : icon("pause")));
  readonly root: HTMLElement;

  /** `people`: the line of the inhabitants, between the speeds and the needs. */
  constructor(people: HTMLElement) {
    this.root = h("div", { class: "day ui-box" }, this.main, h("div", { class: "day-speed" }, ...this.buttons), people, this.needs);
  }

  set(speed: Speed): void {
    this.speed = speed;
    for (const b of this.buttons) b.classList.toggle("on", b.dataset.speed === String(speed));
  }

  render(d: DayInfo): void {
    this.last = d;
    const low = d.needs.filter((n) => n.value < LOW), hour = Math.floor(d.clock.hour * 60 / STEP) * STEP / 60, kind = d.weather?.kind ?? "clear";
    const key = JSON.stringify([hour, d.season, kind]), said = JSON.stringify(low.map((n) => [n.id, Math.round(n.value * 100)]));
    if (key !== this.shown) {
      this.shown = key;
      const parts = dayParts(d.clock), now = partNow(parts, hour), dark = now.id === "night" || now.id === "dusk";
      const date = d.hour.split(" · ")[1] ?? d.season;
      this.main.title = `${now.says}. ${kind === "clear" ? "" : `${d.weather!.name}. `}Clique pour comprendre la journée.`;
      this.main.replaceChildren(
        row(icon(SKY[kind] ?? (dark ? "moon" : "sun")), pixelText(hourShort(hour), 2), h("span", { class: "said" }, h("b", { class: "gold" }, PART_NAME[now.id]), h("small", {}, date))),
        dial({ ...d.clock, hour }), h("small", {}, nextPart(parts, hour, !d.clock.rhythm)));
    }
    if (said === this.said) return;
    this.said = said;
    this.needs.replaceChildren(...low.map((n) =>
      h("button", { type: "button", class: `day-line ${n.level === "bad" ? "bad" : "gold"}`, dataset: { need: n.id }, title: `${n.name} : ${n.why}`, onclick: () => this.asks?.need(n.id) }, icon(n.id), grow(n.name), h("b", {}, `${Math.round(n.value * 100)} %`))));
  }
}

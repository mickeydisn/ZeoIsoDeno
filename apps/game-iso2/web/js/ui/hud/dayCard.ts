/// <reference lib="dom" />
/**
 * The day at the top right: hour, season, weather, what the village lacks, and the speed of the time.
 * Same public face as `DayStrip` of gameUi: the play controller takes one or the other.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { DayStrip } from "../../../../../../libs/web/gameUi/day/dayStrip.ts";
import type { DayInfo } from "../../../../../../libs/web/gameUi/day/dayText.ts";
import { type Speed, SPEEDS } from "../../../../../../libs/web/gameUi/day/speed.ts";
import { icon, type IconName } from "../icons.ts";

const SPEED_TEXT: Record<Speed, string> = { 0: "Pause", 1: "Vitesse normale", 2: "Deux fois plus vite", 4: "Quatre fois plus vite", 8: "Huit fois plus vite" };
const SKY: Record<string, IconName> = { clear: "sun", rain: "rain", fog: "fog", snow: "snow" };
const NEED: Record<string, IconName> = { food: "food", sleep: "sleep", warmth: "warmth" };

export class DayCard implements Pick<DayStrip, keyof DayStrip> {
  speed: Speed = 1;
  private shown = "";
  private sky = h("span", { class: "i2-day-sky" });
  private hour = h("b", {});
  private under = h("small", {});
  private mark = h("i", {});
  private needs = h("div", { class: "i2-day-needs" });
  private buttons = SPEEDS.map((s) => h("button", { type: "button", class: s === 1 ? "on" : "", dataset: { speed: String(s) }, attrs: { title: SPEED_TEXT[s], "aria-label": SPEED_TEXT[s] }, onclick: () => this.set(s) }, s ? `×${s}` : icon("pause")));
  readonly root = h("div", { class: "i2-day i2-panel" },
    h("div", { class: "i2-day-main" }, this.sky, h("div", { class: "i2-day-text" }, this.hour, this.under)),
    h("span", { class: "i2-day-line" }, this.mark), this.needs, h("div", { class: "i2-day-speed" }, ...this.buttons));

  set(speed: Speed): void {
    this.speed = speed;
    for (const b of this.buttons) b.classList.toggle("on", b.dataset.speed === String(speed));
  }

  /** How far the day is (0 to 1), and the season (0 to 3), as the thin line under the hour. */
  setDay(part: number, season: number, sun: string): void {
    this.mark.style.width = `${Math.round(part * 100)}%`;
    this.root.dataset.season = String(season);
    this.root.title = sun;
  }

  render(d: DayInfo): void {
    // a need is said only when it is getting low
    const low = d.needs.filter((n) => n.value < 0.8);
    const key = JSON.stringify([d.hour, d.phase.id, d.season, d.weather?.kind, low.map((n) => [n.id, Math.round(n.value * 100)])]);
    if (key === this.shown) return;
    this.shown = key;
    const night = d.phase.id === "night", kind = d.weather?.kind ?? "clear";
    this.sky.replaceChildren(icon(night && kind === "clear" ? "moon" : SKY[kind]));
    // "7 h 40 · Mars, printemps": the hour in large, the rest under it
    const [hour, date = d.season] = d.hour.split(" · ");
    this.hour.textContent = `${hour}, ${kind === "clear" ? d.phase.name.toLowerCase() : d.weather!.name.toLowerCase()}`;
    this.under.textContent = date;
    this.needs.replaceChildren(...low.map((n) =>
      h("span", { class: `i2-need ${n.level}`, dataset: { need: n.id }, attrs: { title: `${n.name} : ${n.why}` } }, icon(NEED[n.id]), h("b", {}, `${Math.round(n.value * 100)} %`))));
  }
}

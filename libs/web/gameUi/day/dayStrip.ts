/// <reference lib="dom" />
/** The day strip, under the clock: speed of the game, season, weather and needs. */
import { h } from "../../dom.ts";
import { type DayInfo, LEVEL_SIGN } from "./dayText.ts";
import { type Speed, SPEEDS } from "./speed.ts";

const SPEED_TEXT: Record<Speed, [string, string]> = { 0: ["❚❚", "Pause"], 1: ["×1", "Vitesse normale"], 2: ["×2", "Deux fois plus vite"], 4: ["×4", "Quatre fois plus vite"], 8: ["×8", "Huit fois plus vite"] };

export class DayStrip {
  speed: Speed = 1;
  private shown = "";
  private info = h("div", { class: "ds-info" });
  private buttons = SPEEDS.map((s) =>
    h("button", { type: "button", class: `ds-speed${s === 1 ? " on" : ""}`, dataset: { speed: String(s) }, attrs: { title: SPEED_TEXT[s][1], "aria-label": SPEED_TEXT[s][1] }, onclick: () => this.set(s) }, SPEED_TEXT[s][0]));
  readonly root = h("div", { class: "ds-root" }, this.info, h("div", { class: "ds-speeds" }, ...this.buttons));

  set(speed: Speed): void {
    this.speed = speed;
    for (const b of this.buttons) b.classList.toggle("on", b.dataset.speed === String(speed));
  }

  render(d: DayInfo): void {
    // the needs are said only when one is getting low
    const low = d.needs.some((n) => n.value < 0.8);
    const key = JSON.stringify([d.hour, d.phase.id, d.season, d.weather?.kind, d.weather?.why, d.needs.map((n) => [Math.round(n.value * 100), n.why])]);
    if (key === this.shown) return;
    this.shown = key;
    this.info.replaceChildren(
      h("span", { class: "ds-chip" }, `${d.hour} · ${d.phase.name}`),
      ...(d.weather ? [h("span", { class: "ds-chip ds-weather", attrs: { title: d.weather.why } }, `${d.weather.sign} ${d.weather.name}`)] : []),
      ...(low ? d.needs.filter((n) => n.value < 0.8) : []).map((n) =>
        h("span", { class: `ds-chip ds-need ${n.level}`, dataset: { need: n.id }, attrs: { title: n.why } }, `${LEVEL_SIGN[n.level]} ${n.sign} ${Math.round(n.value * 100)} %`)));
  }
}

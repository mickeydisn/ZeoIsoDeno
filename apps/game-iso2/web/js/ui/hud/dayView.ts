/// <reference lib="dom" />
/** The 24 hours as a strip of colours with a mark at now; and the window that explains the day. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { DayInfo } from "../../../../../../libs/web/gameUi/day/dayText.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { apart, grow, note, row, say } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { pixelText } from "../../../../../../libs/web/gameUi/kit/pixelText.ts";
import type { Frames } from "../windows/frames.ts";
import { dayParts, hourShort, nextPart, PART_NAME, partNow } from "./dayModel.ts";

const share = (hour: number): string => `${(hour / 24 * 100).toFixed(2)}%`;

/** The ground is the evening; a part that crosses midnight is drawn at both ends. */
export function dial(clock: DayInfo["clock"], big = false): HTMLElement {
  const bands = dayParts(clock).filter((p) => p.id !== "dusk").flatMap((p) => (p.from <= p.to ? [[p.from, p.to]] : [[p.from, 24], [0, p.to]]).map(([from, to]) =>
    h("i", { title: p.says, style: { left: share(from), width: share(to - from), background: `var(--${p.id})` } })));
  return h("span", { class: `dial${big ? " big" : ""}` }, ...bands, h("i", { class: "now", style: { left: share(clock.hour) } }));
}

const ID = "day";

export class DayWindow {
  private key = "";
  constructor(private frames: Frames) {}

  toggle(d: DayInfo): void {
    if (this.frames.close(ID)) return;
    this.key = "";
    this.frames.open(ID, { title: "La journée", icon: "sun", size: "s" });
    this.render(d);
  }

  render(d: DayInfo): void {
    const frame = this.frames.get(ID), { clock } = d;
    if (!frame) return;
    const key = JSON.stringify([hourShort(clock.hour), d.hour, d.weather?.kind, d.needs.map((n) => n.level)]);
    if (key === this.key) return;
    this.key = key;
    const parts = dayParts(clock), now = partNow(parts, clock.hour), low = d.needs.filter((n) => n.level !== "ok");
    frame.say(`Jour ${clock.day + 1}`);
    frame.body.replaceChildren(h("div", { class: "ui-stack" },
      row(pixelText(hourShort(clock.hour), 2), grow(h("b", { class: "gold" }, PART_NAME[now.id]), h("br"), now.says)),
      dial(clock, true),
      apart(...[0, 6, 12, 18, 24].map((x) => h("small", {}, `${x}h`))),
      h("div", { class: "dial-key" }, ...parts.flatMap((p) => [h("i", { class: "ui-dot", style: { "--c": `var(--${p.id})` } }), h("span", {}, p.says), h("b", {}, `${hourShort(p.from)} à ${hourShort(p.to)}`)])),
      say(d.season, d.weather ? `${d.weather.name}. ${d.weather.why}` : "", { picture: icon(d.weather?.kind === "clear" || !d.weather ? "sun" : d.weather.kind) }),
      ...low.map((n) => say(n.name, n.why, { picture: icon(n.id) })),
      note(nextPart(parts, clock.hour, !clock.rhythm))));
  }
}

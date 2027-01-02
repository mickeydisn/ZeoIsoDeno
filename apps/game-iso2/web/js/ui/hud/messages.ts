/// <reference lib="dom" />
/** The short messages under the tabs, the gains that rise ("+3 Bois"), and what is said beside the pointer. */
import { h } from "../../../../../../libs/web/dom.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import type { Tip } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import { icon, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Say } from "../types.ts";
import { saidPlace } from "./saidPlace.ts";

const MESSAGE_SECONDS = 4;
/** Gains of the same item closer than this add up. */
const SAME_GAIN_MS = 900;
const GAIN_MS = 1700;

export class Messages {
  readonly message = h("div", { class: "said-now ui-box", hidden: true, attrs: { role: "status" } });
  readonly gains = h("div", { class: "gains-up" });
  private timer = 0;
  private follow = 0;
  private last: { item: string; n: number; el: HTMLElement; at: number } | null = null;

  constructor(private rules: Rules, private say: Say) {}

  /** One at a time: a new one takes the place of the one shown. `item`: the picture shown before the words. */
  show(text: string, kind: "info" | "bad" | "good", item?: string): void {
    if (!text) return;
    this.message.className = `said-now ui-box ${kind}`;
    this.message.replaceChildren(item ? picture(iconUrl(item)) : icon(kind === "good" ? "check" : kind === "bad" ? "warn" : "info"), h("span", {}, text));
    this.message.hidden = true;
    void this.message.offsetWidth; // starts the small jump again
    this.message.hidden = false;
    this.place();
    clearTimeout(this.timer);
    clearInterval(this.follow);
    // a window may open while it is said
    this.follow = window.setInterval(() => this.place(), 250);
    this.timer = window.setTimeout(() => {
      this.message.hidden = true;
      clearInterval(this.follow);
    }, MESSAGE_SECONDS * 1000);
  }

  /** Out of the way of the windows (saidPlace.ts). */
  private place(): void {
    const style = this.message.style, home = this.message.parentElement;
    if (!home?.getBoundingClientRect || !globalThis.document?.querySelectorAll) return;
    Object.assign(style, { position: "", left: "", top: "", width: "", maxWidth: "" });
    const windows = [...document.querySelectorAll(".win")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    const column = document.querySelector(".hud-left")?.getBoundingClientRect(), at = home.getBoundingClientRect();
    const p = saidPlace(column?.height ? column : null, windows, { w: innerWidth, h: innerHeight }, this.message.getBoundingClientRect().top);
    // (absolute in the top bar, which is moved to the middle: its own corner is the origin)
    if (p) Object.assign(style, { position: "absolute", left: `${Math.round(p.x - at.left)}px`, top: `${Math.round(p.y - at.top)}px`, width: "max-content", maxWidth: `${Math.round(p.w)}px` });
  }

  gain(item: string, n: number): void {
    const now = performance.now(), g = this.last;
    if (g && g.item === item && now - g.at < SAME_GAIN_MS && g.el.isConnected) {
      n += g.n;
      g.el.remove();
    }
    const el = h("div", { class: "ui-box ui-row" }, picture(iconUrl(item)), h("span", {}, this.say("ui_gain", { n, item: nameOf(this.rules, item) })));
    this.gains.append(el);
    this.last = { item, n, el, at: now };
    setTimeout(() => el.remove(), GAIN_MS);
  }
}

/** What is pointed at: its name, what it gives, the gesture; and the bar that fills while the click is held. */
export class AimCard {
  readonly tip = h("div", { class: "aim ui-box ui-row", hidden: true });
  readonly hold = h("div", { class: "aim-hold", hidden: true }, bar(0, "", "ink"));
  private key = "";

  show(t: Tip | null, x: number, y: number): void {
    this.tip.hidden = !t;
    if (!t) return;
    const key = JSON.stringify(t);
    if (key !== this.key) {
      this.key = key;
      const bad = t.far || t.blocked ? "warn" : "";
      this.tip.replaceChildren(...[
        t.item ? picture(iconUrl(t.item)) : null,
        h("div", {}, h("b", {}, t.name, t.mark ? h("span", {}, ` ${t.mark}`) : null), t.goods
          ? h("span", { class: "ui-price" }, h("span", {}, t.goods.label), ...t.goods.list.map((g) => h("span", {}, picture(iconUrl(g.id)), g.text)))
          : t.gives ? h("span", { class: bad || "ok" }, t.gives) : null, ...(t.more ?? []).map((line) => h("small", {}, line)), t.hint ? h("small", { class: bad }, t.hint) : null),
      ].filter((e): e is HTMLElement => !!e));
    }
    // never under the pointer, never out of the window
    const w = this.tip.offsetWidth, hh = this.tip.offsetHeight;
    this.tip.style.left = `${Math.round(x + 20 + w > innerWidth ? x - 14 - w : x + 20)}px`;
    this.tip.style.top = `${Math.round(Math.max(4, Math.min(y + 18, innerHeight - hh - 4)))}px`;
  }

  holding(part: number | null, x: number, y: number): void {
    this.hold.hidden = part === null;
    if (part === null) return;
    Object.assign(this.hold.style, { left: `${Math.round(x - 26)}px`, top: `${Math.round(y + 22)}px` });
    (this.hold.firstElementChild!.firstElementChild as HTMLElement).style.width = `${Math.round(part * 100)}%`;
  }
}

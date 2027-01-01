/// <reference lib="dom" />
/** What the menus show over the feast: the clock and the guests, what the line is worth if one goes home now, and where the square is once it is out of sight. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points } from "../ending.ts";
import type { Seen } from "../haul/panel.ts";
import { HUES } from "./draw.ts";
import { GIFTS, type Parade, worth } from "./parade.ts";
import { PAIR, pairs } from "./rules.ts";

/** Px kept free about the sign: at the sides, at the top, at the bottom. */
const EDGE = { side: 50, top: 134, bottom: 120 };

export class FeastPanel {
  readonly el = h("div", { class: "freight feast-ui", hidden: true });
  private clock = h("b", { class: "clock", attrs: { role: "timer", "aria-label": "Temps restant" } });
  private guests = h("span", {});
  private shy = h("span", {});
  private hearts = h("span", {});
  /** How it stands, for the line at the top; what to do now, for the one at the bottom. */
  readonly facts = h("div", { class: "facts" }, ...([["timer", this.clock], ["people", this.guests], ["eye", this.shy], ["heart", this.hearts]] as const).map(([sign, says]) => h("span", { class: "fact" }, glyph(sign), says)));
  readonly task = h("div", { class: "task" });
  private count = h("b", {});
  private tip = h("i", { class: "tip" });
  private pin = h("div", { class: "pin first", hidden: true, style: { "--own": HUES.square } }, h("div", { class: "face" }, glyph("feast"), this.count), this.tip);
  private said = "";

  constructor() {
    this.el.append(h("div", { class: "pins" }, this.pin));
  }
  show(p: Parade, scale: number, seen: Seen): void {
    const left = Math.max(0, Math.ceil(p.clock)), n = p.line.length, sleeps = p.homes.some((d) => d.folk);
    this.clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, this.clock.classList.toggle("low", left <= 10);
    this.guests.textContent = `${p.guests}/${p.goal}`, this.guests.classList.toggle("lit", p.guests >= p.goal);
    this.shy.textContent = `${p.found}/${p.nooks.length}`;
    this.hearts.textContent = String(p.hearts);
    const couples = p.rule === "ball" ? pairs(p.line) : 0, band = p.ruling.band?.with ?? 0, held = (["music", "chain", "lull", "lamps", "decoy"] as const).filter((id) => p.held[id] > 0).map((id) => `${GIFTS[id].name} ${Math.ceil(p.held[id])} s`), says = [
      n ? `File de ${n} : ${points((worth(n) + couples * PAIR) * (p.cake ? 2 : 1) * scale)} points${p.cake ? " (×2)" : ""}${couples ? ` · ${couples} couple${couples > 1 ? "s" : ""}` : ""}` : sleeps ? "Suis les flèches jusqu’aux portes" : p.found < p.nooks.length ? `Encore ${p.nooks.length - p.found} timide${p.nooks.length - p.found > 1 ? "s" : ""} à trouver` : "Tout le monde est debout !", ...(band > 0 ? [`Fanfare ${Math.ceil(band)} s`] : []), ...(p.ruling.riddle ? [`« ${p.ruling.riddle.says} »`] : []), ...held].join(" · ");
    if (says !== this.said) this.said = says, this.task.textContent = says, this.task.className = `task ${n ? "" : "put"}`;
    const { x: sx, y: sy, z } = p.square, [x, y] = seen(sx, sy, z + 1), px = Math.max(EDGE.side, Math.min(innerWidth - EDGE.side, x)), py = Math.max(Math.min(EDGE.top, innerHeight * 0.36), Math.min(innerHeight - EDGE.bottom, y)), off = Math.hypot(x - px, y - py) > 30;
    this.pin.hidden = !n || !off || p.over, this.count.textContent = String(n);
    this.pin.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`, this.tip.style.transform = `rotate(${Math.atan2(y - py, x - px) - Math.PI / 2}rad) translateY(38px)`;
  }
}

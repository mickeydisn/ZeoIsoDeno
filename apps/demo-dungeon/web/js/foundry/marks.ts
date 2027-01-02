/// <reference lib="dom" />
/**
 * The words of « La Fonderie » over the picture: the names of the gates, what the workshops do, why a line is stuck, and from
 * above the height of raised pieces. The pictures on the ways in and out are in doors.ts.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Cut, Link } from "./chain.ts";
import { centre, type P3 } from "./shape.ts";
import { groundOf } from "./track.ts";
import type { Order, Plant, Track } from "./types.ts";

/** Where a point of the world is in the picture. */
export type Project = (x: number, y: number, z: number) => [number, number];
interface Mark { el: HTMLElement; says: string; x: number; y: number; seen: boolean; pin?: boolean; /** It hangs under its point. */ hangs?: boolean }

/** What the marks are about: the order chosen and its lines, the one pointed at, the track one is on. */
export interface Shown { order?: Order; links: readonly Link[]; focus?: number; track?: Track; cuts?: readonly Cut[] }
export class Marks {
  readonly root = h("div", { class: "signs" });
  private machines: Mark[] = [];
  private stuck: Mark[] = [];
  private highs: Mark[] = [];
  private alerts: Mark[] = [];
  private cutAt: Cut[] = [];
  /** A press on the alert of a cut line. */
  go: (cut: Cut) => void = () => {};
  private mark(list: Mark[], i: number): Mark {
    let m = list[i];
    if (!m) {
      m = list[i] = { el: h("div"), says: "", x: NaN, y: NaN, seen: false };
      m.el.hidden = true, this.root.append(m.el);
    }
    return m;
  }
  /** Placed, and shown, only when in the picture. */
  private put(m: Mark, [x, y]: [number, number], w: number, hh: number): boolean {
    const seen = x > -40 && y > -40 && x < w + 40 && y < hh + 40;
    if (seen !== m.seen) m.seen = seen, m.el.hidden = !seen;
    if (seen && (Math.abs(x - m.x) > 0.4 || Math.abs(y - m.y) > 0.4 || m.x !== m.x)) {
      m.x = x, m.y = y;
      m.el.style.transform = `translate(-50%, ${m.hangs ? "0" : m.pin ? "-100%" : "-50%"}) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    return seen;
  }
  private hide(m: Mark): void {
    if (m.seen) m.seen = false, m.el.hidden = true;
  }
  draw(p: Plant, { order, links, focus, track, cuts = [] }: Shown, project: Project, w: number, hh: number, zoom: number, above: boolean, free: { x: number; y: number; w: number; h: number }): void {
    const at = (c: P3, up: number) => project(c[0], c[1], c[2] + up);
    const shops = order ? [order.shop, order.then, p.ports[order.goal]?.m] : [];
    p.machines.forEach((machine, i) => {
      const m = this.mark(this.machines, i);
      const gate = machine.target === "gate" && !track && !!order?.ports.some((k) => p.ports[k].m === i);
      // (a way out no line goes to says by its name what leaves there)
      const shipped = machine.target === "gate" && !track && /^(Sortie ·|Carrière)/.test(machine.name ?? "");
      const says = shipped ? machine.name! : gate ? machine.kind === "goal" ? "Sortie" : "Entrée" : !shops.includes(i) || track ? "" : machine.kind === "goal" ? p.delivered ? `Entrepôt · ${p.delivered}` : "" : machine.kind !== "shop" ? "" : machine.left > 0 ? "au travail" : machine.ready > 0 ? "prêt" : "";
      if (!says) return this.hide(m);
      let x = 0, y = 0;
      for (const cell of machine.cells) x += cell % p.grid.w, y += Math.floor(cell / p.grid.w);
      const n = machine.cells.length, low = centre(p, machine.cells[0], groundOf(p, machine.cells[0]))[2];
      if (says !== m.says) m.says = says, m.el.textContent = says, m.el.className = `state ${machine.kind}${gate || shipped ? " gate" : ""}`;
      this.put(m, project(p.grid.x + x / n + 0.5, p.grid.y + y / n + 0.5, Math.max(low + 0.8, Math.min(machine.top, low + 3))), w, hh);
    });
    let n = 0;
    for (const l of links) {
      const t = l.track, q = t?.to && l.state === "error" ? t.path[Math.min(t.stuck ? t.stuckAt : t.path.length - 1, t.path.length - 1)] : undefined;
      // (the panel says it of the track one is on; at a door the red mark says enough, until one points at the line)
      if (!q || track || (q === t!.path.at(-1) && l.n !== focus)) continue;
      const m = this.mark(this.stuck, n++);
      if (l.why !== m.says) m.says = l.why, m.el.textContent = l.why, m.el.className = "stuck";
      this.put(m, at(centre(p, q.cell, q.h), 1.05), w, hh);
    }
    for (; n < this.stuck.length; n++) this.hide(this.stuck[n]);
    n = 0;
    if (above && zoom >= 24 && links.length) {
      for (const t of p.tracks) {
        for (const q of t.path) {
          const up = q.h - groundOf(p, q.cell);
          if (up < 2) continue;
          const m = this.mark(this.highs, n++), says = `+${up}`;
          if (says !== m.says) m.says = says, m.el.textContent = says, m.el.className = "state high";
          this.put(m, project(...centre(p, q.cell, q.h)), w, hh);
        }
      }
    }
    for (; n < this.highs.length; n++) this.hide(this.highs[n]);
    // (served orders cut: seen from any order; out of the picture, it waits at the edge)
    n = 0;
    for (const c of track ? [] : cuts) {
      let m = this.alerts[n];
      if (!m) {
        const el = h("button", { type: "button", class: "falarm", onclick: () => { const now = this.cutAt[this.alerts.findIndex((x) => x.el === el)]; if (now) this.go(now); } });
        el.hidden = true, this.root.append(el);
        m = this.alerts[n] = { el, says: "", x: NaN, y: NaN, seen: false, pin: true };
      }
      this.cutAt[n] = c;
      const says = `⚠ ${c.order}`;
      if (says !== m.says) m.says = says, m.el.textContent = says, m.el.setAttribute("aria-label", `Commande ${c.order} coupée : voir`);
      const cell = p.ports[c.door].cell, [x, y] = at(centre(p, cell, groundOf(p, cell)), above ? 1 : 2.4);
      const rx = free.w / 2 - 30, ry = free.h / 2 - 30, off = Math.max(Math.abs(x - free.x) / rx, Math.abs(y - free.y) / ry);
      this.put(m, off > 1 ? [free.x + (x - free.x) / off, free.y + (y - free.y) / off] : [x, y], w, hh);
      n++;
    }
    for (; n < this.alerts.length; n++) this.hide(this.alerts[n]);
  }
}

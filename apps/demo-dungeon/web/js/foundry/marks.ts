/// <reference lib="dom" />
/**
 * The marks of « La Fonderie » over the picture, for the order chosen only: on each building a square with what leaves or is
 * wanted, on each machine something plugs into a ring, framed in the colour of their line, an arrow over those one goes into; why a line is stuck, and from above the height of raised pieces.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { chip } from "./orders.ts";
import { css, type Cut, type Link, portsOf } from "./chain.ts";
import { makeGlyph, parcelGlyph, wantBadges } from "./glyphs.ts";
import type { Items } from "./parcels.ts";
import { centre, type P3 } from "./shape.ts";
import { groundOf, joinsOf } from "./track.ts";
import type { Filters } from "./status.ts";
import type { Order, Plant, Port, Track } from "./types.ts";

/** Where a point of the world is in the picture. */
export type Project = (x: number, y: number, z: number) => [number, number];
interface Mark { el: HTMLElement; says: string; x: number; y: number; seen: boolean; pin?: boolean; /** It hangs under its point. */ hangs?: boolean }

/** What the marks are about: the order chosen and its lines, the one pointed at, the building and the track one is on. */
export interface Shown { order?: Order; links: readonly Link[]; focus?: number; track?: Track; machine?: number; cuts?: readonly Cut[]; knots?: readonly Knot[] }
/** A machine with several ways in and out: one mark for all of them, its sign and the number of each line that leaves. `ports`: the way in, then those out. */
export interface Knot { cell: number; ports: readonly number[]; sign(): HTMLElement }

/** The arrows going into a mark from above, one for each line that ends there. */
const into = (lines: readonly Link[]): HTMLElement => h("span", { class: "fin" }, ...lines.map((l) => h("em", { style: { background: css(l.hex) } })));

export class Marks {
  readonly root = h("div", { class: "signs" });
  private ports: Mark[] = [];
  private joints: Mark[] = [];
  private hubs: Mark[] = [];
  private knots: readonly Knot[] = [];
  private machines: Mark[] = [];
  private stuck: Mark[] = [];
  private highs: Mark[] = [];
  private alerts: Mark[] = [];
  private cutAt: Cut[] = [];
  /** A press on the alert of a cut line. */
  go: (cut: Cut) => void = () => {};
  constructor(private items: Items) {}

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
  private fill(m: Mark, port: Port, line: Link): void {
    const says = JSON.stringify([port.out, port.gives, port.wants, line.hex]);
    if (says === m.says) return;
    m.says = says, m.pin = true;
    const item = port.out ? port.gives?.item : port.wants === "any" ? undefined : port.wants?.item;
    const known = item ? this.items[item] : undefined;
    const kids: HTMLElement[] = [];
    if (port.out) { if (port.gives) kids.push(parcelGlyph(port.gives, known?.icon, 24)); }
    else if (port.wants === "any") kids.push(h("span", {}, "🔥"));
    else if (port.wants) {
      // (drawn as the parcel it wants: one looks for the same picture)
      const { item: id, wrap, paint } = port.wants;
      kids.push(parcelGlyph({ item: id, wrap: wrap ?? undefined, paint: paint ?? 0, stamp: false, ribbon: false, pep: 0 }, known?.icon, 24));
      const badges = h("span", { class: "badges" }, ...wantBadges(port.wants, 13, false, port.wants.with && this.items[port.wants.with]?.icon).childNodes);
      kids.push(badges);
    }
    // (a way in has an arrow going into it; `i` points to a door out of the picture)
    m.el.style.setProperty("--s", css(line.hex));
    m.el.replaceChildren(...kids, ...(port.out ? [] : [into([line])]), h("i"));
  }
  /** The port whose mark is the nearest to (x, y) of the picture; of a knot, its way in. */
  under(x: number, y: number): number | undefined {
    let best: number | undefined, near = 20;
    this.ports.forEach((m, k) => {
      if (!m?.seen) return;
      // (a pin stands over its point)
      const d = Math.hypot(x - m.x, y - m.y + 26);
      if (d < near) near = d, best = k;
    });
    this.hubs.forEach((m, i) => {
      const d = Math.hypot(Math.max(0, Math.abs(x - m.x) - 14), y - m.y - 16);
      if (m.seen && this.knots[i] && d < near) near = d, best = this.knots[i].ports[0];
    });
    return best;
  }
  draw(p: Plant, filters: Filters, { order, links, focus, track, machine, cuts = [], knots = [] }: Shown, project: Project, w: number, hh: number, zoom: number, above: boolean, free: { x: number; y: number; w: number; h: number }): void {
    const at = (c: P3, up: number) => project(c[0], c[1], c[2] + up);
    const building = track && !track.to ? track : undefined, mine = links.find((l) => l.track === track && track);
    const joins = building ? joinsOf(p, building) : [], small = zoom < 24 ? " small" : "";
    // (one line pointed at: its marks alone)
    const passes = (l: Link) => focus !== undefined ? l.n === focus : l === mine || filters[l.state === "locked" ? "todo" : l.state];
    const byPort = new Map<number, Link>();
    for (const l of links) for (const k of portsOf(l)) if (!byPort.has(k) || l === mine || l.n === focus) byPort.set(k, l);
    const tied = new Set(knots.flatMap((k) => k.ports));
    p.ports.forEach((port, k) => {
      const m = this.mark(this.ports, k), line = byPort.get(k);
      if (!line || tied.has(k)) return this.hide(m);
      const door = joins.some((j) => "port" in j && j.port === k), own = line === mine;
      // (the filters of the map; the building looked at and the doors of the track one builds are always there)
      if (!door && !(port.m === machine && focus === undefined) && !passes(line)) return this.hide(m);
      this.fill(m, port, line);
      const c = centre(p, port.cell, groundOf(p, port.cell));
      const [x, y] = at(c, above ? 0.2 : 1.2);
      // (a door this track may go to, out of the picture: its mark waits at the edge, on the way to it)
      const rx = free.w / 2 - 28, ry = free.h / 2 - 28, off = Math.max(Math.abs(x - free.x) / rx, Math.abs(y - free.y) / ry), far = door && off > 1;
      const cls = `port ${port.out ? "out" : "in"} ${line.state}${door ? " wanted" : ""}${track && !door && !own ? " dim" : ""}${small}${far ? " far" : ""}`;
      if (m.el.className !== cls) m.el.className = cls;
      if (!this.put(m, far ? [free.x + (x - free.x) / off, free.y + (y - free.y) / off] : [x, y], w, hh)) return;
      const arrow = m.el.lastElementChild as HTMLElement | null;
      if (arrow) arrow.style.transform = far ? `rotate(${Math.atan2(y - free.y, x - free.x).toFixed(2)}rad)` : "";
    });
    // (a port taken away leaves no mark behind)
    for (let k = p.ports.length; k < this.ports.length; k++) this.hide(this.ports[k]);
    // (the machines with several ways)
    this.knots = knots;
    knots.forEach((knot, i) => {
      const m = this.mark(this.hubs, i), lines = knot.ports.map((k) => byPort.get(k)), [feeds, ...outs] = lines, all = lines.filter((l) => l !== undefined);
      const call = joins.some((j) => "port" in j && knot.ports.includes(j.port));
      if (!call && !all.some(passes)) return this.hide(m);
      const says = JSON.stringify(lines.map((l) => l && [l.n, l.hex]));
      if (says !== m.says) {
        m.says = says, m.hangs = true, m.el.style.setProperty("--s", feeds ? css(feeds.hex) : "#8d879c");
        m.el.replaceChildren(knot.sign(), h("span", { class: "fouts" }, ...outs.map((l) => l ? chip(l) : h("b", { class: "fnum free" }, "+"))));
      }
      const cls = `port knot${call ? " wanted" : ""}${track && !call && !all.includes(mine!) ? " dim" : ""}${small}`;
      if (m.el.className !== cls) m.el.className = cls;
      // (under its machine: what it feeds stands close by, with a mark above)
      const [x, y] = at(centre(p, knot.cell, groundOf(p, knot.cell)), 0);
      this.put(m, [x, y + zoom * 0.55 + 8], w, hh);
    });
    for (let i = knots.length; i < this.hubs.length; i++) this.hide(this.hubs[i]);
    // (the machines lines plug into)
    const rings = new Map<string, { track: number; piece: number; make: Parameters<typeof makeGlyph>[0]; lines: Link[] }>();
    for (const l of links) {
      for (const e of [l.from, l.to]) {
        if (e.kind !== "machine" || e.track === undefined || e.piece === undefined || !passes(l)) continue;
        const key = `${e.track}:${e.piece}`, had = rings.get(key) ?? { track: e.track, piece: e.piece, make: e.make, lines: [] };
        had.lines.push(l), rings.set(key, had);
      }
    }
    let r = 0;
    for (const { track: id, piece, make, lines } of rings.values()) {
      const q = p.tracks.find((t) => t.id === id)?.path[piece];
      if (!q) continue;
      const m = this.mark(this.joints, r++), says = `${make} ${lines.map((l) => l.n)}`;
      const coming = lines.filter((l) => l.to.kind === "machine" && l.to.track === id && l.to.piece === piece);
      if (says !== m.says) {
        m.says = says, m.pin = true, m.el.style.setProperty("--s", css(lines[0].hex));
        m.el.replaceChildren(makeGlyph(make, 20), ...(coming.length ? [into(coming)] : []));
      }
      const worst = ["error", "locked", "todo", "ok"].find((s) => lines.some((l) => l.state === s)), call = joins.some((j) => "track" in j && j.track === id && j.piece === piece);
      const cls = `port ring ${worst}${call ? " wanted" : ""}${track && !call && track.id !== id && !lines.includes(mine!) ? " dim" : ""}${small}`;
      if (m.el.className !== cls) m.el.className = cls;
      this.put(m, at(centre(p, q.cell, q.h), 1.05), w, hh);
    }
    for (; r < this.joints.length; r++) this.hide(this.joints[r]);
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
      if (!q || !filters.error || track || (q === t!.path.at(-1) && l.n !== focus)) continue;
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

/// <reference lib="dom" />
/**
 * Where things go in and out, in the three games of tracks: a clear cube on the tile, green where they go in, red where they go
 * out, and in it the picture of what passes. Only of what is chosen; all of them while one builds a track.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { freeSections, openCell } from "./ground.ts";
import type { Aim } from "./ghosts.ts";
import { makeGlyph, parcelGlyph, wantBadges } from "./glyphs.ts";
import type { Project } from "./marks.ts";
import type { Items } from "./parcels.ts";
import { centre, UP } from "./shape.ts";
import type { P3, Solid } from "./solid.ts";
import { back, dirAt, groundOf, isQuay, joinsOf, shown, stepOf } from "./track.ts";
import { isLoose, type Make, type Parcel, type Plant, type Track } from "./types.ts";

export interface Door {
  cell: number;
  h: number;
  out: boolean;
  /** The track one builds may end there. */
  goal: boolean;
  /** Of a building; else the open end of a line, or a machine on a line (`make`). */
  port?: number;
  make?: Make;
  /** What passes there, two at most. */
  goods: readonly Parcel[];
  /** A picture of the game's own, in place of the goods. */
  sign?: string;
}
export const IN = 0x35d873, OUT = 0xff4b3e;
/** Half the width of a cube, how high it is, half the width of an edge. */
const HALF = 0.36, TALL = 0.44, EDGE = 0.022;

/** What is to be seen now. */
export function doorsOf(p: Plant, { drive, machine, links = [], focus, ports, goods, signs }: Aim): Door[] {
  if (!drive) return [];
  const { track } = drive, joins = track && !track.to ? joinsOf(p, track) : [], list: Door[] = [], held = new Set<string>();
  const add = (d: Door) => { const key = `${d.cell} ${d.h}`; held.has(key) || (held.add(key), list.push(d)); };
  const port = (k: number) => {
    const q = p.ports[k];
    if (q && p.portAt.get(q.cell) === k && shown(p, k)) add({ cell: q.cell, h: groundOf(p, q.cell), out: q.out, goal: joins.some((j) => "port" in j && j.port === k), port: k, goods: goods?.(k) ?? [], sign: signs?.(k) });
  };
  const station = (id: number, piece: number, out: boolean, goal = false) => {
    const q = p.tracks.find((t) => t.id === id)?.path[piece];
    if (q) add({ cell: q.cell, h: q.h, out, goal, make: q.make, goods: [] });
  };
  // (an open end: where a line begins with nothing before it, and where it stops)
  const open = (t: Track) => {
    const a = t.path[0], b = t.path.at(-1)!;
    // (a platform alone: in on one side, out on the other, as a machine)
    if (isQuay(t)) {
      const d = dirAt(p, t, 0);
      for (const out of [false, true]) {
        const cell = stepOf(p.grid, a.cell, out ? d : back(d));
        if (openCell(p, cell)) add({ cell, h: groundOf(p, cell), out, goal: !out && !!track && track !== t && !track.to, make: "brake", goods: [] });
      }
      return;
    }
    if (!t.to && t.path.length > 1) add({ cell: b.cell, h: b.h, out: true, goal: false, goods: "port" in t.from && t.from.port >= 0 ? goods?.(t.from.port) ?? [] : [] });
    if (isLoose(t)) add({ cell: a.cell, h: a.h, out: false, goal: false, goods: [] });
  };
  const ends = (t: Track) => {
    if ("track" in t.from) station(t.from.track, t.from.piece, true);
    else port(t.from.port);
    if (t.to) "port" in t.to ? port(t.to.port) : station(t.to.track, t.to.piece, false);
    open(t);
  };
  if (track) {
    for (const k of ports?.() ?? []) port(k);
    for (const j of joins) if ("track" in j) station(j.track, j.piece, false, true);
    ends(track);
    for (const t of p.tracks) open(t);
    for (const s of freeSections(p)) open({ id: -1, from: { port: -1 }, path: s.path, riders: [], stuck: "", stuckAt: 0 });
    return list;
  }
  if (machine !== undefined) p.ports.forEach((q, k) => { if (q.m === machine) port(k); });
  const l = focus === undefined ? undefined : links.find((o) => o.n === focus);
  if (l) {
    if (l.track) ends(l.track);
    for (const [e, out] of [[l.from, true], [l.to, false]] as const) {
      if (e.kind === "building") port(e.port);
      else if (e.kind === "machine" && e.track !== undefined && e.piece !== undefined) station(e.track, e.piece, out);
    }
  }
  return list;
}

/** A clear cube with its edges. */
export function cube(to: Solid, lines: Solid, hex: number, [x, y, z]: P3, half: number, tall: number): void {
  to.box(hex, x - half, y - half, z, x + half, y + half, z + tall);
  const e = EDGE;
  for (const u of [-half, half]) for (const v of [-half, half]) lines.box(hex, x + u - e, y + v - e, z, x + u + e, y + v + e, z + tall);
  for (const h of [z, z + tall]) {
    for (const u of [-half, half]) lines.box(hex, x + u - e, y - half, h - e, x + u + e, y + half, h + e), lines.box(hex, x - half, y + u - e, h - e, x + half, y + u + e, h + e);
  }
}
const foot = (p: Plant, d: Door): P3 => { const [x, y, z] = centre(p, d.cell, d.h); return [x, y, z - UP + 0.03]; };
/** The cubes; where the track one builds may end, they are fuller. */
export function cubes(p: Plant, doors: readonly Door[], soft: Solid, strong: Solid, lines: Solid): void {
  const calls = doors.some((d) => d.goal);
  for (const d of doors) cube(calls && !d.goal ? soft : strong, lines, d.out ? OUT : IN, foot(p, d), HALF, TALL);
}

interface Mark { el: HTMLElement; says: string; cls: string; x: number; y: number; on: boolean }
/** The pictures in the cubes. */
export class DoorMarks {
  readonly root = h("div", { class: "fdoors" });
  private marks: Mark[] = [];
  private doors: readonly Door[] = [];
  constructor(private items: Items) {}

  private signs(p: Plant, d: Door, size: number): HTMLElement[] {
    if (d.sign) return [h("span", {}, d.sign)];
    if (d.make) return [makeGlyph(d.make, size)];
    const want = d.port === undefined ? undefined : p.ports[d.port].wants, asks = !d.out && want && want !== "any" && !p.ports[d.port!].open ? want : undefined;
    if (want === "any") return [h("span", {}, "🔥")];
    const all = d.goods.slice(0, 2).map((g) => parcelGlyph(g, this.items[g.item]?.icon, d.goods.length > 1 ? size * 0.72 : size));
    return asks ? [...all, h("span", { class: "badges" }, ...wantBadges(asks, 12, false, asks.with && this.items[asks.with]?.icon).childNodes)] : all;
  }
  /** `free`: what the panels leave of the picture; a way in one may go to, out of it, waits at its edge. */
  draw(p: Plant, doors: readonly Door[], project: Project, zoom: number, free: { x: number; y: number; w: number; h: number }): void {
    const size = Math.round(Math.max(11, Math.min(34, zoom * 0.56)));
    this.doors = doors;
    const edge: [number, number][] = [];
    while (this.marks.length < doors.length) {
      const el = h("div", { class: "fdoor", hidden: true });
      this.root.append(el), this.marks.push({ el, says: "", cls: "", x: NaN, y: NaN, on: false });
    }
    this.marks.forEach((m, i) => {
      const d = doors[i], [fx, fy, fz] = d ? foot(p, d) : [0, 0, 0], [x0, y0] = d ? project(fx, fy, fz + TALL / 2) : [0, 0];
      const rx = free.w / 2 - 24, ry = free.h / 2 - 24, off = Math.max(Math.abs(x0 - free.x) / rx, Math.abs(y0 - free.y) / ry), far = !!d?.goal && d.port !== undefined && off > 1;
      const ex = free.x + (x0 - free.x) / off, ey = free.y + (y0 - free.y) / off;
      // (at the edge: only what says what it wants, and not one over another)
      const on = !!d && (far ? (!!d.sign || d.goods.length > 0) && !edge.some(([x, y]) => Math.hypot(x - ex, y - ey) < 44) : off < 1.6);
      if (far && on) edge.push([ex, ey]);
      if (on !== m.on) m.on = on, m.el.hidden = !on;
      if (!on) return;
      const says = JSON.stringify([d.port, d.make, d.sign, d.goods, d.out, size]), cls = `fdoor ${d.out ? "out" : "in"}${d.goal ? " goal" : ""}${far ? " far" : ""}`;
      if (says !== m.says) m.says = says, m.el.style.setProperty("--w", `${size}px`), m.el.replaceChildren(...this.signs(p, d, size), h("i"));
      if (cls !== m.cls) m.cls = m.el.className = cls;
      const x = far ? ex : x0, y = far ? ey : y0;
      if (far) (m.el.lastElementChild as HTMLElement).style.transform = `rotate(${Math.atan2(y0 - free.y, x0 - free.x).toFixed(2)}rad)`;
      if (Math.abs(x - m.x) > 0.3 || Math.abs(y - m.y) > 0.3 || m.x !== m.x) m.x = x, m.y = y, m.el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }
  /** The way in or out of a building whose cube is under that point of the picture. */
  under(x: number, y: number): number | undefined {
    let best: number | undefined, near = 20;
    this.marks.forEach((m, i) => {
      const d = m.on && this.doors[i]?.port !== undefined ? Math.hypot(x - m.x, y - m.y) : Infinity;
      if (d < near) near = d, best = this.doors[i].port;
    });
    return best;
  }
}

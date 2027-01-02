/**
 * The ghosts of « La Fonderie »: what « build » would lay and where it leads; the rest of a track left midway (waiting).
 * The cursor itself is in cursor.ts, what is chosen and where things go in and out in shells.ts.
 */
import type { Cut, Link } from "./chain.ts";
import type { Knot } from "./marks.ts";
import type { Drive } from "./drive.ts";
import { build, type Built, centre, UP } from "./shape.ts";
import { back, freeSections } from "./ground.ts";
import type { P3, Solid } from "./solid.ts";
import type { Way } from "./trace.ts";
import { asTrack } from "./sections.ts";
import { dirAt, heading, isStation, stepOf } from "./track.ts";
import { type Dir, fallFor, type Order, type Piece, type Plant, spanOf } from "./types.ts";

/** What the view is asked to show besides the tracks as they are. */
export interface Aim {
  drive?: Drive;
  /** The building chosen. */
  machine?: number;
  /** The order chosen, its lines, and the one pointed at. */
  order?: Order;
  links?: readonly Link[];
  focus?: number;
  /** Served orders with a line cut. */
  cuts?: readonly Cut[];
  /** Machines with several ways, each shown by one mark. */
  knots?: readonly Knot[];
}
const ALONG: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** What followed a piece changed midway, and waits to be joined again: a track of glass, a plate where it begins. */
export function waiting(p: Plant, drive: Drive | undefined, out: Built, hex = 0xffb050, side = 0x9a6a3a): void {
  if (!drive?.track || !drive.tail) return;
  const { path, to } = drive.tail, [x, y, z] = centre(p, path[0].cell, path[0].h), r = 0.34;
  out.frame.quad(hex, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]);
  if (path.length > 1) build(p, { ...drive.track, path, to, riders: [] }, out, { rail: hex, side, deck: hex }, 1);
}
/** The sections of the ground no track goes through yet: in their own colour, with an arrow before each way in. */
export function fixtures(p: Plant, out: Built): void {
  for (const s of freeSections(p)) {
    const t = asTrack(s), n = s.path.length - 1;
    build(p, t, out, { rail: s.color, side: 0x4a3f66, deck: 0xfff1d6 });
    const ins: [Piece, Dir][] = [[s.path[0], s.first]];
    if (s.both) ins.push([s.path[n], back(dirAt(p, t, n))]);
    for (const [q, d] of ins) {
      const [x, y, z0] = centre(p, q.cell, q.h), z = z0 + 0.12, [dx, dy] = ALONG[d];
      out.frame.quad(0x3ee07a, [x + dx * 0.4, y + dy * 0.4, z], [x - dx * 0.3 - dy * 0.34, y - dy * 0.3 + dx * 0.34, z], [x - dx * 0.1, y - dy * 0.1, z], [x - dx * 0.3 + dy * 0.34, y - dy * 0.3 - dx * 0.34, z]);
    }
  }
}
/** The short way to lay, as one arrow on the ground: a dark edge, its colour, a wide head. */
export function shownWay(p: Plant, way: Way, hex: number, out: Solid): void {
  const at = way.map((q) => { const [x, y, z] = centre(p, q.cell, q.h); return [x, y, z - UP + 0.08] as P3; }), last = at.length - 1;
  if (last < 1) return;
  const unit = (i: number) => { const [a, b] = [at[i - 1], at[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const [ex, ey] = unit(last), tip = at[last];
  for (const [r, lift, color] of [[0.15, 0, 0x2a2140], [0.09, 0.02, hex]]) {
    for (let i = 1; i <= last; i++) {
      const [dx, dy] = unit(i), [a, b] = [at[i - 1], at[i]], end = i === last ? -0.3 : r;
      // (each goes on to the far edge of the next: the corners are square)
      out.quad(color, [a[0] - dx * r - dy * r, a[1] - dy * r + dx * r, a[2] + lift], [b[0] + dx * end - dy * r, b[1] + dy * end + dx * r, b[2] + lift], [b[0] + dx * end + dy * r, b[1] + dy * end - dx * r, b[2] + lift], [a[0] - dx * r + dy * r, a[1] - dy * r - dx * r, a[2] + lift]);
    }
    const big = r + 0.24, z = tip[2] + lift, e = r - 0.1;
    out.quad(color, [tip[0] + ex * (0.42 + e), tip[1] + ey * (0.42 + e), z], [tip[0] - ex * (0.3 + e) - ey * big, tip[1] - ey * (0.3 + e) + ex * big, z], [tip[0] - ex * (0.3 + e), tip[1] - ey * (0.3 + e), z], [tip[0] - ex * (0.3 + e) + ey * big, tip[1] - ey * (0.3 + e) - ex * big, z]);
  }
}
/** `over`: drawn over all, even behind a building. */
export function ghosts(p: Plant, { drive }: Aim, out: Built, over: Built): void {
  const plate = (to: Built, cell: number, h: number, hex: number, r: number, lift = 0) => {
    const [x, y, z] = centre(p, cell, h);
    to.frame.quad(hex, [x - r, y - r, z + lift], [x + r, y - r, z + lift], [x + r, y + r, z + lift], [x - r, y + r, z + lift]);
  };
  const track = drive?.track;
  if (!drive || !track) return;
  const here = drive.piece!, plan = drive.plan(), d = drive.facing!, bent = d !== drive.ahead;
  /** An arrow over a tile, the way one would go. */
  const arrow = (cell: number, h: number, way: Dir, hex: number) => {
    const [x, y, z0] = centre(p, cell, h), z = z0 + 0.14, [dx, dy] = ALONG[way];
    over.frame.quad(hex, [x + dx * 0.42, y + dy * 0.42, z], [x - dx * 0.1 - dy * 0.3, y - dy * 0.1 + dx * 0.3, z], [x + dx * 0.04, y + dy * 0.04, z], [x - dx * 0.1 + dy * 0.3, y - dy * 0.1 - dx * 0.3, z]);
  };
  if (typeof plan === "string") {
    // (a finished end asks for nothing)
    let to = stepOf(p.grid, here.cell, d);
    for (let n = 1; n < spanOf(here.make) && to >= 0; n++) to = stepOf(p.grid, to, d);
    if (to >= 0 && !(track.to && drive.at === track.path.length - 1)) plate(over, to, here.h, 0xff5a4d, 0.3, 0.1);
  } else if (plan.side) arrow(stepOf(p.grid, here.cell, d), here.h, d, 0xff8ad0);
  else {
    const before = track.path.slice(0, drive.at + 1).map((q, k) => k === drive.at ? { ...q, face: d } : q);
    const as = { ...track, path: [...before, ...plan.pieces], to: plan.to, riders: [] }, end = as.path[as.path.length - 1];
    build(p, as, out, { rail: 0x7dffb0, side: 0x2f8a5c, deck: 0x7dffb0 }, bent ? drive.at : drive.at + 1);
    if (isStation(end.make)) {
      // a machine: its arch, its colour to come
      const [x, y, z] = centre(p, end.cell, end.h), [dx, dy] = ALONG[d];
      for (const v of [-0.39, 0.39]) out.frame.turned(0x7dffb0, x - dy * v, y + dx * v, dx, dy, -0.09, 0.09, -0.05, 0.05, z, z + 0.78);
      out.frame.turned(0x7dffb0, x, y, dx, dy, -0.16, 0.16, -0.45, 0.45, z + 0.74, z + 0.86);
    }
    let tip = end.cell;
    for (let n = 1; n < spanOf(end.make) && tip >= 0; n++) tip = stepOf(p.grid, tip, heading(p, as));
    if (!plan.to && tip >= 0) arrow(tip, end.h - fallFor(end), heading(p, as), 0xffe14a);
  }
}

/**
 * The ghosts of « La Fonderie »: what « build » would lay and where it leads, the rest of a track left midway.
 * The cursor itself is in cursor.ts, what is chosen and where things go in and out in shells.ts.
 */
import type { Cut, Link } from "./chain.ts";
import type { Knot } from "./marks.ts";
import type { Drive } from "./drive.ts";
import { build, type Built, centre } from "./shape.ts";
import { heading, isStation, stepOf } from "./track.ts";
import { type Dir, fallFor, type Order, type Plant, spanOf } from "./types.ts";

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
/** `over`: drawn over all, even behind a building. */
export function ghosts(p: Plant, { drive }: Aim, out: Built, over: Built): void {
  const plate = (to: Built, cell: number, h: number, hex: number, r: number, lift = 0) => {
    const [x, y, z] = centre(p, cell, h);
    to.frame.quad(hex, [x - r, y - r, z + lift], [x + r, y - r, z + lift], [x + r, y + r, z + lift], [x - r, y + r, z + lift]);
  };
  const track = drive?.track;
  if (!drive || !track) return;
  if (drive.tail) {
    const { path, to } = drive.tail;
    plate(out, path[0].cell, path[0].h, 0xffb050, 0.34);
    if (path.length > 1) build(p, { ...track, path, to, riders: [] }, out, { rail: 0xffb050, side: 0x9a6a3a, deck: 0xffb050 }, 1);
  }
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

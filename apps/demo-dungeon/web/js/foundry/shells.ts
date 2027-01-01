/**
 * The cubes of « La Fonderie » seen through everything: a clear one about the building, or the machine, that is chosen, and
 * one on each way in or out (in the colour of its line), each place this track may end (green), with an arrow on its lid. No page.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { portsOf } from "./chain.ts";
import type { Aim } from "./ghosts.ts";
import { centre, UP } from "./shape.ts";
import type { P3, Solid } from "./solid.ts";
import { groundOf, isStation, joinsOf, stepOf } from "./track.ts";
import type { Dir, Plant } from "./types.ts";

const CHOSEN = 0x43e0ff, GOAL = 0x4dff88;
const ALONG: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Half the width of a cube on a door, how high it is, half the width of an edge. */
const HALF = 0.34, TALL = 0.42, EDGE = 0.022;
/** `soft`: the building's faces; `strong`: those of the small cubes; `lines`: all edges and arrows. */
export interface Shells { soft: Solid; strong: Solid; lines: Solid }

function cube(to: Solid, lines: Solid, hex: number, [x, y, z]: P3, half: number, tall: number): void {
  to.box(hex, x - half, y - half, z, x + half, y + half, z + tall);
  const e = EDGE;
  for (const u of [-half, half]) for (const v of [-half, half]) lines.box(hex, x + u - e, y + v - e, z, x + u + e, y + v + e, z + tall);
  for (const h of [z, z + tall]) {
    for (const u of [-half, half]) lines.box(hex, x + u - e, y - half, h - e, x + u + e, y + half, h + e), lines.box(hex, x - half, y + u - e, h - e, x + half, y + u + e, h + e);
  }
}
/** A large arrow lying flat at (x, y, z), edged in dark. */
function arrow(lines: Solid, [x, y, z]: P3, [dx, dy]: readonly [number, number]): void {
  const at = (u: number, v: number, up: number): P3 => [x + (dx * u - dy * v) * 0.8, y + (dy * u + dx * v) * 0.8, z + up];
  for (const [hex, g, up] of [[0x17141a, 0.06, 0], [0xffffff, 0, 0.01]] as const) {
    lines.quad(hex, at(-0.4 - g, -0.12 - g, up), at(0.06, -0.12 - g, up), at(0.06, 0.12 + g, up), at(-0.4 - g, 0.12 + g, up));
    lines.quad(hex, at(0.02 - g, -0.32 - g * 1.6, up), at(0.44 + g * 1.6, 0, up), at(0.44 + g * 1.6, 0, up), at(0.02 - g, 0.32 + g * 1.6, up));
  }
}
function about(p: Plant, m: Plant["machines"][number], { soft, lines }: Shells): void {
  const { grid } = p, own = new Set(m.cells), low = Math.min(...m.cells.map((c) => grid.level[c])) * LEVEL_Z + 0.03, top = Math.max(m.top, low + 0.9) + 0.08, e = 0.028;
  const has = (i: number, j: number) => i >= 0 && j >= 0 && i < grid.w && own.has(j * grid.w + i);
  for (const cell of m.cells) {
    const [x, y] = centre(p, cell, 0);
    soft.quad(CHOSEN, [x - 0.5, y - 0.5, top], [x + 0.5, y - 0.5, top], [x + 0.5, y + 0.5, top], [x - 0.5, y + 0.5, top]);
    ALONG.forEach(([dx, dy], d) => {
      if (own.has(stepOf(grid, cell, d as Dir))) return;
      const ax = x + dx * 0.5 - dy * 0.5, ay = y + dy * 0.5 + dx * 0.5, bx = x + dx * 0.5 + dy * 0.5, by = y + dy * 0.5 - dx * 0.5;
      soft.quad(CHOSEN, [ax, ay, low], [bx, by, low], [bx, by, top], [ax, ay, top], d % 2 ? 0.8 : 0.65);
      for (const z of [low, top]) lines.box(CHOSEN, Math.min(ax, bx) - e, Math.min(ay, by) - e, z - e, Math.max(ax, bx) + e, Math.max(ay, by) + e, z + e);
    });
    // (an upright edge where the outline turns)
    const i = cell % grid.w, j = Math.floor(cell / grid.w);
    for (const u of [0, 1]) for (const v of [0, 1]) {
      const around = [[0, 0], [-1, 0], [0, -1], [-1, -1]].filter(([a, b]) => has(i + u + a, j + v + b)).length;
      if (around % 2) lines.box(CHOSEN, x - 0.5 + u - e, y - 0.5 + v - e, low, x - 0.5 + u + e, y - 0.5 + v + e, top);
    }
  }
}
export function shells(p: Plant, { drive, machine, links: all = [], focus }: Aim, to: Shells): void {
  if (!drive) return;
  const { track } = drive, joins = track && !track.to ? joinsOf(p, track) : [];
  if (machine !== undefined && p.machines[machine]) about(p, p.machines[machine], to);
  // (each cube in the colour of its line; of the line pointed at only, if one is)
  const links = focus === undefined ? all : all.filter((l) => l.n === focus);
  const asked = new Map(links.flatMap((l) => portsOf(l).map((k) => [k, l.hex] as const)));
  p.ports.forEach((q, k) => {
    if (!asked.has(k)) return;
    const goal = joins.some((j) => "port" in j && j.port === k);
    const own = !!track && (("port" in track.from && track.from.port === k) || (!!track.to && "port" in track.to && track.to.port === k));
    const used = p.tracks.some((t) => ("port" in t.from && t.from.port === k) || (t.to && "port" in t.to && t.to.port === k));
    // (on a track only its own two ends count; off it, what the order has not linked yet, and its ways in the building chosen)
    if (track ? !goal && !own : used && q.m !== machine) return;
    const [x, y, z0] = centre(p, q.cell, groundOf(p, q.cell)), z = z0 - UP + 0.03, [dx, dy] = ALONG[q.toward];
    cube(to.strong, to.lines, goal ? GOAL : asked.get(k)!, [x, y, z], HALF, TALL);
    arrow(to.lines, [x, y, z + TALL + 0.05], q.out ? [-dx, -dy] : [dx, dy]);
  });
  for (const j of joins) {
    const q = "track" in j ? p.tracks.find((o) => o.id === j.track)?.path[j.piece] : undefined;
    if (q) cube(to.strong, to.lines, GOAL, centre(p, q.cell, q.h), HALF, TALL);
  }
  if (track && isStation(drive.piece!.make)) cube(to.soft, to.lines, CHOSEN, centre(p, drive.cell, drive.h), 0.47, 0.95);
}

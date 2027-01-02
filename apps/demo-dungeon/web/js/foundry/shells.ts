/**
 * The cubes of « La Fonderie » seen through everything: a clear one about the building, or the machine, that is chosen, and
 * those on the ways in and out (doors.ts). No page.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { cube, cubes, type Door } from "./doors.ts";
import type { Aim } from "./ghosts.ts";
import { centre } from "./shape.ts";
import type { Solid } from "./solid.ts";
import { isStation, stepOf } from "./track.ts";
import type { Dir, Plant } from "./types.ts";

const CHOSEN = 0x43e0ff;
const ALONG: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** `soft`: the building's faces; `strong`: those of the small cubes; `lines`: all edges. */
export interface Shells { soft: Solid; strong: Solid; lines: Solid }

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
export function shells(p: Plant, { drive, machine }: Aim, doors: readonly Door[], to: Shells): void {
  if (!drive) return;
  if (machine !== undefined && p.machines[machine]) about(p, p.machines[machine], to);
  cubes(p, doors, to.soft, to.strong, to.lines);
  if (drive.track && isStation(drive.piece!.make)) cube(to.soft, to.lines, CHOSEN, centre(p, drive.cell, drive.h), 0.47, 0.95);
}

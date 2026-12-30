/**
 * Where a path meets the court of a growing building, for each kind of path, cut like the ground (track.ts). The
 * columns are the sides NE NW SW SE. Pure.
 *
 *   path_<kind>_spill    laid on the first tile of the court: a few stones, boards or crumbs of the path; the column is
 *                        the side of that tile where the path is
 *   path_<kind>_edge     closes the strip of grass between a path that runs straight on and the building at its side
 *   path_<kind>_corner   a bend that keeps its full width at both its sides (the column, and the next one): the usual
 *                        one cuts across and would end as a point against a court
 */
import type { Raster } from "../../../raster/raster.ts";
import { cell, rgb, type Rgb } from "../land/ground.ts";
import { type Line, MIDDLE } from "./lines.ts";
import { along, type Image, LOOKS, noise, RIM, ROAD_HALF, ROADS, type Road } from "./track.ts";

/** How the edge of each kind crumbles: pieces a tile along the side, how deep one is, the share left row by row. */
const CRUMBS: Record<Exclude<Road, "planks">, { n: number; deep: number; left: number[] }> = {
  earth: { n: 14, deep: 1 / 14, left: [0.8, 0.5, 0.2] },
  gravel: { n: 12, deep: 1 / 12, left: [0.85, 0.5, 0.25, 0.08] },
  stone: { n: 6, deep: 1 / 8, left: [0.65, 0.2] },
  flagstone: { n: 4, deep: 1 / 6, left: [0.6] },
  asphalt: { n: 16, deep: 1 / 20, left: [0.7, 0.3] },
};
/** The loose boards: how deep each starts and ends, and where across. */
const BOARDS: [number, number, number, number][] = [[0, 0.1, 0.09, 0.58], [0, 0.1, 0.64, 0.9], [0.13, 0.22, 0.3, 0.78]];

/** How far (u, v) is from the side `dir`, and where along it. */
const from = (dir: number, u: number, v: number): [number, number] => [[1 - u, 1 - v, u, v][dir], dir % 2 ? u : v];

export function spillCell(kind: Road, dir: number): Raster {
  const look = LOOKS[kind];
  return cell((_x, _y, u, v) => {
    const [deep, across] = from(dir, u, v);
    if (Math.abs(across - 0.5) > ROAD_HALF - 0.02) return undefined;
    if (kind === "planks") {
      const i = BOARDS.findIndex(([a, b, c, d]) => deep >= a && deep < b && across > c && across < d);
      if (i < 0) return undefined;
      const [a, b, c, d] = BOARDS[i];
      return Math.min(deep - a, b - deep, across - c, d - across) < 0.016 ? rgb(0x7d5130) : i & 1 ? rgb(0xc99255) : rgb(0xb98146);
    }
    const { n, deep: size, left } = CRUMBS[kind], row = Math.floor(deep / size), x = across * n + (row & 1) * 0.5, col = Math.floor(x);
    if (row >= left.length || noise(col + 3 * dir, row + 7) > left[row]) return undefined;
    // a gap between two pieces, but for those held in the edge of the path
    const gap = kind === "earth" || kind === "asphalt" ? 0 : 0.1, fx = x - col, fy = deep / size - row;
    if (fx < gap || fx > 1 - gap || fy > 1 - gap || (row > 0 && fy < gap)) return undefined;
    const tones: Partial<Record<Road, Rgb[]>> = {
      earth: [rgb(0xc29a6a), rgb(0xb68e5f)], gravel: [rgb(0xc9bfa8), rgb(0xb3a992), rgb(0xd9d0bb)], stone: [rgb(0xb0b3bb), rgb(0x9da1ab), rgb(0xc1c3c9)],
      flagstone: [rgb(0xe6d9ba), rgb(0xd9caa6), rgb(0xede2c8)], asphalt: [rgb(0x53575f), rgb(0x5d616b)],
    };
    const own = tones[kind] ?? [look.rim];
    return own[Math.floor(noise(col, row + 11) * own.length) % own.length];
  });
}

/** The line of a straight path along the side `dir`. */
const beside = (dir: number): Line[] => [dir % 2 ? [MIDDLE[2], MIDDLE[0]] : [MIDDLE[3], MIDDLE[1]]];

export const edgeCell = (kind: Road, dir: number): Raster =>
  cell((_x, _y, u, v) => from(dir, u, v)[0] > 0.5 - ROAD_HALF + RIM ? undefined : LOOKS[kind].paint(u, v, { ...along(u, v, beside(dir)), d: 0.4 }));

export function cornerCell(kind: Road, dir: number): Raster {
  const look = LOOKS[kind], next = (dir + 1) % 4, lines: Line[] = [dir, next].map((s) => [MIDDLE[s], [0.5, 0.5]]);
  return cell((_x, _y, u, v) => {
    // the square of the path, open on its two sides
    const sides = [0, 1, 2, 3].map((s) => s === dir || s === next ? 1 : from(s, u, v)[0] - (0.5 - ROAD_HALF));
    // the inner corner, between the two sides it opens on
    const [a] = from(dir, u, v), [b] = from(next, u, v), notch = Math.max(a, b) - (0.5 - ROAD_HALF);
    const inside = Math.min(...sides, notch);
    if (inside < 0) return undefined;
    return inside < RIM ? look.rim : look.paint(u, v, along(u, v, lines));
  });
}

export const pathEndImages = (): Image[] =>
  ROADS.flatMap((kind) =>
    ([["spill", spillCell], ["edge", edgeCell], ["corner", cornerCell]] as const).map(([name, draw]) => ({ label: `path_${kind}_${name}`, cells: [0, 1, 2, 3].map((dir) => draw(kind, dir)) }))
  );

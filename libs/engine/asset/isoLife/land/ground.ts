/**
 * The ground of one tile in the flat cartoon style: 5 lands with 3 variants,
 * their soft joins, the shore and 4 frames of water. A cell is 144 x 80 with
 * the tile's front vertex at (72, 72). Pure.
 *
 * Joins: the piece `ground_<land>_edge_<DIR>` goes over the NEIGHBOUR of a tile
 * of <land>, DIR naming the side (NE NW SW SE) or the corner (N W S E) of that
 * neighbour where the land lies. Lay them in the order of `LANDS` (the last
 * covers the others); the shore goes on the water, DIR naming where the land is.
 */
import { Raster } from "../../../raster/raster.ts";
import { subRng } from "../../voxelEnv/params.ts";

export const GROUND_CELL = { w: 144, h: 80 };
export const GROUND_GROUP = "life_ground";
/** The biome of this name is drawn as no land: one grey, nothing on it (the demonstrator of the quarters). */
export const VOID_BIOME = "Vide";
export const LANDS = ["stone", "dirt", "sand", "grass", "snow"] as const;
export type Land = typeof LANDS[number];
export const GROUND_DIRS = ["NE", "NW", "SW", "SE", "N", "W", "S", "E"] as const;

export type Rgb = [number, number, number];
export const rgb = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** Base, shade and light of each land. */
export const TONES: Record<Land | "water", [Rgb, Rgb, Rgb]> = {
  grass: [rgb(0x7eae4b), rgb(0x66963a), rgb(0x99c75b)],
  sand: [rgb(0xe8cd8a), rgb(0xd2b16c), rgb(0xf6e3ab)],
  dirt: [rgb(0xb1855a), rgb(0x936a44), rgb(0xcaa275)],
  snow: [rgb(0xeef3f8), rgb(0xcbd9e8), rgb(0xffffff)],
  stone: [rgb(0x9aa0aa), rgb(0x7b818d), rgb(0xb5bac2)],
  water: [rgb(0x3f93c6), rgb(0x3380b4), rgb(0x86cbe6)],
};
export const FOAM = rgb(0xeefaff);

/** Where a pixel of the cell is on the tile: u towards NE, v towards NW, 0 to 1 inside. */
export function tileAt(x: number, y: number): [number, number] {
  const a = (x - 72) / 64, b = (72 - y) / 32;
  return [(a + b) / 2, (b - a) / 2];
}

/** A cell filled by `paint` (screen point, tile point -> colour, or nothing), cut to the diamond with hard edges. */
export function cell(paint: (x: number, y: number, u: number, v: number) => Rgb | undefined): Raster {
  const out = new Raster(GROUND_CELL.w, GROUND_CELL.h), E = 0.009;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const [u, v] = tileAt(x + 0.5, y + 0.5);
      if (u < -E || v < -E || u > 1 + E || v > 1 + E) continue;
      const colour = paint(x + 0.5, y + 0.5, u, v);
      if (colour) out.data.set([...colour, 255], (y * out.width + x) * 4);
    }
  }
  return out;
}

/** An ellipse of the screen, painted in order over the base. */
type Mark = [x: number, y: number, rx: number, ry: number, colour: Rgb];

/** A screen point well inside the tile. */
function spot(rnd: () => number): [number, number] {
  const u = 0.16 + rnd() * 0.68, v = 0.16 + rnd() * 0.68;
  return [72 + 64 * (u - v), 72 - 32 * (u + v)];
}

function marks(land: Land, seed: number): Mark[] {
  const rnd = subRng(seed, land), [, dark, light] = TONES[land], out: Mark[] = [];
  const count = { grass: 6, sand: 5, dirt: 7, snow: 5, stone: 5 }[land];
  for (let i = 0; i < count; i++) {
    const [x, y] = spot(rnd), k = 0.8 + rnd() * 0.5;
    if (land === "grass") {
      // a tuft: three blades
      out.push([x - 3, y - 1, 1.3, 3.2 * k, dark], [x, y - 2.5, 1.3, 4.6 * k, i & 1 ? light : dark], [x + 3, y - 1, 1.3, 3.2 * k, dark]);
    } else if (land === "sand") out.push([x, y, 8 * k, 1.3, dark], [x + 2, y - 2, 6 * k, 1.1, light]);
    else if (land === "dirt") out.push([x, y, 4.4 * k, 2.6 * k, dark], [x - 0.5, y - 1.2, 3 * k, 1.5 * k, light]);
    else if (land === "snow") out.push([x, y, 7 * k, 2.4 * k, dark], [x, y - 1.6, 7 * k, 2.2 * k, TONES.snow[0]], [x + 5, y - 5, 1.4, 1.4, light]);
    else out.push([x, y, 9 * k, 4 * k, dark], [x - 0.8, y - 1.4, 8 * k, 3.4 * k, i & 1 ? light : TONES.stone[0]]);
  }
  return out;
}

const painted = (list: Mark[], x: number, y: number, base: Rgb): Rgb => {
  let colour = base;
  for (const [cx, cy, rx, ry, c] of list) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) colour = c;
  return colour;
};

export function landCell(land: Land, seed: number): Raster {
  const list = marks(land, seed);
  return cell((x, y) => painted(list, x, y, TONES[land][0]));
}

/** How far a join reaches, along its side (t 0 to 1): the same at both ends, so two sides meet. */
export const reach = (t: number): number => 0.17 + 0.05 * Math.sin(t * Math.PI * 4) + 0.03 * Math.sin(t * Math.PI * 6 + 1);

/** Distance to the side or corner `dir`, and how far a join reaches there. */
function toward(dir: number, u: number, v: number): [number, number] {
  const sides: [number, number][] = [[1 - u, v], [1 - v, u], [u, v], [v, u]];
  if (dir < 4) return [sides[dir][0], reach(sides[dir][1])];
  const [cu, cv] = [[1, 1], [0, 1], [0, 0], [1, 0]][dir - 4];
  return [Math.hypot(u - cu, v - cv), reach(0)];
}

export function edgeCell(land: Land, dir: number): Raster {
  const [base, dark] = TONES[land];
  return cell((_x, _y, u, v) => {
    const [d, w] = toward(dir, u, v);
    return d > w ? undefined : d > w - 0.035 ? dark : base;
  });
}

export function shoreCell(dir: number): Raster {
  return cell((_x, _y, u, v) => {
    const [d, w] = toward(dir, u, v), [sand, wet] = TONES.sand;
    if (d < w * 0.6) return sand;
    if (d < w * 0.85) return wet;
    return d < w * 0.85 + 0.07 ? FOAM : undefined;
  });
}

/** Water, frame 0 to 3: the waves slide and swell, away from the borders. */
export function waterCell(frame: number, seed: number): Raster {
  const rnd = subRng(seed, "water"), [base, dark, light] = TONES.water, list: Mark[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = spot(rnd), t = (frame / 4) * Math.PI * 2 + rnd() * 6;
    list.push([x + 4 * Math.sin(t), y + 2, 9 + 3 * Math.cos(t), 1.4, dark], [x + 4 * Math.sin(t), y, 7 + 3 * Math.cos(t), 1.3, light]);
  }
  return cell((x, y) => painted(list, x, y, base));
}

/** Every image of the sheet: its label and its cells (4 columns, 8 for the joins). */
export function groundImages(): { label: string; cells: Raster[] }[] {
  const four = [0, 1, 2, 3], eight = GROUND_DIRS.map((_, i) => i);
  return [
    ...LANDS.flatMap((land) => [0, 1, 2].map((n) => ({ label: `ground_${land}_${n}`, cells: four.map((col) => landCell(land, n * 4 + col)) }))),
    ...four.map((frame) => ({ label: `ground_water_${frame}`, cells: four.map((col) => waterCell(frame, col)) })),
    ...LANDS.map((land) => ({ label: `ground_${land}_edge`, cells: eight.map((d) => edgeCell(land, d)) })),
    { label: "ground_shore_edge", cells: eight.map(shoreCell) },
  ];
}

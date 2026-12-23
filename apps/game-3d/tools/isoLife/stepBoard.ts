/**
 * A board of the paths on slopes, laid by the real `pathThings` over terraces: straight up both ways, a zigzag,
 * a crossroad, the far side, two levels at once; one panel for each kind of path.
 * `deno run -A --no-lock apps/game-3d/tools/isoLife/stepBoard.ts <out.png>`
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { ROADS } from "@iso-engine/asset/isoLife/track.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { pathThings } from "../../../game-iso2/web/js/play/network/paths.ts";

const root = new URL("../../../../", import.meta.url), PW = 760, PH = 370, W = 2 * PW, H = 3 * PH;
const pieces = new Map<string, { png: string; w: number; h: number; ax: number; ay: number; anim: boolean; row: number }>();
for await (const f of Deno.readDir(new URL("iso-config/asset-manager/", root))) {
  if (!/^(life_|VoxTree)/.test(f.name)) continue;
  const g = JSON.parse(await Deno.readTextFile(new URL(`iso-config/asset-manager/${f.name}`, root)));
  for (const i of g.images) pieces.set(i.label, { png: g.src, w: g.imgWidth ?? 192, h: g.imgHeight ?? 224, ax: g.anchor?.[0] ?? 96, ay: g.anchor?.[1] ?? 216, anim: g.imgType === "anim", row: i.row });
}
const sheets = new Map<string, Raster>();
const out = new Raster(W, H);

/** The panel being drawn: its corner on the board. */
let panel: [number, number] = [0, 0];
const put = (X: number, Y: number, colour: number[], alpha: number) => {
  if (X < 0 || Y < 0 || X >= PW || Y >= PH) return;
  const d = ((Y + panel[1]) * W + X + panel[0]) * 4;
  for (let n = 0; n < 3; n++) out.data[d + n] = out.data[d + n] * (1 - alpha) + colour[n] * alpha;
  out.data[d + 3] = 255;
};

/** Draws `label` with its front vertex at (px, py): column `col` (an animated one: the direction row `col`). */
async function draw(label: string, px: number, py: number, col = 0) {
  const p = pieces.get(label);
  if (!p) return; // not yet in the sheets: the board before a change
  if (!sheets.has(p.png)) sheets.set(p.png, await decodePng(await Deno.readFile(new URL(`img/asset-opti/${p.png}`, root))));
  const cell = sheets.get(p.png)!.crop((p.anim ? 0 : col) * p.w, (p.anim ? p.row + col : p.row) * p.h, p.w, p.h);
  const left = Math.round(px - p.ax / 2), top = Math.round(py - p.ay / 2);
  for (let y = 0; y < p.h / 2; y++) {
    for (let x = 0; x < p.w / 2; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const k = ((y * 2 + v) * p.w + x * 2 + u) * 4, al = cell.data[k + 3];
        r += cell.data[k] * al, g += cell.data[k + 1] * al, b += cell.data[k + 2] * al, a += al;
      }
      if (a) put(left + x, top + y, [r / a, g / a, b / a], a / 1020);
    }
  }
}

/** A figure: its path tiles, the level of any tile, where its tile (0, 0) stands in the panel. */
interface Figure {
  tiles: [number, number][];
  level: (i: number, j: number) => number;
  at: [number, number];
}
const line = (n: number, at: (k: number) => [number, number]) => Array.from({ length: n }, (_, k) => at(k));
const FIGURES: Figure[] = [
  // up away from the viewer, along both axes: the risers show
  { tiles: line(7, (k) => [k, 0]), level: (i) => i >= 5 ? 2 : i >= 2 ? 1 : 0, at: [70, 150] },
  { tiles: line(7, (k) => [0, k]), level: (_i, j) => j >= 5 ? 2 : j >= 2 ? 1 : 0, at: [250, 250] },
  // a zigzag climbing
  { tiles: line(8, (k) => [Math.ceil(k / 2), Math.floor(k / 2)]), level: (i, j) => Math.floor((i + j + 1) / 3), at: [345, 205] },
  // a crossroad with a higher and lower arm
  { tiles: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 0], [2, 1], [2, 3], [2, 4]], level: (i, j) => i >= 3 || j >= 3 ? 2 : i < 2 || j < 2 ? 0 : 1, at: [570, 240] },
  // the far side: the land goes down away from the viewer
  { tiles: line(5, (k) => [k, 0]), level: (i) => i < 2 ? 2 : i < 4 ? 1 : 0, at: [420, 330] },
  // two levels at once
  { tiles: line(5, (k) => [k, 0]), level: (i) => i >= 2 ? 2 : 0, at: [600, 360] },
];

async function figure(kind: string, f: Figure) {
  const level = (i: number, j: number) => f.level(i, j);
  const paths = Object.fromEntries(f.tiles.map(([i, j]) => [`${i},${j}`, kind]));
  const things = pathThings({ paths, bridges: {}, placed: [] } as unknown as GameState, { level });
  const around = new Set(f.tiles.flatMap(([i, j]) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `${i + a},${j + b}`))));
  const tiles = [...around].map((k) => k.split(",").map(Number)).sort((a, b) => b[0] + b[1] - a[0] - a[1]);
  for (const [i, j] of tiles) {
    const z = level(i, j), px = f.at[0] + 32 * (i - j), py = f.at[1] - 16 * (i + j) - 13 * z;
    await draw(`ground_grass_${(i * 7 + j * 3 + 99) % 3}`, px, py, (i + j * 2 + 40) % 4);
    // the sides of the ground, as the page draws them: a level under the other
    for (const [s, a, b] of [[2, -1, 0], [3, 0, -1]]) for (let n = z - level(i + a, j + b) - 1; n >= 0; n--) await draw("ground_cut_grass", px, py + 13 * n, s);
    for (const t of things.filter((t) => t.x === i && t.y === j)) await draw(t.label!, px, py, ["NE", "NW", "SW", "SE"].indexOf(t.dir!));
  }
}

for (const [n, kind] of ROADS.entries()) {
  panel = [(n % 2) * PW, Math.floor(n / 2) * PH];
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) put(x, y, [134, 180, 84], 1);
  for (const f of FIGURES) await figure(kind, f);
}
await Deno.writeFile(Deno.args[0], await encodePng(out));
console.log(Deno.args[0]);

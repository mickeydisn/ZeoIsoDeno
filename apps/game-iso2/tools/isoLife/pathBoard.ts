/**
 * A board of the paths at game size and at half: each kind straight, in a zigzag,
 * crossing, in a T, up a step and to a platform with a man on it, then the level
 * crossings and the bridges, laid with the sheets.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/pathBoard.ts <out.png> <half.png>`
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { ROADS } from "@iso-engine/asset/isoLife/track.ts";

const root = new URL("../../../../", import.meta.url), PW = 690, PH = 360, W = 2 * PW, H = 4 * PH;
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
  if (!p) throw new Error(`no label ${label}`);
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

const NI = 14, NJ = 8;
type Thing = [label: string, i: number, j: number, col?: number];

async function view(cells: Map<string, string>, high: Set<string>, water: Set<string>, standing: Thing[]) {
  const has = (i: number, j: number) => cells.has(`${i},${j}`);
  const tiles: [number, number][] = [];
  for (let i = -3; i < NI + 3; i++) for (let j = -3; j < NJ + 3; j++) tiles.push([i, j]);
  tiles.sort((a, b) => b[0] + b[1] - a[0] - a[1]);
  for (const [i, j] of tiles) {
    const k = `${i},${j}`, up = high.has(k) ? 13 : 0, px = PW / 2 + 32 * (i - j) - 16 * (NI - NJ), py = PH - 14 - 16 * (i + j);
    await draw(water.has(k) ? "ground_water_0" : `ground_grass_${(i * 7 + j * 3 + 99) % 3}`, px, py - up, (i + j * 2 + 40) % 4);
    if (up) for (const s of [2, 3]) await draw("ground_cut_grass", px, py - up, s);
    const label = cells.get(k);
    if (label) {
      const [name, col] = label.split("@");
      if (!name.startsWith("bridge_")) await draw(name, px, py - up, Number(col ?? 0));
      else await draw(name, px, py, Number(col ?? 0));
      if (up && has(i - 1, j) && !high.has(`${i - 1},${j}`)) await draw(name.replace(/_\d+$/, "_step"), px, py - up, 2);
    }
    for (const [what, , , col] of standing.filter(([, a, b]) => a === i && b === j)) await draw(what, px, py - up, col ?? 0);
  }
}

/** `path_<kind>_<mask>` on each of these tiles, joined to each other. */
function lay(cells: Map<string, string>, kind: string, tiles: [number, number][]) {
  const set = new Set(tiles.map(([i, j]) => `${i},${j}`));
  for (const [i, j] of tiles) {
    const mask = [[1, 0], [0, 1], [-1, 0], [0, -1]].reduce((m, [a, b], side) => set.has(`${i + a},${j + b}`) ? m | (1 << side) : m, 0);
    cells.set(`${i},${j}`, `path_${kind}_${mask}`);
  }
}
const run = (i0: number, j0: number, i1: number, j1: number): [number, number][] =>
  Array.from({ length: Math.abs(i1 - i0 + j1 - j0) + 1 }, (_, n) => [i0 + n * Math.sign(i1 - i0), j0 + n * Math.sign(j1 - j0)]);

for (const [n, kind] of ROADS.entries()) {
  panel = [(n % 2) * PW, Math.floor(n / 2) * PH];
  const cells = new Map<string, string>();
  lay(cells, kind, run(0, 0, 13, 0));
  lay(cells, kind, Array.from({ length: 11 }, (_, k): [number, number] => [Math.ceil(k / 2), 2 + Math.floor(k / 2)]));
  lay(cells, kind, [...run(6, 4, 10, 4), ...run(8, 2, 8, 6)]);
  lay(cells, kind, [...run(12, 2, 12, 5), [13, 4]]);
  lay(cells, kind, run(7, 7, 13, 7));
  lay(cells, kind, run(3, 2, 5, 2));
  await view(cells, new Set(["11,7", "12,7", "13,7"]), new Set(), [["station", 5, 2, 0], ["man_none_m_stand", 4, 0, 3], ["man_miner_m_walk", 2, 4, 1], ["man_none_m_stand", 8, 4, 3], ["man_farmer_f_walk", 9, 7, 1]]);
}

// level crossings (the rail runs towards NW), and bridges over a river
panel = [0, 3 * PH];
let cells = new Map<string, string>();
for (const [j, kind] of ROADS.entries()) lay(cells, kind, run(0, j + Math.floor(j / 3), 13, j + Math.floor(j / 3)));
for (let j = 0; j < NJ; j++) cells.set(`7,${j}`, j % 4 === 3 ? "path_rail_10" : "rail_crossing@1");
await view(cells, new Set(), new Set(), [["man_none_m_stand", 7, 1, 3], ["man_miner_m_walk", 5, 4, 1]]);
panel = [PW, 3 * PH];
cells = new Map();
const river = new Set(run(6, -3, 6, 10).concat(run(7, -3, 7, 10)).map(([i, j]) => `${i},${j}`));
for (const [kind, j] of [["earth", 0], ["planks", 2], ["stone", 4], ["asphalt", 6]] as const) {
  lay(cells, kind, run(0, j, 13, j));
  for (const i of [6, 7]) cells.set(`${i},${j}`, `bridge_${j < 3 ? "wood" : "stone"}_mid`);
}
await view(cells, new Set(), river, [["man_none_m_stand", 6, 2, 3], ["man_farmer_f_walk", 7, 4, 1]]);

await Deno.writeFile(Deno.args[0], await encodePng(out));
const half = new Raster(W / 2, H / 2);
for (let y = 0; y < H / 2; y++) {
  for (let x = 0; x < W / 2; x++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) sum += out.data[((y * 2 + v) * W + x * 2 + u) * 4 + c];
      half.data[(y * (W / 2) + x) * 4 + c] = sum / 4;
    }
  }
}
await Deno.writeFile(Deno.args[1], await encodePng(half));

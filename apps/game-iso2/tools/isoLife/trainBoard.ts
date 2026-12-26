/**
 * The trains beside a person, at the game's size, two trains side by side on their tracks and one coming
 * towards the viewer, then what runs on roads and water; drawn from the sheets of the folder given.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/trainBoard.ts <out.png> [folder with img/ and iso-config/]`
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";

const root = Deno.args[1] ? new URL(`file:///${Deno.args[1].replaceAll("\\", "/")}/`) : new URL("../../../../", import.meta.url);
const PW = 1100, PH = 1000, W = PW, H = PH;
const pieces = new Map<string, { png: string; w: number; h: number; ax: number; ay: number; anim: boolean; row: number }>();
for await (const f of Deno.readDir(new URL("iso-config/asset-manager/", root))) {
  if (!f.name.startsWith("life_")) continue;
  const g = JSON.parse(await Deno.readTextFile(new URL(`iso-config/asset-manager/${f.name}`, root)));
  for (const i of g.images) pieces.set(i.label, { png: g.src, w: g.imgWidth ?? 192, h: g.imgHeight ?? 224, ax: g.anchor?.[0] ?? 96, ay: g.anchor?.[1] ?? 216, anim: g.imgType === "anim", row: i.row });
}
const sheets = new Map<string, Raster>();
const out = new Raster(W, H);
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

/** The screen of the point (x, y) of the ground, in tiles. */
const at = (x: number, y: number): [number, number] => [Math.round(300 + 32 * (x - y)), Math.round(560 - 16 * (x + y))];
/** A vehicle, a person: at the point of the ground under its middle; `col` of the eight ways. */
async function stand(label: string, x: number, y: number, col = 1, load?: string) {
  const [px, py] = at(x, y);
  await draw(label, px, py + 16, col);
  if (load) await draw(load, px, py + 16, col);
}

type Car = [string, string?];
/** A train along NE (col 1) or SE (col 7), its head at (x, y). */
async function train(cars: Car[], x: number, y: number, south = false) {
  const spots = cars.map((c, i) => ({ c, x: south ? x : x - 1 - 2 * i, y: south ? y + 1 + 2 * i : y }));
  for (const s of spots.sort((a, b) => b.x + b.y - a.x - a.y)) await stand(s.c[0], s.x, s.y, south ? 7 : 1, s.c[1]);
}

for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) put(x, y, [134, 180, 84], 1);
// the rails: two tracks along NE, one along SE
const tiles: [number, number, string][] = [];
for (let x = -2; x < 17; x++) for (const y of [0, 2]) tiles.push([x, y, "path_rail_5"]);
for (let y = -12; y < -2; y++) tiles.push([9, y, "path_rail_10"]);
for (const [x, y, label] of tiles.sort((a, b) => b[0] + b[1] - a[0] - a[1])) await draw(label, ...at(x, y));
await train([["veh_locomotive"], ["veh_tender"], ["veh_wagon", "load_wagon_stone_3"], ["veh_wagon_coach"], ["veh_wagon_van"]], 14, 2.5);
await train([["veh_electric"], ["veh_wagon_tank"], ["veh_wagon_log", "load_wagon_log_wood_2"], ["veh_wagon", "load_wagon_crate_2"], ["veh_electric_rear"]], 12, 0.5);
await stand("man_astronaut_stand", 13.3, -0.6, 0);
await train([["veh_locomotive"], ["veh_tender"], ["veh_wagon"]], 9.5, -12, true);
await stand("man_astronaut_stand", 8.2, -10, 0);
// what else moves, to keep in proportion
const others = ["veh_charrette", "veh_vapeur", "veh_cargo", "veh_avion", "veh_barque_peche", "veh_voilier"];
for (const [i, label] of others.entries()) {
  const px = 120 + (i % 3) * 360, py = 760 + Math.floor(i / 3) * 200;
  await draw(label, px + 80, py, 1);
  await draw("man_astronaut_stand", px - 20, py + 16, 0);
}
await Deno.writeFile(Deno.args[0], await encodePng(out));
console.log(Deno.args[0]);

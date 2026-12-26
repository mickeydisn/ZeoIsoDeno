/**
 * A board of the relief at game size, seen the 4 ways: a hill, a river with its
 * bridges, a stone path that steps up the hill and a railway with a long train
 * on two ramps, laid out with the sheets as the game would.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/reliefBoard.ts <out.png> [zoom.png | bare]`
 * (`bare`: without the train, to see the ramps).
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { TONES } from "@iso-engine/asset/isoLife/ground.ts";
import { TRAINS } from "./vehicles.ts";

const root = new URL("../../../../", import.meta.url), PW = 600, PH = 450, W = 2 * PW, H = 2 * PH;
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

// ---------- the land, before it is turned: 11 towards NE (i) by 8 towards NW (j) ----------

const NI = 11, NJ = 8, RAIL = 5, PATH = 1, CROSS = 9, RIVER = 2;
/** Levels, row by row (j = 0 first). */
const LAND = [
  [0, 0, -1, 0, 0, 0, 0, 1, 1, 1, 1],
  [0, 0, -1, 0, 0, 1, 1, 1, 1, 2, 2],
  [0, 0, -1, 0, 0, 0, 0, 0, 1, 1, 1],
  [0, 0, -1, 0, 0, 0, 0, 0, 1, 1, 1],
  [0, 0, -1, 0, 0, 0, 0, 0, 1, 1, 1],
  [0, 0, -1, 0, 0, 0, 1, 1, 2, 2, 2],
  [0, 0, -1, 0, 0, 1, 1, 2, 2, 2, 2],
  [0, 0, -1, 0, 0, 1, 1, 2, 2, 2, 2],
];
const RAMPS: Record<number, "low" | "high"> = { 4: "low", 5: "high", 6: "low", 7: "high" };
/** The height of the rail, in levels, at `s` tiles along the line. */
const railAt = (s: number): number => Math.max(0, Math.min(2, (s - 4) / 2));
const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const onRail = (i: number, j: number) => j === RAIL && i >= 0 && i < NI;
const pathKind = (i: number, j: number): string | undefined =>
  j === PATH ? "stone" : i === CROSS && j >= PATH && j < NJ && j !== RAIL ? "flagstone" : undefined;
const inLand = (i: number, j: number) => i >= 0 && j >= 0 && i < NI && j < NJ;
const level = (i: number, j: number) => LAND[j][i];

async function view(k: number, trains: boolean) {
  const [wide, deep] = k % 2 ? [NJ, NI] : [NI, NJ];
  const turn = (x: number, y: number): [number, number] => {
    let p: [number, number] = [x, y], h = NJ, w = NI;
    for (let n = 0; n < k; n++) p = [h - p[1], p[0]], [w, h] = [h, w];
    return p;
  };
  const spin = (side: number) => (side + k) % 4;
  const at = (x: number, y: number, z: number): [number, number] => {
    const [a, b] = turn(x, y);
    return [PW / 2 + 32 * (a - b) - 16 * (wide - deep), PH - 34 - 16 * (a + b) - 13 * z];
  };
  const corner = (i: number, j: number, z: number): [number, number] => {
    // the front vertex of the tile once turned
    const pts = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([x, y]) => at(x, y, z));
    return pts.reduce((a, b) => (b[1] > a[1] ? b : a));
  };
  const tiles: [number, number][] = [];
  for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) tiles.push([i, j]);
  const depth = (x: number, y: number) => turn(x, y)[0] + turn(x, y)[1];
  tiles.sort((a, b) => depth(b[0] + 0.5, b[1] + 0.5) - depth(a[0] + 0.5, a[1] + 0.5));

  for (const [i, j] of tiles) {
    const z = level(i, j), water = z < 0, [px, py] = corner(i, j, z);
    // the plain sides, as the game draws them: those turned to the viewer
    for (let s = 0; s < 4; s++) {
      const [x, y] = [i + STEPS[s][0], j + STEPS[s][1]], seen = spin(s);
      if (!inLand(x, y) || seen < 2 || level(x, y) >= z) continue;
      const way = seen === 2 ? -1 : 1, h = 13 * (z - level(x, y)), tone = TONES.grass[0].map((c) => c * (way > 0 ? 0.96 : 0.9));
      for (let d = 0; d < 32; d++) for (let e = 0; e < h; e++) put(Math.round(px + way * d - (way < 0 ? 1 : 0)), Math.round(py - d / 2 + e), tone, 1);
    }
    await draw(water ? "ground_water_0" : `ground_grass_${(i * 7 + j * 3) % 3}`, px, py, (i + j * 2) % 4);
    if (water) for (const s of [0, 2]) await draw("ground_shore_edge", px, py, spin(s));
    if (water) continue;
    // the sides of the cutting and of the bank, then the steps of the paths
    for (let s = 0; s < 4; s++) {
      const [x, y] = [i + STEPS[s][0], j + STEPS[s][1]];
      if (!inLand(x, y) || level(x, y) >= z || level(x, y) < 0) continue;
      const side = onRail(i, j) ? "ground_fill" : onRail(x, y) ? "ground_cut_grass" : undefined;
      if (side) for (let n = 0; n < z - level(x, y); n++) await draw(side, px, py + 13 * n, spin(s));
    }
    const kind = pathKind(i, j);
    if (kind && !onRail(i, j)) {
      let mask = 0;
      for (let s = 0; s < 4; s++) {
        const [x, y] = [i + STEPS[s][0], j + STEPS[s][1]];
        if (inLand(x, y) && (pathKind(x, y) || (onRail(x, y) && i === CROSS))) mask |= 1 << spin(s);
      }
      await draw(`path_${kind}_${mask}`, px, py);
      for (let s = 0; s < 4; s++) {
        const [x, y] = [i + STEPS[s][0], j + STEPS[s][1]];
        if (inLand(x, y) && (pathKind(x, y) || onRail(x, y)) && level(x, y) === z - 1) await draw(`path_${kind}_step`, px, py, spin(s));
      }
    }
    if (onRail(i, j)) {
      // towards the viewer or away: a straight piece is the same both ways
      if (RAMPS[i]) await draw(`path_erail_ramp_${RAMPS[i]}`, px, py, spin(0));
      else if (i === CROSS) await draw("rail_crossing", px, py, spin(0));
      else await draw(`path_erail_${spin(0) % 2 ? 10 : 5}`, px, py);
    }
  }

  // what stands or rides, far first
  type Up = { label: string; x: number; y: number; z: number; col?: number; over?: string };
  const stand = (label: string, i: number, j: number, col = 0, z = level(i, j)): Up => ({ label, x: i + 0.5, y: j + 0.5, z, col });
  const up: Up[] = [
    stand("bridge_stone_mid", RIVER, PATH, spin(0), 0),
    stand("bridge_wood_rail", RIVER, RAIL, spin(0), 0),
    stand("pole_electric", 1, RAIL, spin(0)),
    stand("pole_electric_ramp_low", 4, RAIL, spin(0)),
    stand("pole_electric_ramp_high", 7, RAIL, spin(0)),
    stand("pole_electric", 10, RAIL, spin(0)),
    stand("vox_tree_oak", 0, 7),
    stand("vox_tree_pineTallB", 7, 7),
    stand("vox_tree_pineRoundB", 10, 6),
    stand("vox_tree_oak", 0, 0),
    stand("vox_tree_pineTallB", 5, 3),
    stand("man_miner_m_walk", 6, PATH, [1, 7, 5, 3][spin(0)]),
    stand("man_farmer_f_walk", CROSS, 3, [1, 7, 5, 3][spin(1)]),
  ];
  // the train climbs towards NE: its cars one behind the other, each at the height of the rail under it
  let front = 9.3;
  const cars = [["electric", ""], ["wagon", "load_wagon_stone_3"], ["wagon_log", "load_wagon_log_wood_2"], ["wagon_coach", ""], ["wagon_van", ""]];
  for (const [name, load] of trains ? cars : []) {
    const xs = TRAINS[name as keyof typeof TRAINS]().flatMap((f) => f.pts.map((p) => p[0])), length = (Math.max(...xs) - Math.min(...xs)) / 90.5;
    const s = front - length / 2, ramp = s >= 4 && s < 8, col = ramp ? spin(0) : [1, 7, 5, 3][spin(0)], lean = ramp ? "_up" : "";
    up.push({ label: `veh_${name}${lean}`, x: s, y: RAIL + 0.5, z: railAt(s), col, over: load && load + lean });
    front = s - length / 2 - 0.08;
  }
  for (const u of up.sort((a, b) => depth(b.x, b.y) - depth(a.x, a.y))) {
    const [px, py] = at(u.x, u.y, u.z);
    await draw(u.label, px, py + 16, u.col);
    if (u.over) await draw(u.over, px, py + 16, u.col);
  }
}

for (let i = 0; i < out.data.length; i += 4) out.data.set([40, 60, 40, 255], i);
for (let k = 0; k < 4; k++) {
  panel = [(k % 2) * PW, Math.floor(k / 2) * PH];
  await view(k, !Deno.args.includes("bare"));
}
for (let i = 0; i < W * 4; i += 4) out.data.set([20, 30, 20, 255], PH * W * 4 + i);
for (let y = 0; y < H; y++) out.data.set([20, 30, 20, 255], (y * W + PW) * 4);
await Deno.writeFile(Deno.args[0], await encodePng(out));
if (Deno.args[1] && Deno.args[1] !== "bare") {
  // the ramps of the first two views, three times bigger
  const zw = 400, zh = 260, zoom = new Raster(zw * 3, zh * 3 * 2);
  for (const [n, ox] of [0, PW].entries()) {
    for (let y = 0; y < zh * 3; y++) {
      for (let x = 0; x < zw * 3; x++) {
        const from = ((Math.floor(y / 3) + 110) * W + ox + 100 + Math.floor(x / 3)) * 4;
        zoom.data.set(out.data.subarray(from, from + 4), ((n * zh * 3 + y) * zw * 3 + x) * 4);
      }
    }
  }
  await Deno.writeFile(Deno.args[1], await encodePng(zoom));
}

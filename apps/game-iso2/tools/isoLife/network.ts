/**
 * A board of a small network laid out with the sheets as the game would:
 * ground, streets and paths, bridges, a belt loop, a railway curve with a train.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/network.ts <out.png>`
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";

const root = new URL("../../../../", import.meta.url), W = 1200, H = 660, N = 18;
interface Piece {
  png: URL;
  w: number;
  h: number;
  ax: number;
  ay: number;
  anim: boolean;
  row: number;
  wide: boolean;
}

const pieces = new Map<string, Piece>();
for await (const f of Deno.readDir(new URL("iso-config/asset-manager/", root))) {
  if (!/^(life_|VoxTree)/.test(f.name)) continue;
  const g = JSON.parse(await Deno.readTextFile(new URL(`iso-config/asset-manager/${f.name}`, root)));
  const w = g.imgWidth ?? 192, h = g.imgHeight ?? 224, [ax, ay] = g.anchor ?? [w / 2, h - 8];
  for (const i of g.images) pieces.set(i.label, { png: new URL(`img/asset-opti/${g.src}`, root), w, h, ax, ay, anim: g.imgType === "anim", row: i.row, wide: !!i["8axes"] });
}

const out = new Raster(W, H);
for (let i = 0; i < out.data.length; i += 4) out.data.set([40, 60, 40, 255], i);
const sheets = new Map<string, Raster>();

/** Draws `label` on the tile (i, j): `col` of a still sheet; of an animated one the direction row `col`, `frame`. */
async function draw(label: string, i: number, j: number, col = 0, frame = 0, lift = 0) {
  const p = pieces.get(label);
  if (!p) throw new Error(`no label ${label}`);
  if (!sheets.has(p.png.href)) sheets.set(p.png.href, await decodePng(await Deno.readFile(p.png)));
  const src = sheets.get(p.png.href)!;
  const cell = src.crop((p.anim ? frame : col) * p.w, (p.anim ? p.row + col : p.row) * p.h, p.w, p.h);
  const left = Math.round(W / 2 + 32 * (i - j) - p.ax / 2), top = Math.round(H - 40 - 16 * (i + j) - (p.ay - 32) / 2 - lift);
  for (let y = 0; y < p.h / 2; y++) {
    for (let x = 0; x < p.w / 2; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const k = ((y * 2 + v) * p.w + x * 2 + u) * 4, al = cell.data[k + 3];
        r += cell.data[k] * al, g += cell.data[k + 1] * al, b += cell.data[k + 2] * al, a += al;
      }
      const X = left + x, Y = top + y;
      if (!a || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const d = (Y * W + X) * 4, alpha = a / 1020;
      [r / a, g / a, b / a].forEach((c, n) => out.data[d + n] = out.data[d + n] * (1 - alpha) + c * alpha);
    }
  }
}

// ---------- the plan ----------

type Way = { kind: string; set: Set<string> };
const key = (i: number, j: number) => `${i},${j}`;
const line = (from: [number, number], to: [number, number]): string[] => {
  const out: string[] = [];
  for (let i = from[0]; i <= to[0]; i++) for (let j = from[1]; j <= to[1]; j++) out.push(key(i, j));
  return out;
};
const way = (kind: string, ...runs: string[][]): Way => ({ kind, set: new Set(runs.flat()) });

const river = new Set(line([11, 0], [12, N - 1]));
const street = way("stone", line([0, 3], [17, 4]));
const roads: Way[] = [
  way("earth", line([3, 0], [3, 16])),
  way("gravel", line([3, 8], [16, 8]), line([16, 4], [16, 8])),
  way("planks", line([7, 4], [7, 8])),
  way("asphalt", line([0, 6], [3, 6])),
  way("flagstone", line([9, 0], [9, 3])),
];
const rails = way("rail", line([0, 11], [15, 11]), line([15, 11], [15, 17]), line([8, 11], [8, 12]));
const every = new Set([...roads.flatMap((r) => [...r.set]), ...street.set]);

const maskOf = (set: Set<string>, i: number, j: number): number =>
  [[1, 0], [0, 1], [-1, 0], [0, -1]].reduce((m, [a, b], side) => set.has(key(i + a, j + b)) ? m | (1 << side) : m, 0);

const tiles: [number, number][] = [];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) tiles.push([i, j]);
tiles.sort((a, b) => b[0] + b[1] - a[0] - a[1]);

// the ground and everything flat
for (const [i, j] of tiles) {
  const wet = river.has(key(i, j));
  await draw(wet ? "ground_water_0" : `ground_grass_${(i * 7 + j * 3) % 3}`, i, j, (i + j * 2) % 4);
  if (wet) {
    if (i === 11) await draw("ground_shore_edge", i, j, 2);
    if (i === 12) await draw("ground_shore_edge", i, j, 0);
  }
}
for (const [i, j] of tiles) {
  const k = key(i, j);
  if (river.has(k)) continue;
  for (const r of roads) if (r.set.has(k) && !street.set.has(k) && !(rails.set.has(k))) await draw(`path_${r.kind}_${maskOf(every, i, j)}`, i, j);
  if (street.set.has(k)) {
    await draw("path_stone_fill", i, j);
    // a pavement on the sides of the street that nothing runs into
    if (j === 3 && !every.has(key(i, 2))) await draw("path_pavement", i, j, 3);
    if (j === 4 && !every.has(key(i, 5))) await draw("path_pavement", i, j, 1);
  }
  if (rails.set.has(k)) await draw(i === 3 && j === 11 ? "rail_crossing" : `path_rail_${maskOf(rails.set, i, j)}`, i, j, 0);
}
const BELT: [number, number, string, number][] = [
  [5, 13, "left", 0], [6, 13, "straight", 0], [7, 13, "straight", 0], [8, 13, "left", 1], [8, 14, "straight", 1],
  [8, 15, "left", 2], [7, 15, "straight", 2], [6, 15, "straight", 2], [5, 15, "left", 3], [5, 14, "straight", 3],
];
for (const [i, j, turn, exit] of BELT) await draw(`belt_${turn}_0`, i, j, exit);
for (const [n, turn] of ["straight", "straight", "straight"].entries()) await draw(`strap_${turn}_0`, n, 14, 0);
for (const [i, j, stage] of [[0, 8, "ripe"], [1, 8, "ripe"], [0, 9, "green"], [1, 9, "sprout"]] as [number, number, string][]) await draw(`vox_field_${stage}`, i, j);

// what stands or rides, far first
type Up = [string, number, number, number?, number?, number?];
const up: Up[] = [
  ...[0, 1].flatMap((n): Up[] => {
    const i = 11 + n;
    return [["bridge_stone_side", i, 4, 0], ["bridge_stone_side", i, 3, 2], ["bridge_wood_mid", i, 8], ["bridge_wood_rail", i, 11]];
  }),
  ["belt_tunnel_in", 6, 15, 2], ["belt_tunnel_out", 7, 15, 2], ["arm_hand", 7, 14, 3, 2], ["arm_power", 4, 14, 1, 2], ["belt_end", 2, 14, 0],
  ["rail_buffer", 8, 12, 3], ["rail_signal_green", 13, 11, 0], ["pole_electric", 5, 11, 0], ["pole_electric", 9, 11, 0], ["pole_wire_end", 1, 11, 0],
  // the train: the engine leads towards +x (row 1, NE)
  ["veh_locomotive", 13, 11, 1], ["veh_wagon", 10.8, 11, 1], ["load_wagon_stone_3", 10.8, 11, 1], ["veh_wagon_log", 8.7, 11, 1], ["load_wagon_log_wood_2", 8.7, 11, 1],
  ["veh_wagon_coach", 15, 14.5, 7],
  ["veh_charrette", 6, 3, 1], ["load_charrette_crate_3", 6, 3, 1], ["veh_robot_porteur", 3, 7, 7], ["man_astronaut_stand", 4, 6, 3], ["man_farmer_f_walk", 3, 2, 7], ["man_miner_m_walk", 9, 8, 1], ["man_cook_f_stand", 8, 3, 3],
  ["vox_tree_oak", 1, 16], ["vox_tree_pineTallB", 14, 15], ["vox_tree_oak", 17, 1], ["vox_tree_pineRoundB", 0, 1], ["beast_cow_eat", 1, 1, 3], ["beast_sheep_stand", 6, 1, 1], ["veh_pirogue", 11.5, 14, 3],
];
for (const [label, i, j, col = 0, frame = 0, lift = 0] of up.sort((a, b) => b[1] + b[2] - a[1] - a[2])) await draw(label, i, j, col, frame, lift);
await Deno.writeFile(Deno.args[0], await encodePng(out));

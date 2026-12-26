/**
 * The scale board of Iso game 2: a person, a horse, the engine, a coach, a hut, a house and a tree on one
 * ground line, at the game's size; above, from the life sheets of the folder given (before a change), below,
 * from those of the repository.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/peopleBoard.ts <out.png> <folder before>`
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";

const repo = new URL("../../../../", import.meta.url), before = new URL(`file:///${Deno.args[1].replaceAll("\\", "/")}/`);
const W = 1400, ROW = 360, out = new Raster(W, 2 * ROW);
for (let i = 0; i < out.data.length; i += 4) out.data.set([134, 180, 84, 255], i);
type Piece = { root: URL; png: string; w: number; h: number; ax: number; ay: number; anim: boolean; row: number };

async function pieces(root: URL, groups: RegExp): Promise<Map<string, Piece>> {
  const found = new Map<string, Piece>();
  for await (const f of Deno.readDir(new URL("iso-config/asset-manager/", root))) {
    if (!groups.test(f.name)) continue;
    const g = JSON.parse(await Deno.readTextFile(new URL(`iso-config/asset-manager/${f.name}`, root)));
    for (const i of g.images) {
      found.set(i.label, { root, png: g.src, w: g.imgWidth ?? 192, h: g.imgHeight ?? 224, ax: i.anchor?.[0] ?? g.anchor?.[0] ?? 96, ay: i.anchor?.[1] ?? g.anchor?.[1] ?? 216, anim: g.imgType === "anim", row: i.row });
    }
  }
  return found;
}

const sheets = new Map<string, Raster>();
/** Draws a picture at half its sheet px, its anchor at (px, py) of the board. */
async function draw(p: Piece, px: number, py: number, col: number) {
  const url = new URL(`img/asset-opti/${p.png}`, p.root).href;
  let s = sheets.get(url);
  if (!s) sheets.set(url, s = await decodePng(await Deno.readFile(new URL(url))));
  const u = p.anim ? 0 : col, v = p.anim ? col : p.row, left = px - Math.floor(p.ax / 2), top = py - Math.floor(p.ay / 2);
  for (let y = 0; y < Math.floor(p.h / 2); y++) {
    for (let x = 0; x < Math.floor(p.w / 2); x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const k = ((v * p.h + 2 * y + j) * s.width + u * p.w + 2 * x + i) * 4, al = s.data[k + 3];
          r += s.data[k] * al, g += s.data[k + 1] * al, b += s.data[k + 2] * al, a += al;
        }
      }
      const X = left + x, Y = top + y;
      if (!a || X < 0 || Y < 0 || X >= W || Y >= 2 * ROW) continue;
      const d = (Y * W + X) * 4, alpha = a / 1020;
      for (const [n, c] of [r, g, b].entries()) out.data[d + n] = out.data[d + n] * (1 - alpha) + (c / a) * alpha;
    }
  }
}

/** The label, where it stands along the line, the column (direction). */
const LINE: [string, number, number][] = [
  ["man_astronaut_stand", 60, 0], ["beast_horse_stand", 140, 0], ["veh_locomotive", 290, 1], ["veh_wagon_coach", 500, 1],
  ["bld_hutte", 700, 0], ["bld_maison_colombages", 930, 0], ["vox_tree_oak", 1140, 0], ["man_astronaut_stand", 1240, 0],
];
const builds = await pieces(repo, /^(Single_hutte|Single_maison_colombages|VoxTree)\./);
for (const [row, root] of [before, repo].entries()) {
  const life = await pieces(root, /^life_(man_astronaut|beast_horse|veh_locomotive|veh_wagon_coach)\./);
  for (const [label, x, col] of LINE) {
    const p = life.get(label) ?? builds.get(label);
    if (p) await draw(p, x, row * ROW + 290, col);
    else console.log("missing", label);
  }
}
for (let x = 0; x < W; x++) out.data.set([40, 60, 40, 255], (ROW * W + x) * 4);
await Deno.writeFile(Deno.args[0], await encodePng(out));
console.log(Deno.args[0]);

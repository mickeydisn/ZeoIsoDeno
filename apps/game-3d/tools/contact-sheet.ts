/**
 * A contact sheet of placeable buildings, drawn by the software rasteriser (no browser),
 * seen from the south-west, 64 px a tile.
 *   deno run -A --no-lock apps/game-3d/tools/contact-sheet.ts <out.png> <id[@fill]> [<id[@fill]>...] [--fill=100] [--columns=4]
 */
import { facesMesh } from "@iso-engine/generator/voxelBuilding/generate.ts";
import { renderMesh } from "@iso-engine/asset/voxelEnv/render.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import { footprintSize, placeableFaces } from "../../../iso-game/3d/placeable.ts";

const flag = (name: string, d: number): number => Number(Deno.args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? d);
const [out, ...shots] = Deno.args.filter((a) => !a.startsWith("--"));
const ids = shots.map((s) => s.split("@")[0]);
const fill = flag("fill", 100), columns = Math.min(flag("columns", 4), ids.length);
const biggest = Math.max(...ids.map((id) => Math.max(1, footprintSize(id).w)));
// half the game's sheet size: a tile is a 64 x 32 px diamond, a level 39 px
const W = biggest * 64 + 24, H = biggest * 32 + 150, BACK = [0x8f, 0xa6, 0x6a];

const sheet = new Raster(W * columns, H * Math.ceil(ids.length / columns));
for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([...BACK, 255], i);

for (const [n, id] of ids.entries()) {
  const own = shots[n].split("@")[1];
  const w = Math.max(1, footprintSize(id).w);
  const faces = placeableFaces(id, { x: 0, y: 0, r: 0, seed: 1, fill: own === undefined ? fill : Number(own) });
  // the footprint's centre to the model's origin, the map's south towards the camera,
  // then moved so the footprint sits at the bottom middle of its cell
  const half = (w - 1) / 2, sum = (216 - (H - 12 - w * 16)) / 32 - 1, diff = (W / 2 - 96) / 64;
  const a = (sum + diff) / 2, b = (sum - diff) / 2;
  const place = (p: number[]): [number, number, number] => [(p[0] - half) / 2 + a, -(p[1] - half) / 2 + b, p[2] / 2];
  const mesh = facesMesh(faces.map((f) => ({ ...f, pts: f.pts.map(place).reverse() })));
  const cell = renderMesh(mesh, {}, { w: W, h: H });
  const ox = (n % columns) * W, oy = Math.floor(n / columns) * H;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const s = (y * W + x) * 4, d = ((y + oy) * sheet.width + x + ox) * 4, k = cell.data[s + 3] / 255;
      for (let c = 0; c < 3; c++) sheet.data[d + c] = Math.round(cell.data[s + c] * k + sheet.data[d + c] * (1 - k));
    }
  }
}
await Deno.writeFile(out, await encodePng(sheet));
console.log(`${ids.length} drawings -> ${out}`);

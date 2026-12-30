/**
 * Control picture of the Voxel Environment engine (STORY step 1): the 1x1x1
 * block in the 4 directions over the game's tile guide (blue: the tile, red:
 * the cube form of the Sheet Editor), then a test composition (blob crown,
 * trunk, cut rock) and the first row of the old NatureRock sheet.
 *
 *   deno run -A agent-tools/pictures/voxel-env/preview.ts <out.png>
 */
import { Raster } from "../../../libs/engine/raster/raster.ts";
import { decodePng, encodePng } from "../../../libs/engine/raster/png.ts";
import { formDraw, type Pt, tileDiamond } from "../../../libs/engine/iso/tileOutline.ts";
import { defaultTileIso } from "../../../libs/engine/asset/tileIso/model.ts";
import { ASSET_DIRS_4 } from "../../../libs/engine/config/paths.ts";
import { DIR_TURNS } from "../../../libs/engine/asset/tileIso/tileIsoConfig.ts";
import { generateModel } from "../../../libs/engine/asset/voxelEnv/generate.ts";
import { renderMesh } from "../../../libs/engine/asset/voxelEnv/render.ts";
import { renderDirections } from "../../../libs/engine/asset/voxelEnv/sheet.ts";
import { stylize } from "../../../libs/engine/asset/voxelEnv/stylize.ts";
import type { ModelConf, Primitive } from "../../../libs/engine/asset/voxelEnv/types.ts";

const out = Deno.args[0] ?? "voxel-env-preview.png";
const W = 192, H = 224;

function fill(img: Raster, rgb: [number, number, number]) {
  for (let i = 0; i < img.data.length; i += 4) img.data.set([...rgb, 255], i);
}

/** `src` over `dst` at (x, y), source-over. */
function over(dst: Raster, src: Raster, x: number, y: number) {
  dst.draw(src, { x: 0, y: 0, w: src.width, h: src.height }, [1, 0, 0, 1, x, y]);
}

function line(img: Raster, a: Pt, b: Pt, rgb: [number, number, number], ox: number, oy: number) {
  const n = Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2);
  for (let i = 0; i <= n; i++) {
    const x = Math.floor(ox + a.x + ((b.x - a.x) * i) / n), y = Math.floor(oy + a.y + ((b.y - a.y) * i) / n);
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
    img.data.set([...rgb, 255], (y * img.width + x) * 4);
  }
}
const poly = (img: Raster, p: Pt[], rgb: [number, number, number], ox: number, oy: number) =>
  p.forEach((a, i) => line(img, a, p[(i + 1) % p.length], rgb, ox, oy));

const sheet = new Raster(4 * W, 3 * H);
fill(sheet, [58, 62, 52]);

// Row 1: the calibration block over the guide.
const block: ModelConf = { version: 1, archetype: "block", style: "lowpoly", description: "", palette: {}, params: {} };
const blockMesh = generateModel(block, 1);
ASSET_DIRS_4.forEach((dir, c) => {
  over(sheet, renderMesh(blockMesh, { turns: DIR_TURNS[dir] }), c * W, 0);
  poly(sheet, formDraw(defaultTileIso().form, dir).hull, [230, 60, 60], c * W, 0);
  poly(sheet, tileDiamond(), [60, 140, 255], c * W, 0);
});

// Row 2: a test composition (not a real model yet: steps 2 to 4).
const prims: Primitive[] = [
  { shape: "frustum", r0: 0.09, r1: 0.06, h: 0.7, sides: 6, role: "bark" },
  { shape: "blob", detail: 1, role: "leaf", jitter: 0.12, seed: 3, pos: [0, 0, 1.0], scale: [0.42, 0.42, 0.36] },
  { shape: "blob", detail: 0, role: "leafDark", jitter: 0.1, seed: 4, pos: [0.22, -0.1, 0.8], scale: [0.26, 0.26, 0.22] },
  { shape: "blob", detail: 0, role: "leaf", jitter: 0.1, seed: 5, pos: [-0.2, 0.15, 0.85], scale: [0.24, 0.24, 0.2] },
  {
    shape: "hull",
    role: "rock",
    pos: [0.3, 0.28, 0],
    scale: [0.14, 0.11, 0.12],
    planes: [[1, 0, 0, 1], [-1, 0, 0, 1], [0, 1, 0, 1], [0, -1, 0, 1], [0, 0, 1, 1.6], [0, 0, -1, 0], [1, 1, 1, 2], [-1, 0.5, 1, 1.6], [0.3, -1, 1, 1.5]],
  },
];
const mesh = stylize(prims, { bark: "#d9825b", leaf: "#2fd1b0", leafDark: "#1fa58c", rock: "#9fb4c0" }, { seed: 3 });
renderDirections(mesh).forEach((cell, c) => over(sheet, cell, c * W, H));

// Row 3: the old asset style, for comparison.
try {
  const old = await decodePng(await Deno.readFile("img/asset-opti/environement/NatureRock.png"));
  over(sheet, old.crop(0, 0, 4 * W, H), 0, 2 * H);
} catch (e) {
  console.warn("NatureRock.png not read:", e instanceof Error ? e.message : e);
}

await Deno.writeFile(out, await encodePng(sheet));
console.log("written", out);

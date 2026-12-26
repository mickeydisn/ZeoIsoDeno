/**
 * The scale board: every vehicle, two animals, buildings and a tree beside a
 * person, at the game's size; three lines (lengths: 1 tile = 3 m, iso-game/3d/player.ts; a
 * person is drawn 1.8 times that scale so that they read).
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/scale.ts <out.png>`
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { fitCell, placedPolys } from "./vehicles.ts";

const root = new URL("../../../../", import.meta.url);
/** A sheet label, the row of a direction, or a label of another group with its cell. */
const LINES = [
  ["man_astronaut_stand", "beast_horse_stand", "beast_cow_stand", "veh_charrette", "veh_robot_porteur", "veh_avion", "veh_locomotive", "veh_wagon", "veh_wagon_coach"],
  ["man_astronaut_stand", "veh_pirogue", "veh_radeau", "veh_barque_peche", "veh_voilier", "veh_peniche", "veh_vapeur"],
  ["man_astronaut_stand", "veh_cargo", "veh_wagon_van", "veh_wagon_tank", "veh_wagon_log", "veh_electric", "model:hutte", "model:charpentier", "model:maison_colombages", "vox_tree_oak"],
];

const groups: any[] = [];
for await (const f of Deno.readDir(new URL("iso-config/asset-manager/", root))) {
  if (/^(life_|vb_(hutte_a|shed_a|cottage_a)|VoxTree)/.test(f.name)) groups.push(JSON.parse(await Deno.readTextFile(new URL(`iso-config/asset-manager/${f.name}`, root))));
}

async function picture(label: string) {
  // a building: its placeable model, drawn as the building sheets are (tile scale)
  if (label.startsWith("model:")) {
    const faces = placedPolys(label.slice(6)), size = fitCell(faces, [0]);
    return { cell: renderCell(faces, 0, size), anchor: [size.w / 2, size.h - 8] };
  }
  const g = groups.find((x) => x.images.some((i: any) => i.label === label || i.label.startsWith(label)));
  const image = g.images.find((i: any) => i.label === label) ?? g.images.find((i: any) => i.label.startsWith(label));
  const w = g.imgWidth ?? 192, h = g.imgHeight ?? 224, anchor = g.anchor ?? [w / 2, h - 8];
  const sheet = await decodePng(await Deno.readFile(new URL(`img/asset-opti/${g.file ?? g.src}`, root)));
  // row of the heading SE (down right) in an "anim" group; the first column of a still one
  const row = (image.row ?? 0) + (g.imgType === "anim" ? 3 : 0);
  return { cell: sheet.crop(0, row * h, w, h), anchor };
}

/** The drawn box of a cell. */
function bounds(c: Raster) {
  let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (c.data[(y * c.width + x) * 4 + 3] < 128) continue;
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
  }
  return { x0, x1, y0, y1 };
}

const out = new Raster(1200, 760);
for (let y = 0; y < out.height; y++) {
  for (let x = 0; x < out.width; x++) {
    const i = Math.floor(x / 64 + y / 32), j = Math.floor(x / 64 - y / 32);
    out.data.set((i + j) & 1 ? [118, 164, 74, 255] : [126, 173, 80, 255], (y * out.width + x) * 4);
  }
}

for (const [n, line] of LINES.entries()) {
  let left = 8;
  const floor = [220, 450, 720][n];
  for (const label of line) {
    const { cell } = await picture(label), b = bounds(cell), w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
    for (let y = 0; y < h / 2; y++) {
      for (let x = 0; x < w / 2; x++) {
        const p = ((b.y0 + y * 2) * cell.width + b.x0 + x * 2) * 4, d = ((floor - Math.ceil(h / 2) + y) * out.width + left + x) * 4;
        if (cell.data[p + 3] > 128 && d >= 0 && left + x < out.width) out.data.set(cell.data.subarray(p, p + 3), d);
      }
    }
    left += Math.ceil(w / 2) + 10;
  }
}
await Deno.writeFile(Deno.args[0], await encodePng(out));

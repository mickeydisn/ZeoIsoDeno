/**
 * The pictures of the home panel, to make again when the drawings of the dungeons, of the outposts of the research quarters of the workshops and stores or of the towns change:
 *   deno run -A --no-check --no-lock --config deno.json agent-tools/pictures/demo-dungeon.ts [ids,…]
 */
import { DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { dungeonPicture, LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { projectModel, renderMesh } from "@iso-engine/asset/voxelEnv/render.ts";
import { facesToMesh } from "@iso-engine/asset/voxelEnv/stylize.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { feastPack, haulPack, researchKits, townPack } from "../../apps/demo-dungeon/kits.ts";
import { isQuarter, QUARTER_IDS, type QuarterId } from "../../apps/demo-dungeon/web/js/fire/quarters.ts";
import { drawings, drawingsOf, growQuarter, type Kits, quarterStage } from "../../apps/demo-dungeon/web/js/fire/stage.ts";
import { FEAST_IDS, FEAST_PLACES, isFeast } from "../../apps/demo-dungeon/web/js/feast/places.ts";
import { feastStage, growFeast } from "../../apps/demo-dungeon/web/js/feast/stage.ts";
import { HAUL_IDS, isHaul } from "../../apps/demo-dungeon/web/js/haul/places.ts";
import { growHaul, haulDrawings, haulStage } from "../../apps/demo-dungeon/web/js/haul/stage.ts";
import { Growing } from "../../apps/demo-dungeon/web/js/town/stage.ts";
import { isTown, TOWN_IDS, type TownId, TOWNS } from "../../apps/demo-dungeon/web/js/town/towns.ts";
import { growOutpost, type OutpostStage, outpostStage, PEOPLES } from "../../apps/demo-dungeon/web/js/outpost.ts";

const kits = await researchKits(new URL("../../iso-config/asset-voxel-building-kit", import.meta.url).pathname) as Kits;
const small: Record<"outpost" | "quarter", (id: string, seed: number) => OutpostStage> = {
  outpost: (id, seed) => outpostStage([...growOutpost(id as OutpostPeople, seed, "small", "flat")].at(-1)!, seed),
  quarter: (id, seed) => quarterStage(id as QuarterId, seed, [...growQuarter(id as QuarterId, seed, "small", "flat")].at(-1)!, drawings(id as QuarterId, kits)),
};

const rules = new URL("../../iso-config/game-rules", import.meta.url).pathname, all = new URL("../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;

/** A small place on level ground, `width` px wide. */
function placePicture({ tiles }: OutpostStage, width: number): Raster {
  type V = [number, number, number];
  const low = tiles[0].level;
  const all = tiles.flatMap((t) => t.faces.map((f) => ({ color: f.color, pts: f.pts.map(([x, y, z]): V => [x + t.x, y + t.y, z - low * LEVEL_Z]) })));
  const box = (faces: typeof all) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const f of faces) for (const [x, y] of f.pts.map((p) => projectModel(p, 0))) x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    return { x0, y0, w: x1 - x0, h: y1 - y0 };
  };
  const k = (width - 24) / box(all).w, small = all.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): V => [x * k, y * k, z * k]) })), { x0, y0, w, h } = box(small);
  return renderMesh(facesToMesh(small.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => small[i].color), { supersample: 2 }, { w: Math.ceil(w) + 24, h: Math.ceil(h) + 24, dx: 12 - x0, dy: 12 - y0 });
}

/** A town as one may build it: some of its blocks, one after the other. */
async function townStage(id: TownId): Promise<OutpostStage> {
  const { kits, book } = await townPack(id, all, rules), town = new Growing(id, 3, "flat"), some = book.pieces.filter((p) => !p.role), more = book.pieces.filter((p) => p.role);
  for (const p of [...some.slice(0, 5), ...some.slice(0, 5 - Math.min(5, some.length)), ...more.slice(0, 4)]) town.add(p.target);
  return town.stage(drawingsOf(TOWNS[id].from, kits as Kits));
}

for (const id of Deno.args[0]?.split(",") ?? [...Object.keys(DUNGEONS), ...PEOPLES, ...QUARTER_IDS, ...HAUL_IDS, ...FEAST_IDS, ...TOWN_IDS]) {
  const raster = id in DUNGEONS ? dungeonPicture(id, 3, 560, "small").raster 
    : isHaul(id) ? placePicture(haulStage(id, 3, growHaul(id, 3, "small", "flat").at(-1)!, haulDrawings(id, (await haulPack(id, all, rules)).kits as Kits)), 560)
    : isFeast(id) ? placePicture(feastStage(id, 3, growFeast(id, 3, "small", "flat").at(-1)!, drawingsOf(FEAST_PLACES[id].from, (await feastPack(id, all)).kits as Kits)), 560)
    : isTown(id) ? placePicture(await townStage(id), 420)
    : placePicture(small[isQuarter(id) ? "quarter" : "outpost"](id, 3), 560);
  await Deno.writeFile(new URL(`../../apps/demo-dungeon/web/img/${id}.png`, import.meta.url), await encodePng(raster));
  console.log(id, raster.width, raster.height);
}

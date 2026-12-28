/**
 * Bakes the iso sheets of the game (people, animals, vehicles, nature, ground,
 * ways) into img/asset-opti/life/ and their Asset Manager groups.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/bake.ts [family...]`
 */
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { encodePng } from "@iso-engine/raster/png.ts";
import { BEAST_CELL, beastAnims, BEASTS } from "@iso-engine/asset/isoLife/animals.ts";
import { GROUND_CELL, GROUND_GROUP, groundImages } from "@iso-engine/asset/isoLife/ground.ts";
import { NATURE, NATURE_GROUP } from "@iso-engine/asset/isoLife/nature.ts";
import { ASTRONAUT, astronautAnims, PERSON_CELL, tradeAnims, TRADES } from "@iso-engine/asset/isoLife/people.ts";
import { type Cell, lifeGroup, lifeSheet, renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { pathEndImages } from "@iso-engine/asset/isoLife/pathEnds.ts";
import { beltImages, pathImages, railImages } from "@iso-engine/asset/isoLife/track.ts";
import { RAMP_CELL, rampImages, SIDE_CELL, sideImages } from "@iso-engine/asset/isoLife/relief.ts";
import { borderImages } from "@iso-engine/asset/isoLife/pathBorders.ts";
import { climbImages, climbRimImages } from "@iso-engine/asset/isoLife/climbs.ts";
import { rampCars, rampPoles } from "./ramps.ts";
import { ROCK_CELL, ROCK_GROUP, ROCKS } from "@iso-engine/asset/isoLife/rocks.ts";
import { ARM_CELL, armAnims, WORKS, RAISED } from "@iso-engine/asset/isoLife/works.ts";
import { FAR_HEADS, overEdge, WAYS_UP } from "@iso-engine/asset/isoLife/waysUp.ts";
import { bridge, type BridgeLook, BRIDGE_PARTS, foot } from "@iso-engine/asset/isoLife/bridges.ts";
import { CANAL, shade, waterAnims } from "@iso-engine/asset/isoLife/canal.ts";
import { VIADUCTS } from "@iso-engine/asset/isoLife/viaduct.ts";
import { archRows } from "./archRows.ts";
import { EFFECTS, effectCells, FX_CELL } from "@iso-engine/asset/isoLife/effects.ts";
import { SEASONS_OF, SHAPES_OF, SPECIES, type Species, tree, treeLabel } from "@iso-engine/asset/isoLife/trees.ts";
import { iconCell, ICONS } from "@iso-engine/asset/isoLife/icons.ts";
import type { Job } from "./job.ts";
import { type Row, writeRows } from "./rows.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { fitCell, vehicleJobs } from "./vehicles.ts";
import { loadJobs } from "./loads.ts";
import { voxJobs } from "./voxCast.ts";

const root = new URL("../../../../", import.meta.url);
const PNG_DIR = new URL("img/asset-opti/life/", root), CONF_DIR = new URL("iso-config/asset-manager/", root);

export async function write(job: Job): Promise<number> {
  const anims = job.anims(), png = await encodePng(lifeSheet(anims, job.cell, job.turn));
  await Deno.writeFile(new URL(`${job.group}.png`, PNG_DIR), png);
  await Deno.writeTextFile(new URL(`${job.group}.json`, CONF_DIR), JSON.stringify(lifeGroup(job.group, anims, job.cell), null, 2) + "\n");
  return png.length;
}

const jobs = (list: () => Job[]) => async (): Promise<number> => {
  let bytes = 0;
  for (const job of list()) bytes += await write(job);
  return bytes;
};

const rows = (group: string, size: Cell, list: () => Row[], anchor?: [number, number]) => () => writeRows(group, list(), size, PNG_DIR, CONF_DIR, anchor);

/** The standing things of one tile, in the game's cell, seen NE NW SW SE. */
const STILL: Cell = { w: 192, h: 224 };
/** Taller: the roofs and poles beside the trains. */
const WORK_CELL: Cell = { w: 192, h: 320 };
const stills = (all: typeof NATURE, cell = STILL): Row[] => Object.entries(all).map(([label, draw]) => ({ label, cells: [0, 90, 180, 270].map((h) => renderCell(draw(), h, cell)) }));

const WAY_CELL: Cell = { w: 192, h: 256, cy: 80 };
/** NE and NW are the far sides of a tile. */
const wayRows = (): Row[] => Object.entries(WAYS_UP).map(([label, draw]) => ({ label, cells: [0, 90, 180, 270].map((h) => renderCell(h < 180 ? FAR_HEADS[label]?.() ?? overEdge(draw()) : draw(), h, WAY_CELL)) }));
/** The canals: their frames are built turned (canal.ts), and the shade of a deck is see-through. */
const canalRows = (): Row[] => [
  ...Object.entries(CANAL).map(([label, frames]) => ({ label, cells: frames.map((draw) => renderCell(draw(), 0, STILL)) })),
  { label: "water_shade", cells: [0, 90, 180, 270].map((h) => fade(renderCell(shade(), h, STILL, true), 0.4)) },
];
function fade(cell: Raster, k: number): Raster {
  for (let i = 3; i < cell.data.length; i += 4) cell.data[i] = Math.round(cell.data[i] * k);
  return cell;
}

const raised = (of: string): typeof RAISED => Object.fromEntries(Object.entries(RAISED).filter(([label]) => label.startsWith(of)));

/** The frames of a bridge: the far side of a piece depends on the way it is turned. */
const bridgeRows = (look: BridgeLook): Row[] => {
  const turned = (label: string, draw: (far: number) => ReturnType<typeof foot>): Row =>
    ({ label, cells: [0, 90, 180, 270].map((h) => renderCell(draw(h === 0 || h === 270 ? 1 : -1), h, WORK_CELL)) });
  const up = (n: number) => n ? `_up${n}` : "";
  return [
    ...[0, 1, 2, 3, 4, 5].flatMap((n) => BRIDGE_PARTS[look].map((part) => turned(`bridge_${look}_${part}${up(n)}`, (far) => bridge(look, part, n, far)))),
    // a rope bridge hangs: no foot (BRIDGES.md: the page lays nothing)
    ...(look === "rope" ? [] : [1, 2, 3, 4, 5]).map((n) => turned(`bridge_${look}_foot${up(n)}`, () => foot(look, n))),
  ];
};

/** One group a species, its cell fitted to the biggest of its trees. */
async function trees(): Promise<number> {
  let bytes = 0;
  for (const species of SPECIES) {
    const all = SEASONS_OF[species as Species].flatMap((season) => Array.from({ length: SHAPES_OF[species] }, (_, shape) => ({ label: treeLabel(species, shape, season), faces: tree(species, shape, season) })));
    const size = fitCell(all.flatMap((t) => t.faces), [0, 90, 180, 270]);
    const list = all.map(({ label, faces }) => ({ label, cells: [0, 90, 180, 270].map((h) => renderCell(faces, h, size)) }));
    bytes += await writeRows(`life_tree_${species}`, list, size, PNG_DIR, CONF_DIR, [size.w / 2, size.cy! + 32]);
  }
  return bytes;
}

export const FAMILIES: Record<string, () => Promise<number>> = {
  player: jobs(() => [{ group: `life_man_${ASTRONAUT.hat === "helmetSpace" ? "astronaut" : "player"}`, cell: PERSON_CELL, anims: astronautAnims }]),
  people: jobs(() => TRADES.flatMap((t) => [true, false].map((f) => ({ group: `life_man_${t}_${f ? "f" : "m"}`, cell: PERSON_CELL, anims: () => tradeAnims(t, f) })))),
  vox: jobs(voxJobs),
  animals: jobs(() => BEASTS.map((b) => ({ group: `life_beast_${b}`, cell: BEAST_CELL, anims: () => beastAnims(b) }))),
  vehicles: jobs(vehicleJobs),
  loads: jobs(loadJobs),
  nature: rows(NATURE_GROUP, STILL, () => stills(NATURE)),
  rocks: rows(ROCK_GROUP, ROCK_CELL, () => Object.entries(ROCKS).map(([label, draw]) => ({ label, cells: [0, 90, 180, 270].map((h) => renderCell(draw(), h, ROCK_CELL)) }))),
  trees,
  effects: rows("life_fx", FX_CELL, () => Object.keys(EFFECTS).map((name) => ({ label: `fx_${name}`, animated: true, cells: effectCells(name) }))),
  icons: async () => {
    let bytes = 0;
    for (const [group, prefix, size] of [["life_icons", "icon_", 64], ["life_goods", "good_", 14]] as const) {
      const list = Object.keys(ICONS).map((id) => ({ label: prefix + id, cells: [iconCell(id, size)] }));
      bytes += await writeRows(group, list, { w: size, h: size }, PNG_DIR, CONF_DIR, [size / 2, size / 2 + 32]);
    }
    return bytes;
  },
  // the same icons as data, in the shape of libs/web/itemIconsData.json, for the pages
  iconData: async () => {
    const lines: string[] = [];
    for (const id of Object.keys(ICONS)) lines.push(`  ${JSON.stringify(id)}: ${JSON.stringify(`data:image/png;base64,${encodeBase64(await encodePng(iconCell(id, 64)))}`)}`);
    const text = `{\n${lines.join(",\n")}\n}\n`;
    await Deno.writeTextFile(new URL("libs/web/itemIconsIsoData.json", root), text);
    return text.length;
  },
  ground: rows(GROUND_GROUP, GROUND_CELL, groundImages),
  paths: rows("life_paths", GROUND_CELL, pathImages),
  pathEnds: rows("life_path_ends", GROUND_CELL, pathEndImages),
  pathBorders: rows("life_path_borders", GROUND_CELL, borderImages),
  rails: rows("life_rails", GROUND_CELL, railImages),
  belts: rows("life_belts", GROUND_CELL, beltImages),
  // hung below their tile: the cell has its room under the centre
  ways: rows("life_ways", WAY_CELL, () => wayRows(), [WAY_CELL.w / 2, WAY_CELL.cy! + 32]),
  canal: rows("life_canal", STILL, () => canalRows()),
  water: jobs(() => [{ group: "life_water", cell: STILL, anims: waterAnims }]),
  works: rows("life_works", WORK_CELL, () => stills(WORKS, WORK_CELL)),
  // the high bridges apart, a sheet a material, so that none is taller than a browser draws
  bridge_wood: rows("life_bridge_wood", WORK_CELL, () => stills(raised("bridge_wood"), WORK_CELL)),
  bridge_stone: rows("life_bridge_stone", WORK_CELL, () => stills(raised("bridge_stone"), WORK_CELL)),
  bridge_arches: rows("life_bridge_arches", WORK_CELL, () => archRows(WORK_CELL)),
  bridge_viaduct: rows("life_bridge_viaduct", WORK_CELL, () => stills(VIADUCTS, WORK_CELL)),
  ...Object.fromEntries((Object.keys(BRIDGE_PARTS) as BridgeLook[]).map((look) => [`bridge_${look}`, rows(`life_bridge_${look}`, WORK_CELL, () => bridgeRows(look))])),
  arms: jobs(() => [{ group: "life_arm", cell: ARM_CELL, anims: armAnims }]),
  ramps: async () =>
    await rows("life_ramps", RAMP_CELL, () => [...rampImages(), ...climbImages(), ...climbRimImages()], RAMP_CELL.anchor)() + await rows("life_sides", SIDE_CELL, sideImages, SIDE_CELL.anchor)() +
    await rows("life_ramp_poles", WORK_CELL, () => stills(rampPoles(), WORK_CELL))(),
  rampCars: async () => {
    const { cell, anchor, bodies, cargo } = rampCars();
    return await writeRows("life_ramp_cars", bodies(), cell, PNG_DIR, CONF_DIR, anchor) + await writeRows("life_ramp_loads", cargo(), cell, PNG_DIR, CONF_DIR, anchor);
  },
};

if (import.meta.main) {
  await Deno.mkdir(PNG_DIR, { recursive: true });
  for (const family of Deno.args.length ? Deno.args : Object.keys(FAMILIES)) console.log(family, ((await FAMILIES[family]()) / 1e6).toFixed(2), "MB");
}

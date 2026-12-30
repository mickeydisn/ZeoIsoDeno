/**
 * The field spec of a kit: one entry per parameter of its archetype, made from
 * the archetype's defaults, with a help line by parameter name. The app's
 * inspector and the tests use it (getParam / setParam: voxelEnv/fields.ts).
 */
import { FIELD_HELP, fieldsOf, type EnvFieldGroup } from "../../../asset/voxelEnv/fields.ts";
import { BUILDING_ARCHETYPES } from "../archetypes.ts";

export { getParam, setParam } from "../../../asset/voxelEnv/fields.ts";
export type { EnvField, EnvFieldGroup } from "../../../asset/voxelEnv/fields.ts";

/** Help of the building parameters (over the Voxel Environment's). Units: tiles, levels. */
export const BUILDING_FIELD_HELP: Record<string, string> = {
  ...FIELD_HELP,
  storeys: "height of the walls, in levels (the look can say \"auto\": from the 2D drawing)",
  thick: "thickness, in tiles",
  base: "height of the dark plinth, in levels (roof: of the block under the slope)",
  band: "height of the orange band, in levels (0 = none)",
  bandAt: "where the band is in each storey, in levels",
  post: "width of the posts at the ends, in tiles (0 = none)",
  panels: "panels along a side (seams between them)",
  seam: "width of the seams, in tiles",
  windows: "chance of a window in each panel and storey (0..1)",
  winW: "window width, in tiles",
  winH: "window height, in levels",
  winAt: "height of the window's middle in its storey, in levels",
  doorW: "door width, in tiles",
  doorH: "door height, in levels",
  relief: "how much the details stand out, in tiles",
  brace: "chance of a slanted beam in each panel with no window (0..1, 0 = none)",
  panes: "glazing bars: panes across a window (0 or 1 = none)",
  joists: "beam ends under each upper storey, per tile (0 = none)",
  lit: "chance that a window is lit (colour \"lit\", 0..1)",
  hides: "hides round the hut",
  sag: "how differently the hides hang (0 = smooth)",
  stones: "stones on the foot of the hides",
  tusks: "tusks: the first two frame the door, the others lean on the hut",
  stitches: "stitches along each seam between two hides (0 = none)",
  poles: "poles coming out at the top",
  paint: "height of the painted line on the hides (0 = none)",
  kind: "hut: dome or tipi; roof: hip, dome, flat or none; fence: rails, panel, mesh or bars",
  pitch: "rise of the slope per tile, in levels",
  cap: "highest rise of the roof over its block, in levels",
  eave: "how far the roof goes past the wall, in tiles",
  rim: "height of the orange rim at the foot of the slope",
  radius: "dome: distance over which it rises, in tiles",
  segments: "dome: straight pieces of its curve",
  parapet: "flat roof: height of the low wall on the outside sides",
  height: "height, in levels",
  inset: "distance from the tile's edge, in tiles",
  every: "distance between two posts, in tiles",
  over: "how far the posts go over the top",
  h: "height, in levels",
  count: "how many",
  gap: "least distance between two, in tiles",
  gate: "width of the gap on a door side, in tiles",
  floor: "thickness of the floor slab, in levels (0 = none)",
  plate: "thickness of the ground slab, in levels (0 = none)",
  items: "comma list: barrel, crate, tank, campfire, workbench, woodpile, slab, rack, sticks, bones, env:<Voxel Environment model>",
  empty: "chance of an empty tile (0..1)",
  scale: "size of each item",
  piece: "camp: stone_slab, fire_ring, wood_pile, gather_post, stone_post, fibre_post, totem, site, log_seats, basket, quern, spear_rack",
  fill: "camp: how full, in percent (wood pile: 5 steps 0, 25, 50, 75, 100; site: progress of the rope)",
  span: "camp site: side, in tiles",
  spread: "radius of the area the items stand in, in tiles",
};

/** The fields of a building archetype, grouped by their top-level key. */
export function kitFields(archetype: string): EnvFieldGroup[] {
  const arch = BUILDING_ARCHETYPES.get(archetype);
  return arch ? fieldsOf(arch.defaults, BUILDING_FIELD_HELP) : [];
}

/**
 * The icon of every item of the rules (a test reads them all): which shape, in
 * which colours. Fitted into a square cell, one light, as the world. Pure.
 */
import { Raster } from "../../raster/raster.ts";
import { type Poly, PX_TILE, yaw } from "./solid.ts";
import { renderCell } from "./sheet.ts";
import * as G from "./iconShapes.ts";
import * as T from "./iconThings.ts";
import type { Vec3 } from "../voxelEnv/types.ts";

const { IRON, DARK, BRASS, CREAM, WOOD, WOOD_DARK, RED, GREEN } = G;
const FLINT = 0x6c7280, BRONZE = 0xc98a3c, STEEL = 0xd6e4f2, COPPER = 0xd97a3e;

/** A thing and its two states: broken (a red crack over it) and repaired. */
const pair = (name: string, draw: () => Poly[]): Record<string, () => Poly[]> => ({
  [`${name}_broken`]: () => [...draw().map((f) => ({ ...f, color: ((f.color & 0xfefefe) >> 1) + 0x404048 })), ...T.crack()],
  [`${name}_fixed`]: draw,
});
const tools = (prefix: string, head: number, kinds: T.Tool[]): Record<string, () => Poly[]> =>
  Object.fromEntries(kinds.map((k) => [prefix + k, () => T.toolIcon(k, head)]));

export const ICONS: Record<string, () => Poly[]> = {
  // wood and stone
  wood: () => G.logs(),
  plank: () => G.stack(0xd9a05c, [46, 11, 5], [3, 3, 3]),
  beam: () => [...G.log([0, -7, 8], WOOD_DARK, 56, 8.5), ...G.log([0, 9, 8], WOOD_DARK, 56, 8.5)],
  peg: () => G.stakes(),
  sleeper: () => G.sleepers(),
  stone: () => G.lumps(0x9da1ab),
  cutstone: () => G.stack(0xc9c6bd, [22, 18, 13], [2, 1], 2),
  brick: () => G.stack(0xc4573a, [34, 14, 9], [3, 2, 1]),
  concrete: () => G.stack(0x9a9da5, [30, 30, 16], [1, 1], 0),
  gravel: () => G.pile(0x8f8a7e, 0xc9c2b2),
  sand: () => G.pile(0xe3bf6e, 0xf6e3ab),
  lime: () => G.sack(0xd8cfb8, 0xffffff),
  salt: () => G.pile(0xdfe8f2, 0xffffff),
  ash: () => G.pile(0x8b8b90, 0xc3c3c8),
  sawdust: () => G.pile(0xc98d50, 0xf0c98a),
  clay: () => G.lumps(0xb8704a, undefined, 13),
  coal: () => G.lumps(0x2f3038, 0x8a90a8),
  charcoal: () => [...G.log([0, -8, 8], 0x34302e, 40, 7), ...G.log([0, 8, 8], 0x2a2726, 40, 7), ...G.log([0, 0, 20], 0x34302e, 40, 7)],
  iron_ore: () => G.lumps(0x7a7e8a, 0xd9653a),
  copper_ore: () => G.lumps(0x8a7460, 0x35c8a0),
  selenite: () => T.crystal(0xe8e4ff, 5),
  crystal: () => T.crystal(0x6fd8f0, 3),
  coral: () => T.coral(0xf0707a),
  // metals and materials
  iron_ingot: () => G.ingots(IRON),
  copper_ingot: () => G.ingots(COPPER),
  bronze_ingot: () => G.ingots(0xb8943c),
  steel: () => G.ingots(0xcfe0ee),
  alloy: () => G.ingots(0x9d8fd8),
  glass: () => T.pane(0x9fdcf0),
  sea_glass: () => [...G.lumps(0x58c9a8, 0xd8fff0, 9)],
  plastic: () => G.pile(0xf06292, 0x4fc3f7),
  crude_oil: () => G.barrel(0x2b2a33, 0x6b6a78),
  fuel: () => T.jerrycan(0xd8402f, 0xf5e8c8),
  rocket_fuel: () => T.jerrycan(0xf08a24, 0x2b2a33),
  tar: () => G.barrel(0x4a3020, 0x23211f),
  resin: () => [...G.ball2([0, 0, 17], [18, 18, 17], 0xe8a21d), ...G.ball2([15, -8, 8], [8, 8, 8], 0xf6c445)],
  // the vials
  tablet: () => G.bottle(0xd9822b),
  bark: () => G.bottle(0x8dbb3a),
  soot: () => G.bottle(0x3a3542),
  scroll: () => G.bottle(0x9fb4d8),
  ink: () => G.bottle(0x3a48c8),
  // plants and animals
  fiber: () => G.sheaf(0x7eb13e, 0x9dcd4e),
  grain: () => G.sheaf(0xd9a82e, 0xf6cf4a),
  flax: () => G.sheaf(0x6e9a40, 0x6f86e8),
  thatch: () => G.sheaf(0xc99a4a, 0xe8c878),
  rope: () => G.coil(0xd9b060),
  wool: () => [...G.ball2([-8, -4, 14], [15, 15, 14], 0xf4efe2), ...G.ball2([10, 6, 13], [14, 14, 13], 0xfffaee), ...G.ball2([2, -6, 27], [12, 12, 11], 0xfffaee)],
  cloth: () => G.roll(0x4f7fc8, 0xdbe6ff),
  leather: () => G.roll(0x9a5a30, 0xc9905a),
  hide: () => G.hide(0xb5763e),
  seed_tree: () => [...G.sack(0xc9a468, 0x5cab3c), ...G.ball2([20, 12, 5], [5, 5, 7], 0x7d4a28)],
  root: () => [...G.ball2([-10, -6, 24], [13, 13, 8], RED), ...G.stem([-10, -6, 0], 18, 5), ...G.ball2([12, 8, 18], [10, 10, 6], 0xd9a05c), ...G.stem([12, 8, 0], 13, 4)],
  fruit: () => [...G.ball2([-7, 0, 14], [14, 14, 14], 0xe0382e), ...G.ball2([13, 5, 10], [11, 11, 10], 0xf2a02a), ...G.stem([-7, 0, 26], 8, 1.6), ...G.ball2([-1, 0, 33], [7, 4, 3], GREEN)],
  // food
  meat: () => G.drumstick(0xd8524a),
  cooked_meat: () => G.drumstick(0xa85a28),
  smoked_meat: () => G.drumstick(0x6e3420),
  fish: () => G.fish(0x8ab4d0, 0x5a86a8),
  cooked_fish: () => G.fish(0xe0a050, 0xb4702c),
  smoked_fish: () => G.fish(0x9a6a40, 0x6e4428),
  bread: () => G.loaf(0xd08a38),
  cheese: () => [...G.wedge(0xf7c93e), ...G.ball2([4, -13, 10], 4, 0xc99a20), ...G.ball2([-8, -13, 16], 3, 0xc99a20)],
  egg: () => [...G.egg([-9, 0, 0], 0xf5e0c0), ...G.egg([10, 8, 0], 0xfff6e6)],
  milk: () => G.jug(),
  preserves: () => G.pot(0xb8a48a, 0x7a5a3a),
  canned_food: () => G.can(RED, CREAM),
  can: () => G.can(0x7d8799, 0xaab4c6),
  ration: () => [...G.stack(0x6e8f3c, [34, 34, 9], [1, 1, 1], 0), ...G.ball2([17, -4, 15], [2, 7, 7], CREAM)],
  // goods
  torch: () => T.torch(),
  basket: () => G.basket(0x7eb13e),
  bucket: () => [...G.barrel(0xb0703a, 0x7d8799), ...G.handle()],
  pot: () => G.pot(0xc8663a, 0x8a4428),
  crate: () => G.crate(),
  nail: () => T.nails(),
  hinge: () => T.hinge(),
  lamp: () => T.lamp(),
  wheel: () => T.cog(WOOD, 0, 6),
  paper: () => G.stack(0xf4f0e4, [34, 42, 3], [1, 1, 1], 0),
  book: () => [...G.book(0xb4432f, 0), ...G.book(0x3d6ab8, 11)],
  chart: () => [...G.sheet(0xf0e0b0, 0x3d6ab8), ...G.roll(0xd9b878, CREAM, 1).map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] * 0.7, p[1] - 20, p[2] * 0.6]) }))],
  blueprint: () => G.sheet(0x2f5fb0, 0xeaf2ff),
  dispatch: () => G.envelope(),
  pulley: () => T.pulley(),
  compass: () => T.compass(),
  gear: () => T.cog(IRON, 8, 4),
  pipe: () => T.pipe(COPPER),
  boiler_part: () => T.boiler(),
  piston: () => T.piston(),
  machine_part: () => T.part(),
  rail: () => T.rail(),
  wagon: () => T.wagonToy(),
  locomotive: () => T.engineToy(),
  wire: () => G.coil(COPPER, DARK),
  magnet: () => T.magnet(),
  dynamo: () => T.dynamo(),
  bulb: () => T.bulb(),
  battery: () => G.turned(T.battery(0x3f4452, 0xf2c230), 180),
  moon_cell: () => G.turned(T.battery(0x6f5fc8, 0xfff3a0), 180),
  moon_lens: () => T.lens(0xcfc0ff, 0x8a7ad8),
  radio: () => G.turned(T.radio(), 180),
  tape: () => T.reel(),
  circuit: () => T.circuit(0x2e8a52),
  chip: () => T.chip(),
  hull: () => T.hullPlate(),
  engine: () => T.rocket(),
  // tools
  ...tools("", FLINT, ["axe", "pickaxe", "knife"]),
  ...tools("", WOOD, ["shovel"]),
  hammer: () => T.toolIcon("hammer", 0x9da1ab),
  rake: () => T.toolIcon("rake", WOOD),
  paintbrush: () => T.toolIcon("paintbrush", 0xcf4a3c),
  ...tools("iron_", IRON, ["axe", "pickaxe", "sickle", "shovel"]),
  ...tools("bronze_", BRONZE, ["axe", "pickaxe", "sickle", "hammer"]),
  ...tools("steel_", STEEL, ["axe", "pickaxe", "sickle", "hammer", "shovel"]),
  drill: () => T.drill(),
  chainsaw: () => T.chainsaw(),
  jackhammer: () => T.jackhammer(),
  brushcutter: () => T.brushcutter(),
  // the pieces of the capsule, broken then repaired
  ...pair("beacon", () => T.beacon(0x54e06a)),
  ...pair("porthole", () => T.porthole()),
  ...pair("tank", () => T.tank(0x8fb0d0)),
  ...pair("nozzle", () => T.rocket().map((f) => ({ ...f, color: f.color === IRON ? BRASS : f.color }))),
  ...pair("solar", () => T.solar()),
  ...pair("flightcomputer", () => G.turned(T.computer(0x57d8ff), 180)),
  ...pair("navcore", () => T.core(0x7af0ff)),
};

/** The icon of an item in a square of `size` px: its shape scaled to fill it. */
export function iconCell(id: string, size: number): Raster {
  const faces = ICONS[id](), margin = size > 32 ? 3 : 1;
  // where the shape lands on the screen (renderCell turns it, then 64 x 32 px a tile)
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const f of faces) {
    for (const p of f.pts) {
      const [x, y, z] = yaw(p, 0), sx = (x - y) * (64 / PX_TILE), sy = -(x + y) * (32 / PX_TILE) - z;
      x0 = Math.min(x0, sx), x1 = Math.max(x1, sx), y0 = Math.min(y0, sy), y1 = Math.max(y1, sy);
    }
  }
  const k = (size - margin * 2) / Math.max(x1 - x0, y1 - y0);
  // the middle of the shape to the middle of the cell: along x for the screen's side, z for its height
  const side = (-(x0 + x1) / 2) * k * (PX_TILE / 128), lift = ((y0 + y1) / 2) * k;
  const placed = faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] * k + side, p[1] * k - side, p[2] * k + lift]) }));
  return renderCell(placed, 0, { w: size, h: size, cy: size / 2 });
}

/** Where the tiles of a block stand, and the block seen from its four turns. */
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { drawBlocks, shapesOf, SIGN } from "@iso-engine/generator/building/grow/blocks.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { key, spot } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { GrowCell } from "@iso-engine/game/growing/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { kindCells } from "../../../../libs/web/gameUi/pictures/growPictures.ts";
import type { Quarter } from "./quarters.ts";
import { allTiles, layersOf } from "./tiles.ts";
import type { Block } from "./blocks.ts";

/** Where the tiles of a block stand. `keep`: only these cells are its own (a block laid in a grown unit). */
interface Cells {
  names: readonly string[];
  cells: GrowCell[];
  keep?: Set<string>;
}

/** A block of a quarter laid tile by tile: one unit grown as in the game, else a rectangle drawn with its tiles. */
function laidCells(cfg: BuildingConfig, q: Quarter, target: string): Cells {
  if (target === "FP") return kindCells(cfg, target);
  const layers = layersOf(target), defs = new Map(allTiles(cfg).map((t) => [t.name!, t]));
  const mine = (name: string) => layers.has(tileLayer(defs.get(name)!));
  const own = allTiles(cfg).filter((t) => tileLayer(t) === target), lone = own.find((t) => t.name!.endsWith("Single"));
  const square = new Set<string>();
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) square.add(key(x, y));
  const signs = shapesOf(allTiles(cfg).filter((t) => tileLayer(t) === target + SIGN));
  const laid = own.length > 1 ? drawBlocks(square, shapesOf(own.filter((t) => t !== lone)), signs, new Set(), square) : [];
  const one = (lone ?? own[0])?.name;
  if (!laid.length) return { names: one ? [one] : [], cells: one ? [[0, 0, 0, 0, 0]] : [] };
  return { names: laid.map((t) => t.name), cells: laid.map((t, i): GrowCell => [t.x, t.y, i, t.turn, 0]) };
}

/** A quarter turn of a cell, as `shapeBodies` turns a module. */
const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < q; i++) [x, y] = [-y, x];
  return [x, y];
};

/** A block that is not cut, as it stands after `turn` quarter turns. */
export function turnedLayout(cfg: BuildingConfig, q: Quarter, b: Pick<Block, "target">, turn: number): LayoutTile[] {
  const at = familyOf(cfg) ? kindCells(cfg, b.target) as Cells : laidCells(cfg, q, b.target);
  const cells = at.cells.map(([x, y, n, t, look]): GrowCell => [...turned(x, y, turn), n, (t + turn) % 4, look]);
  const tiles = layoutOf(cfg, at.names, cells);
  if (!at.keep) return tiles;
  const keep = new Set([...at.keep].map((k) => key(...turned(...spot(k), turn))));
  return tiles.filter((t) => keep.has(key(t.x, t.y)));
}

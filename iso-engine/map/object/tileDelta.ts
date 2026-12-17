import type { DeltaData } from "@engine/world/types.ts";
import type { RecordRawItem } from "../factory/mapGenerator.ts";
import type { ItemsBox } from "./itemsBox.ts";
import type { Tile } from "./tile.ts";

export type FlatTileDelta = DeltaData & {
  x: number;
  y: number;
};

function itemsEqual(a: readonly RecordRawItem[], b: readonly RecordRawItem[]): boolean {
  if (a.length !== b.length) return false;
  const canon = (item: RecordRawItem): string =>
    JSON.stringify(item, Object.keys(item).sort());
  return a.every((item, i) => canon(item) === canon(b[i]));
}

export function diffTile(tile: Tile): FlatTileDelta | null {
  const data: FlatTileDelta = { x: tile.x, y: tile.y };
  if (tile.lvl !== tile.genLvl2) data.lvl = tile.lvl;
  if (tile.color.some((v, i) => v !== tile.genColor[i])) {
    data.color = [...tile.color];
  }
  if (tile.isBlock !== false) data.isBlock = tile.isBlock;
  if (tile.isFrise !== false) data.isFrise = tile.isFrise;
  if (tile.itemsRemoved || !itemsEqual(tile.items, tile.genItems)) {
    data.items = tile.items;
  }
  if (tile.itemsBox !== null) data.itemsBox = tile.itemsBox ?? null;
  else if (tile.itemsBoxRemoved) data.itemsBox = null;

  const { x, y, ...changes } = data;
  return Object.keys(changes).length ? data : null;
}

export function applyTileDelta(tile: Tile, raw: unknown): void {
  if (!raw || typeof raw !== "object") return;
  const record = raw as Record<string, unknown>;
  const data = record.data && typeof record.data === "object"
    ? record.data as Record<string, unknown>
    : record;

  if (typeof data.lvl === "number") tile.lvl = data.lvl;
  if (data.color !== undefined) {
    const arr = Array.isArray(data.color)
      ? data.color.slice()
      : Array.from(data.color as ArrayLike<number>);
    tile.color = arr.length === 3 ? [...arr, 255] : arr;
  }
  if (typeof data.isBlock === "boolean") tile.isBlock = data.isBlock;
  if (typeof data.isFrise === "boolean") tile.isFrise = data.isFrise;
  if (Array.isArray(data.items)) {
    tile.items = data.items as RecordRawItem[];
    tile.itemsRemoved = tile.items.length === 0;
  }
  if (data.itemsBox !== undefined) {
    tile.itemsBox = data.itemsBox === null
      ? null
      : data.itemsBox as ItemsBox;
    tile.itemsBoxRemoved = data.itemsBox === null;
  }
}

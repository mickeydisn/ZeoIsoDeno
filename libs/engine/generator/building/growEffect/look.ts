/** Colours, sizes and draws of chance shared by the growth effect. */
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { GrowMaterial } from "./types.ts";
import { ESWN } from "../../../core/sides.ts";

/** Px at zoom 1 of one level of an item, and of half a tile across and up the screen. */
export const ITEM_PX = 39;
export const HALF_X = 32, HALF_Y = 16;

/** Light, middle and dark of each material. */
export const COLORS: Record<GrowMaterial, readonly [string, string, string]> = {
  wood: ["#d9a86a", "#b07a42", "#7a4f28"],
  timber: ["#e2c08a", "#bd8f55", "#855c30"],
  stone: ["#d8d6cc", "#a9a79c", "#77756c"],
  brick: ["#dd8a62", "#b85c3c", "#7f3a26"],
};
/** The smoke: dust of the ground, lighter, nearly white. `light`: where the sun is; `line`: its soft outline. */
export const SMOKE = [
  { base: "#e3cfa8", light: "#f6e9cd", shade: "#bd9f74", line: "#8a6c48" },
  { base: "#f0e4c9", light: "#fffaeb", shade: "#cfb890", line: "#9a7f5a" },
  { base: "#faf4e6", light: "#ffffff", shade: "#dccfb4", line: "#a8967a" },
] as const;
export const ROPE = "#efe2bd", CHALK = "#fff6dc";

/** 0..1, always the same for the same numbers. */
export const chance = (...n: number[]): number => {
  let h = 0x2545f491;
  for (const v of n) h = Math.imul(h ^ Math.round(v * 16), 0x9e3779b1) ^ (h >>> 13);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 0x100000000;
};
export const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const smooth = (v: number): number => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};

/** Read from the pictures: brick and stone kits name themselves by their age. */
export function materialOf(tiles: readonly LayoutTile[]): GrowMaterial {
  const keys = tiles.flatMap((t) => t.items.map((i) => i.key)).join(" ");
  if (/colombage|house3|craft[34]|brick/.test(keys)) return "brick";
  if (/store3|stone/.test(keys)) return "stone";
  return /house2|store2|craft2|farm2|timber/.test(keys) ? "timber" : "wood";
}

/** Open ground of a court or a yard: bare, or with props of the yard kits on it. */
export const isYard = (t: LayoutTile): boolean => !t.solid && t.items.every((i) => i.key.includes("yard_"));
export const keyOf = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
/** What a tile shows, to tell whether it changes. */
export const lookOf = (t: LayoutTile): string => t.items.map((i) => `${i.key}:${i.up}:${i.ox}:${i.oy}`).join();
export const SIDES: readonly [number, number][] = ESWN;

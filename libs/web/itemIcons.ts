/// <reference lib="dom" />
/**
 * The icons of the game's items, for the game and its editor: small realistic pictures (itemIconsData.ts).
 * One colour per resource, the same for its counter and for what a porter carries.
 */
import { ITEM_PICTURES } from "./itemIconsData.ts";

/** The colour of each item. An item not listed gets one made from its name (`colorOf`). */
export const COLORS: Record<string, string> = {
  wood: "#B0804F", stone: "#A9A79C", fiber: "#C9AE62", rope: "#C6A06C", tablet: "#B5AA92", axe: "#C9C2B2",
  plank: "#CFA068", cutstone: "#BDB6A6", bark: "#B06F45", iron_ore: "#7F93A8", copper_ore: "#C9743F", coal: "#5A5860",
  iron_ingot: "#A4A9AE", copper_ingot: "#D98A55", clay: "#A9623F", brick: "#B85C40", flax: "#7F92CF", cloth: "#BFAE8A",
  resin: "#E2A33A", tar: "#4A4038", crystal: "#8FD8D0",
};

export function colorOf(id: string): string {
  if (COLORS[id]) return COLORS[id];
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 35% 58%)`;
}

/** Is there a painted picture for this id? */
export const hasPicture = (id: string): boolean => id in ITEM_PICTURES;

/** Items with no painted picture yet borrow a near one (see "Icônes à faire" in agents/lots/fabrications-objectifs.md). */
export const NEAR_PICTURE: Record<string, string> = {
  pickaxe: "axe", knife: "axe", torch: "wood", basket: "rope", peg: "wood", thatch: "fiber", bucket: "rope",
  pot: "clay", hinge: "nail", wheel: "plank", lamp: "resin",
  // the tools by age: the flint axe for now (agents/gp-specs/icones-outils.md)
  ...Object.fromEntries(["hammer", "shovel", "drill", "chainsaw", "jackhammer", "brushcutter",
    ...["iron", "bronze", "steel"].flatMap((m) => ["axe", "pickaxe", "sickle", "hammer", "shovel"].map((t) => `${m}_${t}`))].map((id) => [id, "axe"])),
};

let sack = "";
/** The icon of an item as an image address; an item with no picture yet gets a plain leather sack. */
export function iconUrl(id: string): string {
  if (ITEM_PICTURES[id]) return ITEM_PICTURES[id];
  const near = NEAR_PICTURE[id];
  if (near && ITEM_PICTURES[near]) return ITEM_PICTURES[near];
  if (sack) return sack;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const c = canvas.getContext("2d")!, g = c.createRadialGradient(38, 46, 4, 48, 58, 44);
  g.addColorStop(0, "#c4a071");
  g.addColorStop(1, "#5d432a");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(36, 28);
  c.bezierCurveTo(8, 52, 12, 86, 48, 86);
  c.bezierCurveTo(84, 86, 88, 52, 60, 28);
  c.lineTo(66, 14);
  c.lineTo(30, 14);
  c.closePath();
  c.fill();
  c.strokeStyle = "#3a2817";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(34, 28);
  c.lineTo(62, 28);
  c.stroke();
  return sack = canvas.toDataURL();
}

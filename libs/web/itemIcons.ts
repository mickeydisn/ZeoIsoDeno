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
  torch: "wood", basket: "rope", peg: "wood", thatch: "fiber", bucket: "rope",
  pot: "clay", hinge: "nail", wheel: "plank", lamp: "resin",
};

/** A drawn sign for each tool family with no picture yet (agents/gp-specs/icones-outils.md), tinted by its metal. */
const TOOL_SIGNS: Record<string, string> = {
  pickaxe: "M14 34Q48 6 82 34L76 40Q48 22 20 40ZM44 26h9v58h-9z",
  knife: "M62 10Q74 34 54 58L40 48ZM38 50l15 11-17 24-12-8z",
  hammer: "M22 16h52v24H22zM43 40h10v46H43z",
  shovel: "M34 50h28v18Q48 94 34 68zM44 10h8v40h-8zM36 10h24v7H36z",
  sickle: "M30 66Q10 14 62 14Q84 18 84 42Q68 24 50 28Q28 36 42 62L32 86l-10-5z",
  drill: "M16 24h44v26H16zM60 30l26 7-26 7zM28 50h16v34H28z",
  chainsaw: "M10 34h34v30H10zM44 40h42v16H44zM18 34v-14h22v14",
  jackhammer: "M30 12h36v10H30zM38 22h20v40H38zM44 62h8v26h-8z",
  brushcutter: "M14 14l8-6 50 62-8 6zM60 74a16 16 0 1 0 32 0a16 16 0 1 0-32 0",
};
const METALS: Record<string, string> = { iron: "#b9c0c8", bronze: "#d08a45", steel: "#8fd0ea" };

function toolSign(id: string): string {
  const [a, b] = id.split("_"), shape = TOOL_SIGNS[b ?? a];
  if (!shape) return "";
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="${shape}" fill="${METALS[a] ?? "#cbb893"}" stroke="#20160c" stroke-width="3"/></svg>`)}`;
}

let sack = "";
/** The icon of an item as an image address; an item with no picture yet gets a plain leather sack. */
export function iconUrl(id: string): string {
  if (ITEM_PICTURES[id]) return ITEM_PICTURES[id];
  const near = NEAR_PICTURE[id];
  if (near && ITEM_PICTURES[near]) return ITEM_PICTURES[near];
  const sign = toolSign(id);
  if (sign) return sign;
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

/// <reference lib="dom" />
/**
 * Les icônes des objets, dessinées par le code (aucun fichier image).
 * COPIE de apps/game-world3d/web/game/icons.ts : une app n'a pas le droit d'importer une autre app
 * (règle R4 de la structure). Si le jeu dessine un nouvel objet, copier sa forme ici (ou déplacer le
 * fichier dans libs/web, et les deux apps l'importeront).
 */

/** The colour of each item. An item not listed gets a colour made from its name (see `colorOf`). */
export const COLORS: Record<string, string> = {
  wood: "#C9772B",
  stone: "#9FB2C2",
  fiber: "#E6D36A",
  rope: "#E8B98A",
  tablet: "#5FB8E8",
  axe: "#E8E6E1",
};

/** A colour for every item: the fixed one, else a hue taken from the id (the same each time). */
export function colorOf(id: string): string {
  if (COLORS[id]) return COLORS[id];
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 62%)`;
}

type Ctx = CanvasRenderingContext2D;

const SHAPES: Record<string, (c: Ctx, col: string) => void> = {
  // two logs, the cut end with its rings
  wood(c, col) {
    for (const [y, tilt] of [[16, 0], [31, 0]]) {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(6, y - 6 + tilt, 32, 12, 6);
      c.fill();
      c.fillStyle = "#f1d3a3";
      c.beginPath();
      c.ellipse(35, y + tilt, 5, 6, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#8a5a28";
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(35, y + tilt, 2.4, 3, 0, 0, Math.PI * 2);
      c.stroke();
    }
  },
  // a faceted stone
  stone(c, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(8, 34);
    c.lineTo(13, 17);
    c.lineTo(26, 8);
    c.lineTo(39, 16);
    c.lineTo(41, 33);
    c.lineTo(26, 40);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,.28)";
    c.beginPath();
    c.moveTo(13, 17);
    c.lineTo(26, 8);
    c.lineTo(28, 24);
    c.lineTo(15, 30);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(0,0,0,.22)";
    c.beginPath();
    c.moveTo(28, 24);
    c.lineTo(39, 16);
    c.lineTo(41, 33);
    c.lineTo(26, 40);
    c.closePath();
    c.fill();
  },
  // three curved blades of grass
  fiber(c, col) {
    c.strokeStyle = col;
    c.lineCap = "round";
    c.lineWidth = 5;
    for (const [x, lean] of [[15, -7], [24, 0], [33, 8]]) {
      c.beginPath();
      c.moveTo(x, 40);
      c.quadraticCurveTo(x, 24, x + lean, 8);
      c.stroke();
    }
  },
  // a coil of rope
  rope(c, col) {
    c.strokeStyle = col;
    c.lineCap = "round";
    c.lineWidth = 4.5;
    for (const r of [15, 9, 3.5]) {
      c.beginPath();
      c.arc(24, 24, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(38, 30);
    c.quadraticCurveTo(44, 38, 36, 42);
    c.stroke();
  },
  // an engraved slab
  tablet(c, col) {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(10, 7, 28, 34, 5);
    c.fill();
    c.strokeStyle = "rgba(10,40,55,.65)";
    c.lineWidth = 2.5;
    c.lineCap = "round";
    for (const y of [16, 24, 32]) {
      c.beginPath();
      c.moveTo(16, y);
      c.lineTo(32, y);
      c.stroke();
    }
  },
  // a flint axe: a handle and a chipped head
  axe(c, col) {
    c.strokeStyle = "#a9753a";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(12, 41);
    c.lineTo(32, 11);
    c.stroke();
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(25, 8);
    c.lineTo(40, 6);
    c.lineTo(43, 17);
    c.lineTo(35, 22);
    c.lineTo(29, 17);
    c.closePath();
    c.fill();
  },
};

const cache = new Map<string, string>();

/** The icon of an item as an image address, drawn on first use. An item with no shape gets a round token. */
export function iconUrl(id: string): string {
  const known = cache.get(id);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const c = canvas.getContext("2d")!;
  const col = colorOf(id);
  const draw = SHAPES[id];
  if (draw) draw(c, col);
  else {
    c.fillStyle = col;
    c.beginPath();
    c.arc(24, 24, 15, 0, Math.PI * 2);
    c.fill();
  }
  const url = canvas.toDataURL();
  cache.set(id, url);
  return url;
}

/** Une image d'icône (carrée) à mettre à côté d'un nom. */
export function iconImg(id: string, size = 28): HTMLImageElement {
  const img = document.createElement("img");
  img.src = iconUrl(id);
  img.width = img.height = size;
  img.alt = "";
  img.className = "item-icon";
  return img;
}

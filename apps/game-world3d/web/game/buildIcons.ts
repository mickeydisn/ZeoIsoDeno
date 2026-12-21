/// <reference lib="dom" />
/**
 * Les icônes des bâtiments (barre rapide, menu de construction) : un dessin simple par sorte, tracé par le code.
 * Aucun rond. Les postes montrent l'objet qu'ils ramassent.
 */
import type { BuildDef } from "@iso-engine/game/types.ts";
import { iconUrl } from "./icons.ts";

type Ctx = CanvasRenderingContext2D;
const INK = "#2a2118";

/** Les dessins, par rôle. */
const DRAW: Record<string, (c: Ctx) => void> = {
  // une dalle plate
  table(c) {
    c.fillStyle = "#b9b2a4";
    c.fillRect(5, 22, 38, 14);
    c.fillStyle = "#d8d2c4";
    c.fillRect(5, 16, 38, 8);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.strokeRect(5, 16, 38, 20);
  },
  // un feu : trois bûches et une flamme
  fire(c) {
    c.fillStyle = "#8a5a28";
    c.fillRect(6, 36, 36, 6);
    c.fillStyle = "#F2A33A";
    c.beginPath();
    c.moveTo(24, 4);
    c.lineTo(36, 30);
    c.lineTo(12, 30);
    c.closePath();
    c.fill();
    c.fillStyle = "#ffd36b";
    c.beginPath();
    c.moveTo(24, 16);
    c.lineTo(30, 30);
    c.lineTo(18, 30);
    c.closePath();
    c.fill();
  },
  // une hutte : un toit pointu et un mur
  home(c) {
    c.fillStyle = "#c9a36b";
    c.fillRect(10, 26, 28, 16);
    c.fillStyle = "#8a5a28";
    c.beginPath();
    c.moveTo(24, 5);
    c.lineTo(44, 28);
    c.lineTo(4, 28);
    c.closePath();
    c.fill();
    c.fillStyle = INK;
    c.fillRect(21, 32, 7, 10);
  },
  // un tas de bois
  depot(c) {
    c.fillStyle = "#C9772B";
    for (const [x, y] of [[6, 30], [24, 30], [15, 18]]) c.fillRect(x, y, 18, 10);
    c.fillStyle = "#f1d3a3";
    for (const [x, y] of [[6, 30], [24, 30], [15, 18]]) c.fillRect(x, y, 4, 10);
  },
  // un totem : trois blocs empilés
  totem(c) {
    c.fillStyle = "#8a5a28";
    c.fillRect(14, 4, 20, 38);
    c.fillStyle = "#F2A33A";
    c.fillRect(14, 10, 20, 6);
    c.fillStyle = "#5FB8E8";
    c.fillRect(14, 22, 20, 6);
    c.fillStyle = INK;
    c.fillRect(19, 12, 4, 2);
    c.fillRect(26, 12, 4, 2);
  },
};
DRAW.house = DRAW.home;

const cache = new Map<string, string>();

/** L'icône d'un bâtiment des règles, ou du sentier (`def` = "path"), en adresse d'image. */
export function buildIconUrl(def: BuildDef | "path"): string {
  const key = def === "path" ? "path" : def.id;
  const known = cache.get(key);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const c = canvas.getContext("2d")!;
  if (def === "path") {
    // une bande de terre battue
    c.fillStyle = "#9a7a52";
    c.beginPath();
    c.moveTo(4, 36);
    c.lineTo(18, 12);
    c.lineTo(32, 12);
    c.lineTo(44, 36);
    c.closePath();
    c.fill();
    c.fillStyle = "#c2a478";
    c.fillRect(22, 16, 4, 6);
    c.fillRect(21, 28, 6, 6);
  } else if (def.extractor || def.workshop) {
    // un poste : un piquet et l'objet qu'il ramasse
    c.fillStyle = "#8a5a28";
    c.fillRect(8, 6, 5, 38);
    c.fillStyle = "#e8e1cf";
    c.fillRect(13, 6, 24, 14);
    const item = def.extractor?.item ?? def.workshop?.out[0]?.id;
    if (item) {
      const img = new Image();
      img.onload = () => {
        c.drawImage(img, 18, 18, 28, 28);
        cache.set(key, canvas.toDataURL());
      };
      img.src = iconUrl(item);
    }
  } else (DRAW[def.role] ?? DRAW.table)(c);
  const url = canvas.toDataURL();
  cache.set(key, url);
  return url;
}

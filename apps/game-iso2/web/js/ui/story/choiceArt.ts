/// <reference lib="dom" />
/** One small drawing for each bonus a monument offers, and the way to the window that offers them. */
import { h } from "../../../../../../libs/web/dom.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";

const rect = (x: number, y: number, w: number, hh: number, fill: string, r = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${r}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, color: string, w = 3) => `<path d="${d}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const man = (x: number, y: number, body: string) => dot(x, y, 4.5, "#ffd9a8") + path(`M${x - 7} ${y + 17}c0-8 3-11 7-11s7 3 7 11z`, body);
const WOOD = "#a9713f", DARK = "#7c4f2a", LIGHT = "#e8c07a", STEEL = "#c9d2da", GOLD = "#ffc94a", GREEN = "#8fe08a", BLUE = "#6aa7e8", RED = "#e0705a";

const ART: Record<string, string> = {
  accueil: path("M4 24 19 10l15 14z", RED) + rect(8, 24, 22, 18, LIGHT) + rect(15, 30, 8, 12, DARK) + man(39, 24, BLUE),
  cueillette: path("M10 30h28l-4 14H14z", WOOD) + line("M15 30c0-12 18-12 18 0", DARK) + dot(18, 27, 5, RED) + dot(27, 25, 5, GOLD) + dot(33, 28, 4, RED) + path("M24 20c2-8 10-9 13-7-1 6-7 9-13 7z", GREEN),
  table: `<ellipse cx="24" cy="30" rx="20" ry="8" fill="${WOOD}"/>` + rect(8, 32, 4, 12, DARK) + rect(36, 32, 4, 12, DARK) + path("M14 27a10 8 0 0 1 20 0z", LIGHT) + line("M19 15q3-4 0-8M25 15q3-4 0-8M31 15q3-4 0-8", "#fff", 2),
  etabli: rect(5, 26, 38, 6, WOOD, 2) + line("M9 34v10M39 34v10", DARK, 5) + rect(20, 6, 16, 8, STEEL, 2) + rect(25, 12, 4, 15, "#d9a066"),
  matin: dot(36, 14, 8, GOLD) + line("M36 2v3M47 14h-3M44 6l-2 2", GOLD, 2) + path("M8 36c4-4 3-18 14-18s10 14 14 18z", "#d9a441") + rect(6, 36, 32, 4, DARK) + dot(22, 43, 3.5, DARK) + rect(19, 12, 6, 7, DARK),
  chemins: path("M12 24c3-3 2-14 10-14s7 11 10 14z", "#d9a441") + rect(10, 24, 24, 3, DARK) + dot(22, 30, 3, DARK) + line("M6 45C18 34 30 46 43 33", LIGHT, 5) + line("M36 32h8v8", LIGHT, 3),
  etoiles: path("M6 30 30 14l6 9-24 16z", STEEL) + rect(31, 9, 9, 15, BLUE, 3) + line("M20 36l-6 10M22 36l6 10", DARK) + path("m10 4 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z", GOLD),
  mesures: path("M5 42V8l34 34zM12 35h11L12 24z", GOLD) + rect(30, 12, 14, 9, RED) + rect(30, 23, 14, 9, "#c25a46"),
  familles: path("M24 4c8 8 6 11 2 15-5-1-8-6-2-15z", GOLD) + rect(17, 18, 14, 5, DARK) + man(12, 27, RED) + man(36, 27, GREEN) + man(24, 29, BLUE),
  porteurs: man(17, 16, BLUE) + rect(23, 14, 19, 17, WOOD, 2) + line("M23 22h19M32 14v17", DARK, 2) + line("M13 34l-5 11M21 34l5 11", DARK, 4),
  courant: path("M27 3 10 28h11l-3 17 20-27H27z", GOLD) + dot(7, 10, 4, BLUE) + dot(42, 38, 4, BLUE) + line("M7 10l10 8M42 38l-12-8", BLUE, 2),
  calcul: path("M18 6h12v3h-2v11l11 19q2 5-4 5H13q-6 0-4-5l11-19V9h-2z", STEEL) + path("M16 30h16l6 11H10z", GREEN) + dot(22, 36, 2, "#fff") + dot(29, 33, 1.5, "#fff") + line("M36 8h8M40 4v8", GOLD),
};

export function choiceArt(id: string): HTMLElement {
  const el = h("i", { class: "ui-ico choice-art" });
  el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ART[id] ?? path("m24 5 5 13 14 1-11 9 4 14-12-8-12 8 4-14L5 19l14-1z", GOLD)}</svg>`;
  return el;
}

/** Opens the window of the two bonuses (choiceWindow.ts), of this monument or of the first that waits. */
export const showChoice = (build?: string): void => emit("zeoiso-choice", build);

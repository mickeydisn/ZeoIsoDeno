/**
 * One picture and one colour for each thing found in several games: on the ground in cubes, on the screen and in the
 * documentation as a drawing. The name is the identity: a thing of that name looks like this everywhere. Seven by seven.
 */
import { facing } from "./facing.ts";

export interface Sign { color: string; rows: readonly string[] }
const sign = (color: string, ...rows: string[]): Sign => ({ color, rows });

export const SIGNS: Record<string, Sign> = {
  "Bottes légères": sign("#ffe14d", "..###..", "..###..", "..###..", "..####.", "..#####", "#######", "#######"),
  "Cœur": sign("#ff4d63", ".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."),
  "Sablier": sign("#ffb04a", "#######", ".#...#.", "..#.#..", "...#...", "..###..", ".#####.", "#######"),
  "Intouchable": sign("#ff9a4d", "#######", "#######", "##...##", "#######", ".#####.", "..###..", "...#..."),
  "Gel": sign("#9fe8ff", "#..#..#", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "#..#..#"),
  "Points doubles": sign("#ffd23c", ".....##", "#.#...#", ".#...#.", "#.#.#..", "....##.", ".......", "......."),
  "Aimant": sign("#9dff8a", "##...##", "##...##", ".......", "##...##", "##...##", "#######", ".#####."),
  "Leurre": sign("#ff8ac6", "..###..", "..###..", "...#...", ".#####.", "#..#..#", "..#.#..", ".##.##."),
  "Brouilleur": sign("#b06cff", "....##.", "...##..", "..##...", ".#####.", "...##..", "..##...", ".##...."),
  "Pot fumigène": sign("#aab4c4", "..##...", ".####..", ".#####.", "#######", "...#...", "..###..", "..###.."),
  "Dos solide": sign("#b98d4e", "#######", "#..#..#", "#..#..#", "#######", "#..#..#", "#..#..#", "#######"),
  "Manteau gris": sign("#c9ced6", "..###..", ".#####.", ".#...#.", "..###..", ".#####.", "#######", "#######"),
  "Pas feutrés": sign("#5ab4ff", ".##....", ".##....", "..#....", "....##.", "....##.", ".....#.", "......."),
  "Seconde chance": sign("#7dff9a", "..###..", "..###..", "#######", "#######", "#######", "..###..", "..###.."),
};
const NS = "http://www.w3.org/2000/svg";

/** The picture for the screen; null: a thing of one game only, which has its own. */
export function signEl(name: string): HTMLElement | null {
  const s = SIGNS[name];
  if (!s) return null;
  const el = document.createElement("i"), svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  el.className = "sign7", el.setAttribute("aria-hidden", "true"), el.style.color = s.color;
  svg.setAttribute("viewBox", "0 0 7 7"), svg.setAttribute("fill", "currentColor");
  path.setAttribute("d", s.rows.flatMap((row, j) => [...row].map((on, i) => on === "#" ? `M${i} ${j}h1v1h-1z` : "")).join(""));
  svg.append(path), el.append(svg);
  return el;
}

/** The picture in cubes, its foot at `z`, turned to who looks, swaying. `put`: one cube of side `size`. */
export function raise(s: { rows: readonly string[] }, x: number, y: number, z: number, time: number, put: (x: number, y: number, z: number, size: number, turn: number) => void, cell = 0.095): void {
  const turn = Math.atan2(facing.y, facing.x) + Math.sin(time * 1.6) * 0.4, c = Math.cos(turn), n = Math.sin(turn), up = z + 0.5 + 0.07 * Math.sin(time * 3);
  s.rows.forEach((row, j) => [...row].forEach((on, i) => on === "#" && put(x + c * (i - 3) * cell, y + n * (i - 3) * cell, up + (6 - j) * cell, cell, turn)));
}

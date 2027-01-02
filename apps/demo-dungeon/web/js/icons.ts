/// <reference lib="dom" />
/** The small pictures of the choices, in blocks as the ground of the game is: how steep, how large, when, how hard. */
import { h } from "../../../../libs/web/dom.ts";

const GRASS = ["#8fd36b", "#5f9f49", "#467a38"], ROCK = ["#d9c7a0", "#a58d66", "#7d6849"], SNOW = ["#ffffff", "#bcc8d6", "#8f9cb0"];
/** A block of `s` px at the tile x, y, from the ground up to `z` px: its top, its left and its right side. */
function block(x: number, y: number, z: number, s: number, [top, left, right]: string[]): string {
  const u = (x - y) * s, v = (x + y) * s / 2, d = 5, at = (...p: number[][]) => p.map(([a, b]) => `${a},${b}`).join(" ");
  const face = (fill: string, ...p: number[][]) => `<polygon points="${at(...p)}" fill="${fill}"/>`;
  return face(left, [u - s, v - z + s / 2], [u, v - z + s], [u, v + s + d], [u - s, v + s / 2 + d]) + face(right, [u + s, v - z + s / 2], [u, v - z + s], [u, v + s + d], [u + s, v + s / 2 + d]) + face(top, [u, v - z], [u + s, v - z + s / 2], [u, v - z + s], [u - s, v - z + s / 2]);
}
/** Blocks of these heights, row by row from the back, in the middle of the picture. */
function ground(rows: number[][], s: number, look = (_z: number) => GRASS): string {
  const n = rows.length, high = Math.max(...rows.flat());
  return `<g transform="translate(32 ${(44 - n * s - 5 + high) / 2})">${rows.map((r, y) => r.map((z, x) => block(x, y, z, s, look(z))).join("")).join("")}</g>`;
}
const steep = (z: number) => z > 16 ? SNOW : z > 7 ? ROCK : GRASS;
const skull = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-11C-7-11-11-6.500-11-1c0 3.500 1.700 6 4 7.500V11H7V6.500C9.300 5 11 2.500 11-1 11-6.500 7-11 0-11z" fill="#f2ead8"/><path d="M-3 11V8M0 11V8M3 11V8" stroke="#3a2f2a" stroke-width="1.400"/><circle cx="-4.500" cy="-.5" r="3" fill="#3a2f2a"/><circle cx="4.500" cy="-.5" r="3" fill="#3a2f2a"/><path d="M0 2.500l1.600 3h-3.200z" fill="#3a2f2a"/></g>`;

const PICTURES: Record<string, string> = {
  flat: ground([[0, 0, 0], [0, 0, 0], [0, 0, 0]], 9),
  rough: ground([[9, 9, 5], [9, 5, 0], [5, 0, 0]], 9, steep),
  steep: ground([[22, 13, 6], [13, 9, 0], [6, 0, 0]], 8, steep),
  small: ground([[0]], 11),
  medium: ground([[0, 0], [0, 0]], 11),
  large: ground([[0, 0, 0], [0, 0, 0], [0, 0, 0]], 10),
  day: `<g stroke="#ffb02e" stroke-width="3.500" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${(32 + c * 15).toFixed(1)} ${(22 + s * 15).toFixed(1)}L${(32 + c * 19).toFixed(1)} ${(22 + s * 19).toFixed(1)}"/>`; }).join("")}</g><circle cx="32" cy="22" r="10.500" fill="#ffd84a"/>`,
  night: `<path d="M37 5a17 17 0 1 0 12 26A15 15 0 0 1 37 5z" fill="#c9d6ff"/><path d="M49 9l1.500 3.500L54 14l-3.500 1.500L49 19l-1.500-3.500L44 14l3.500-1.500z" fill="#fff"/>`,
  easy: skull(32, 22, 1.15),
  normal: skull(21, 22, 1) + skull(43, 22, 1),
  hard: skull(14, 24, 0.85) + skull(50, 24, 0.85) + skull(32, 20, 1.1),
};
/** The picture of one choice, by its id. */
export const picture = (id: string): HTMLElement =>
  h("img", { class: "pic", alt: "", draggable: false, src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 44">${PICTURES[id]}</svg>`)}` });

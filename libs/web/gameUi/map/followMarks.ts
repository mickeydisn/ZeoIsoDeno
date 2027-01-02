/// <reference lib="dom" />
/** The marks drawn over the map that follows the player: himself, the camp, the target, people, the frame of the screen. Px, from the middle. */
import type { Point } from "@iso-engine/game/types.ts";
import { onEdge } from "./followMath.ts";
import type { ThingKind } from "./mapThings.ts";

type Ctx = CanvasRenderingContext2D;
export const CAMP = "#ffffff", TARGET = "#ffc94a", INK = "#26262b";

function shape(g: Ctx, points: number[][], color: string, line = 1.6): void {
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.lineJoin = "round";
  g.lineWidth = line * 2;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

export function drawDots(g: Ctx, points: Iterable<Point>, r: number, color: string): void {
  g.beginPath();
  for (const { x, y } of points) g.moveTo(x + r, y), g.arc(x, y, r, 0, 2 * Math.PI);
  g.lineWidth = 2;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

/** `look`: the way he goes, on the map. */
export function drawPlayer(g: Ctx, at: Point, look: number): void {
  g.save();
  g.translate(at.x, at.y);
  g.rotate(look);
  shape(g, [[10, 0], [-6.5, 7], [-3, 0], [-6.5, -7]], "#ff5a3c", 1.8);
  g.restore();
}

const HOUSE = [[0, -7], [7, 0], [5, 0], [5, 6], [-5, 6], [-5, 0], [-7, 0]];
const round = (n: number, r: number) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * 2 * Math.PI) * r, -Math.cos(i / n * 2 * Math.PI) * r]);
/** The sign of each kind of place: a shape as well as a colour. */
const SHAPES: Record<ThingKind | "target" | "cross", number[][]> = {
  camp: HOUSE,
  target: [[0, 7], [-5.5, -1], [-3.5, -6], [3.5, -6], [5.5, -1]],
  part: [[-5, -5], [5, -5], [5, 5], [-5, 5]],
  ruin: round(3, 7),
  cave: round(4, 7),
  village: round(16, 5.5),
  outpost: round(6, 7),
  town: round(5, 7),
  train: [[-7, -3], [7, -3], [7, 3], [-7, 3]],
  cross: [[-2, -7], [2, -7], [2, -2], [7, -2], [7, 2], [2, 2], [2, 7], [-2, 7], [-2, 2], [-7, 2], [-7, -2], [-2, -2]],
};
/** The people of the second towns, drawn as dots. */
export const TOWN_FOLK = "#ffe9a8";
export type SignKind = keyof typeof SHAPES;

/** A canvas knows no variable of the theme: read here. */
const paint = (color: string): string => !color.startsWith("var(") ? color
  : globalThis.getComputedStyle?.(document.documentElement).getPropertyValue(color.slice(4, -1)).trim() || CAMP;

export function drawSign(g: Ctx, kind: SignKind, at: Point, color: string, size = 1): void {
  g.save();
  g.translate(at.x, at.y);
  g.scale(size, size);
  shape(g, SHAPES[kind], paint(color));
  g.restore();
}

/** A name with a dark edge; gives half of its width. `only`: measured, not drawn. */
export function drawName(g: Ctx, text: string, x: number, y: number, only = false, color = "#fff", size = 14): number {
  g.font = `700 ${size}px "Segoe UI Variable Display", "Segoe UI", sans-serif`;
  if (!only) {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(20, 20, 22, .85)";
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
  return g.measureText(text).width / 2;
}

/** A sign alone, for a legend. */
export function signPicture(kind: SignKind, color: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = canvas.height = 40;

  g.scale(2, 2);
  drawSign(g, kind, { x: 10, y: 10 }, color);
  return canvas;
}
/** A place: its sign where it is, or an arrow on the edge towards it. */
export function drawPlace(g: Ctx, kind: "camp" | "target", p: Point, w: number, h: number): void {
  const edge = onEdge(p, w, h, 15), at = edge ?? p;
  g.save();
  g.translate(at.x, at.y);
  if (edge) {
    g.save();
    g.rotate(edge.angle);
    shape(g, [[13, 0], [7.5, 5.5], [7.5, -5.5]], kind === "camp" ? CAMP : TARGET);
    g.restore();
    g.scale(0.72, 0.72);
  }
  shape(g, SHAPES[kind], kind === "camp" ? CAMP : TARGET);
  g.restore();
}

export function drawFrame(g: Ctx, corners: Point[]): void {
  g.beginPath();
  corners.forEach(({ x, y }, i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.lineWidth = 1.5;
  g.strokeStyle = "rgba(255, 255, 255, .8)";
  g.stroke();
}

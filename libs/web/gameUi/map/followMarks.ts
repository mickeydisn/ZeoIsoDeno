/// <reference lib="dom" />
/** The marks drawn over the map that follows the player: himself, the camp, the target, people, the frame of the screen. Px, from the middle. */
import type { Point } from "@iso-engine/game/types.ts";
import { onEdge } from "./followMath.ts";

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

const SIGNS = {
  camp: (g: Ctx) => shape(g, [[0, -7], [7, 0], [5, 0], [5, 6], [-5, 6], [-5, 0], [-7, 0]], CAMP),
  target: (g: Ctx) => shape(g, [[0, 7], [-5.5, -1], [-3.5, -6], [3.5, -6], [5.5, -1]], TARGET),
};
/** A place: its sign where it is, or an arrow on the edge towards it. */
export function drawPlace(g: Ctx, kind: keyof typeof SIGNS, p: Point, w: number, h: number): void {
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
  SIGNS[kind](g);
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

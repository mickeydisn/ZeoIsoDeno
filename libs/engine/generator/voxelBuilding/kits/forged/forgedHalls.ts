/**
 * The back halls of the worked workshops, one look per age so that they are told apart:
 * brick and wood (ages 5 and 6), sheet metal (age 8), concrete and glass (age 9).
 * Frame: x east, y south (the front), z up. (x, y) is the middle of the hall.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { block, courses, glowWindow, rivets, streaks } from "./forgedParts.ts";
import { box, cyl } from "../drawing/hameauOutils.ts";

/** Brick walls on a stone base, a sloping roof of boards falling to the south, a lit window. */
export function brickHall(x: number, y: number, w: number, d: number, h: number, seed: number, accent: string): Primitive[] {
  const front = y + d / 2;
  // painted gable copings and ridge above the boards: the accent of the building, read from above
  const gables = [-1, 1].flatMap((s) => [0, 1, 2].flatMap((i) => block(accent, 0.15, (d / 3) * 1.02, 0.18, x + s * (w / 2 + 0.03), y - d / 2 + (d / 3) * (i + 0.5), h + 0.46 - i * 0.11)));
  return [
    ...gables, box(accent, w + 0.1, 0.11, 0.08, x, y - d / 2, h + 0.6),
    ...block("wStoneB", w + 0.08, d + 0.08, 0.14, x, y, 0.06, "wStoneHi"), ...block("wBrick", w, d, h, x, y, 0.2),
    ...[-1, 1].map((s) => box("wBrickB", 0.12, 0.06, h, x + s * (w / 2 - 0.06), front + 0.02, 0.2)),
    ...glowWindow(x - w * 0.22, front + 0.02, 0.34, w * 0.2, h * 0.45, 2),
    box("wTar", w * 0.2, 0.03, h * 0.72, x + w * 0.22, front + 0.015, 0.2),
    ...courses(x, w + 0.1, y - d / 2, h + 0.56, front + 0.08, h + 0.22, 4, ["wShingle", "wShingleB", "wShingleHi"], seed, 5),
  ];
}

/** A hall of ribbed sheet metal, patched and rusting, with a row of white insulators on its ridge. */
export function sheetHall(x: number, y: number, w: number, d: number, h: number, seed: number): Primitive[] {
  const front = y + d / 2, n = Math.round(w / 0.2), out: Primitive[] = [...block("wConcB", w + 0.08, d + 0.08, 0.14, x, y, 0.06), ...block("wPlateB", w, d, h, x, y, 0.2)];
  const tilt = -Math.atan2(0.3, d), long = Math.hypot(d + 0.14, 0.3);
  for (let i = 0; i < n; i++) {
    const at = x - w / 2 + (w * (i + 0.5)) / n;
    out.push(box((i * 5 + seed) % 7 === 0 ? "wRust" : i % 2 ? "wPlate" : "wPlateHi", w / n - 0.015, long, 0.05 + (i % 2) * 0.03, at, y + 0.04, h + 0.3, 0, tilt));
  }
  out.push(...streaks(x - w / 2, x + w / 2, front, h + 0.18, 7, h * 0.7, seed), ...glowWindow(x - w * 0.2, front + 0.02, 0.32, w * 0.28, h * 0.4, 3));
  for (let i = 0; i < 4; i++) {
    const at = x - w * 0.36 + w * 0.24 * i;
    out.push(rod([at, y - d / 2 + 0.06, h + 0.42], [at, y - d / 2 + 0.06, h + 0.66], 0.025, 0.02, "wIron", 5), cyl("wIns", 0.065, 0.07, at, y - d / 2 + 0.06, h + 0.62, 7, 0.04), cyl("wIns", 0.05, 0.06, at, y - d / 2 + 0.06, h + 0.69, 7, 0.02));
  }
  return out;
}

/** A concrete hall: pale pillars, a flat rim, a band of glass lit at work, a band of paint in the building's accent. */
export function concreteHall(x: number, y: number, w: number, d: number, h: number, accent: string): Primitive[] {
  const front = y + d / 2, n = Math.round(w / 0.45), out: Primitive[] = [...block("wConc", w, d, h, x, y, 0.06, "wConcHi"), ...block(accent === "wPaint" ? accent : "wConcB", w - 0.14, d - 0.14, 0.05, x, y, h + 0.06)];
  out.push(box(accent, w + 0.02, 0.04, 0.13, x, front, h - 0.14), box(accent, 0.04, d, 0.13, x - w / 2, y, h - 0.14), box(accent, 0.04, d, 0.13, x + w / 2, y, h - 0.14));
  out.push(...glowWindow(x, front + 0.02, 0.28, w - 0.34, h * 0.36, Math.max(2, n), "wConcHi"));
  for (let i = 0; i <= n; i++) out.push(box("wConcHi", 0.07, 0.07, h, x - w / 2 + 0.03 + ((w - 0.06) * i) / n, front + 0.01, 0.06));
  out.push(...rivets([x - w / 2 + 0.2, front + 0.03, h - 0.08], [x + w / 2 - 0.2, front + 0.03, h - 0.08], n, 0.02));
  return out;
}

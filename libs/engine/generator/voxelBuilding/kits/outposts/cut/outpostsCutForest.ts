/**
 * The forest folk (age 2) as cut shapes: logs laid flat with pale cut ends,
 * steep roofs of mossy shakes, crossed barge boards, red doors, antlers. The trappers' longhouse, the resin house (stone
 * footing, dark shakes, amber) and the sawyers' hall (light shakes, sawn timber). Each has a house alone, ends, rows,
 * bends and Ts, a wing end and two different annexes (cutKit.ts, the shell in outpostsCutShell.ts). Fronts to -y. Pure.
 */
import { box, cyl, rock, rod, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dot, F, face, H, type P, pennant, pyramid, range, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

const rng = () => 0.5;
/** A log from a to b, its cut ends pale. */
function log(a: Vec3, b: Vec3, r: number, role = "log"): P {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => v / l);
  const end = (p: Vec3, s: number) => rod(p, [p[0] + u[0] * 0.014 * s, p[1] + u[1] * 0.014 * s, p[2] + u[2] * 0.014 * s], r * 0.78, r * 0.78, "cut", 8);
  return [rod(a, b, r, r, role, 8), end(a, -1), end(b, 1)];
}
/** Split logs stacked against a wall, their ends outward. */
const woodpile = (x: number, y: number, rows: number, n: number, r = 0.07, deep = 0.2): P =>
  range(rows).flatMap((j) => range(n - (j % 2)).flatMap((i) => log([x + (i - (n - (j % 2) - 1) / 2) * r * 2, y + deep / 2, r + j * r * 1.75], [x + (i - (n - (j % 2) - 1) / 2) * r * 2, y - deep / 2, r + j * r * 1.75], r, (i + j) % 2 ? "log" : "logB")));
const barrel = (x: number, y: number, z: number, k = 1, top = "amber"): P => [cyl("log", 0.12 * k, 0.28 * k, x, y, z, 11, 0.11 * k), cyl("iron", 0.127 * k, 0.025, x, y, z + 0.06 * k, 11), cyl("iron", 0.122 * k, 0.025, x, y, z + 0.2 * k, 11), cyl(top, 0.09 * k, 0.018, x, y, z + 0.28 * k, 11)];
const bucket = (x: number, y: number, z: number, k = 1, full = "amber"): P => [cyl("logB", 0.085 * k, 0.16 * k, x, y, z, 10, 0.11 * k), cyl("iron", 0.112 * k, 0.022, x, y, z + 0.12 * k, 10), cyl(full, 0.095 * k, 0.02, x, y, z + 0.155 * k, 10)];
/** A pair of antlers on their board. */
const antlers = (x: number, y: number, z: number, k = 1): P => [box("logD", 0.12 * k, 0.03, 0.12 * k, x, y, z - 0.06 * k), ...[-1, 1].flatMap((s) => [rod([x, y - 0.02, z], [x + s * 0.2 * k, y - 0.04, z + 0.16 * k], 0.022 * k, 0.014 * k, "cut", 5), rod([x + s * 0.11 * k, y - 0.03, z + 0.09 * k], [x + s * 0.11 * k, y - 0.04, z + 0.2 * k], 0.015 * k, 0.012 * k, "cut", 5), rod([x + s * 0.2 * k, y - 0.04, z + 0.16 * k], [x + s * 0.24 * k, y - 0.04, z + 0.26 * k], 0.014 * k, 0.01 * k, "cut", 5)])];
const lantern = (x: number, y: number, z: number): P => [box("flameB", 0.08, 0.08, 0.11, x, y, z), box("logD", 0.13, 0.13, 0.03, x, y, z + 0.11)];
/** The red door of the forest under its little roof of shakes. */
function door(x: number, wide: number, tall: number, roof = "shakeB"): P {
  const z = tall + 0.1;
  return [box("cut", wide + 0.14, 0.07, tall + 0.08, x, F, 0), box("red", wide, 0.05, tall, x, F - 0.025, 0), ...[-0.25, 0, 0.25].map((k) => box("logD", 0.012, 0.012, tall - 0.04, x + k * wide, F - 0.052, 0.02)),
    box("iron", wide - 0.08, 0.012, 0.03, x, F - 0.056, 0.16), box("iron", wide - 0.08, 0.012, 0.03, x, F - 0.056, tall - 0.17), dot("cut", x + wide / 4, F - 0.07, 0.34, 0.025), box("stone", wide + 0.2, 0.22, 0.05, x, F - 0.1, 0),
    ...face(roof, [[x - wide / 2 - 0.16, F, z + 0.16], [x + wide / 2 + 0.16, F, z + 0.16], [x + wide / 2 + 0.16, F - 0.26, z + 0.01], [x - wide / 2 - 0.16, F - 0.26, z + 0.01]], 0.05),
    rod([x - wide / 2 - 0.16, F - 0.27, z + 0.02], [x + wide / 2 + 0.16, F - 0.27, z + 0.02], 0.028, 0.028, "logD", 6), ...[-1, 1].map((k) => rod([x + k * (wide / 2 + 0.1), F - 0.02, z - 0.18], [x + k * (wide / 2 + 0.1), F - 0.22, z + 0.02], 0.022, 0.022, "logD", 5)), ...lantern(x + wide / 2 + 0.17, F - 0.06, tall - 0.24)];
}
/** A small window: pale frame, lit pane, red shutters. */
function window(x: number, z: number, w: number, h: number, shutter = "red"): P {
  return [box("cut", w + 0.09, 0.05, h + 0.09, x, F - 0.012, z - 0.045), box("flameB", w, 0.03, h, x, F - 0.032, z), box("logD", 0.026, 0.02, h, x, F - 0.05, z), box("logD", w, 0.02, 0.026, x, F - 0.05, z + h / 2),
    box("cutB", w + 0.17, 0.11, 0.035, x, F - 0.055, z - 0.075), ...[-1, 1].flatMap((k) => [box(shutter, 0.1, 0.03, h + 0.03, x + k * (w / 2 + 0.105), F - 0.02, z - 0.015), box("cut", 0.1, 0.012, 0.022, x + k * (w / 2 + 0.105), F - 0.038, z + h * 0.72)])];
}
/** A stretched pelt on its frame. */
const pelt = (x: number, z: number): P => [...[-1, 1].flatMap((k) => [rod([x + k * 0.22, F - 0.03, z - 0.24], [x + k * 0.22, F - 0.03, z + 0.24], 0.018, 0.018, "logD", 5), rod([x - 0.24, F - 0.03, z + k * 0.22], [x + 0.24, F - 0.03, z + k * 0.22], 0.018, 0.018, "logD", 5)]), box("cutB", 0.3, 0.02, 0.34, x, F - 0.04, z - 0.17), box("earth", 0.18, 0.012, 0.22, x, F - 0.052, z - 0.11)];

/** Courses of logs along a length of wall, a little proud of it. */
const courses = (mid: number, len: number, h: number): P => range(Math.ceil((h - 0.07) / 0.135)).map((k) => rod([mid - len / 2, F + 0.075, 0.07 + k * 0.135], [mid + len / 2, F + 0.075, 0.07 + k * 0.135], 0.074, 0.074, k % 2 ? "log" : "logB", 8));
/** The corner of a log wall: the logs of both sides crossing, their ends pale. */
const notched = (x: number, y: number, h: number): P => [box("logD", 0.17, 0.17, h, x, y, 0), ...range(Math.ceil((h - 0.07) / 0.135)).flatMap((k) => {
  const z = 0.07 + k * 0.135, sx = Math.sign(x), sy = Math.sign(y);
  return k % 2 ? log([x - sx * 0.14, y, z], [x + sx * 0.19, y, z], 0.074, "log") : log([x, y - sy * 0.14, z], [x, y + sy * 0.19, z], 0.074, "logB");
})];

/**
 * A gable of the forest, at y = -H: logs up to the slopes, a lit loft window, the barge boards crossing above the ridge.
 */
const gable = (rise: number, extra: (h: number, top: number) => P = () => []) => (h: number, top: number): P => {
  const R = 1.32, e = top - rise, out: P = [];
  for (let z = h + 0.08; z < top - 0.14; z += 0.135) {
    const u = Math.min(H, R * (top - z) / rise) - 0.08;
    if (u > 0.06) out.push(rod([-u, -H - 0.02, z], [u, -H - 0.02, z], 0.072, 0.072, Math.round((z - h) / 0.135) % 2 ? "log" : "logB", 8));
  }
  for (const s of [-1, 1]) out.push(rod([s * (R + 0.08), -R - 0.07, e - 0.05], [-s * 0.16, -R - 0.07, top + 0.24], 0.05, 0.044, "logD", 6));
  out.push(box("cut", 0.27, 0.05, 0.25, 0, -H - 0.09, h + 0.1), box("flameB", 0.18, 0.03, 0.17, 0, -H - 0.11, h + 0.14), box("logD", 0.022, 0.012, 0.17, 0, -H - 0.13, h + 0.14), ...extra(h, top));
  return out;
};

// ---------- the three shells ----------

const LONG: Style = {
  h: 0.82, wall: "logD", seam: "logD", base: "stone", post: "logD", roof: ["shake", "shake", "shakeB", "shakeC"], ridge: "logD", rise: 1.06, profile: "pitch",
  skin: courses, corner: notched,
  eye: gable(1.06, (h) => antlers(0, -H - 0.14, h + 0.5, 1.1)),
  dress: (look, mid, len) => {
    if (look === "door") return [...door(mid, 0.44, 0.6), ...antlers(mid, F - 0.3, 0.82, 0.7)];
    if (look === "win") return window(mid, 0.34, Math.min(0.3, len - 0.4), 0.25);
    if (look === "tech") return woodpile(mid, F - 0.11, 4, 5);
    return [...pelt(mid - 0.14, 0.43), ...barrel(mid + 0.26, F - 0.13, 0, 1, "cutB")];
  },
};

const RESIN: Style = {
  h: 0.88, wall: "logD", seam: "logD", base: "stoneB", post: "logD", roof: ["earthB", "logB", "earth", "logB"], ridge: "amber", rise: 0.92, profile: "pitch",
  skin: (mid, len, h) => [...courses(mid, len, h).slice(2), ...range(Math.max(1, Math.round(len / 0.25))).flatMap((i, _, all) => [0, 1].map((j) => box((i + j) % 2 ? "stone" : "stoneB", len / all.length - 0.025, 0.045, 0.13, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.012, j * 0.14)))],
  corner: (x, y, h) => [...notched(x, y, h), box("stoneB", 0.34, 0.34, 0.3, x, y, 0), box("stone", 0.38, 0.38, 0.06, x, y, 0.28)],
  eye: gable(0.92, (h) => [rod([0, -H - 0.1, h + 0.62], [0, -H - 0.34, h + 0.62], 0.022, 0.022, "logD", 5), ...bucket(0, -H - 0.32, h + 0.36, 0.9)]),
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.46, 0.62, "logB");
    if (look === "win") return window(mid, 0.42, Math.min(0.28, len - 0.4), 0.24, "logD");
    // the shelf of resin pots
    if (look === "tech") return [...[0.34, 0.62].flatMap((z) => [box("cutB", 0.72, 0.19, 0.035, mid, F - 0.085, z), ...range(4).flatMap((i) => bucket(mid - 0.25 + i * 0.17, F - 0.09, z + 0.035, 0.66, i % 2 ? "amberB" : "amber"))]), ...[-1, 1].map((k) => rod([mid + k * 0.34, F - 0.16, 0], [mid + k * 0.34, F - 0.16, 0.66], 0.024, 0.024, "logD", 5))];
    return [...barrel(mid - 0.25, F - 0.14, 0, 1.1), ...barrel(mid + 0.04, F - 0.14, 0), ...barrel(mid + 0.3, F - 0.13, 0, 0.85, "amberB"), ...window(mid, 0.54, 0.18, 0.15, "logD")];
  },
};

const SAWYERS: Style = {
  h: 1.16, wall: "cutB", seam: "logB", base: "stone", post: "logD", roof: ["shakeC", "shake", "shakeC", "shakeC", "shake"], ridge: "logB", rise: 0.84, profile: "pitch",
  // sawn boards standing, between beams
  skin: (mid, len, h) => [...range(Math.max(1, Math.round(len / 0.15))).map((i, _, all) => box(i % 2 ? "log" : "logB", len / all.length - 0.016, 0.02, h - 0.16, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.004, 0.14)), ...[0.14, h - 0.12].map((z) => box("logD", len, 0.035, 0.07, mid, F - 0.012, z))],
  corner: (x, y, h) => [box("stone", 0.34, 0.34, 0.16, x, y, 0), box("logD", 0.23, 0.23, h + 0.06, x, y, 0), box("cut", 0.18, 0.18, 0.06, x, y, h + 0.06)],
  eye: gable(0.84, (h) => [rod([-0.34, -H - 0.12, h + 0.46], [0.34, -H - 0.12, h + 0.46], 0.022, 0.022, "cut", 5), box("iron", 0.56, 0.012, 0.09, 0, -H - 0.12, h + 0.36)]),
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.52, 0.66, "shakeC");
    if (look === "win") return window(mid, 0.4, Math.min(0.34, len - 0.4), 0.28);
    // planks seasoning in their rack
    if (look === "tech") return [...[-1, 1].map((k) => box("logD", 0.06, 0.24, 0.7, mid + k * 0.34, F - 0.11, 0)), ...range(5).flatMap((i) => [box(i % 2 ? "cut" : "cutB", 0.78, 0.2, 0.05, mid + (i % 2) * 0.03 - 0.015, F - 0.11, 0.08 + i * 0.13)])];
    // saws and axes hung up
    return [box("logD", 0.7, 0.03, 0.05, mid, F - 0.02, 0.64), box("iron", 0.09, 0.015, 0.34, mid - 0.22, F - 0.04, 0.28), box("cut", 0.12, 0.03, 0.09, mid - 0.22, F - 0.04, 0.6), rod([mid + 0.02, F - 0.04, 0.26], [mid + 0.02, F - 0.04, 0.63], 0.022, 0.022, "cut", 5), box("iron", 0.14, 0.02, 0.1, mid + 0.07, F - 0.04, 0.52),
      ...log([mid - 0.3, F - 0.16, 0.1], [mid + 0.32, F - 0.16, 0.1], 0.095), rod([mid + 0.25, F - 0.04, 0.22], [mid + 0.25, F - 0.04, 0.63], 0.02, 0.02, "cut", 5), box("iron", 0.11, 0.02, 0.1, mid + 0.3, F - 0.04, 0.52)];
  },
};

const long = shellOf(LONG), resin = shellOf(RESIN), saw = shellOf(SAWYERS);

// ---------- what the roofs bear ----------

/** A stone chimney from z and its smoke. */
const chimney = (x: number, y: number, z: number, h: number): P => [box("stone", 0.26, 0.26, h, x, y, z), ...range(Math.floor(h / 0.18)).map((i) => box("stoneB", 0.275, 0.275, 0.03, x, y, z + 0.14 + i * 0.18)), box("stoneB", 0.32, 0.32, 0.07, x, y, z + h), box("dark", 0.16, 0.16, 0.03, x, y, z + h + 0.07),
  ...range(3).map((i) => rock(i % 2 ? "stone" : "stoneB", x + 0.08 * i, y + 0.05 * i, z + h + 0.3 + i * 0.19, 0.075 + i * 0.035, 0.075 + i * 0.035, 0.06 + i * 0.025, rng, 0.1, 1))];
/** A dormer on a steep slope facing side `k` (-1 west, 1 east). */
function dormer(k: number, y: number, z: number, roof: string): P {
  const x0 = k * 0.3, x1 = k * 0.9, t = z + 0.34;
  return [box("logB", 0.5, 0.4, 0.4, k * 0.65, y, z - 0.06), ...[0.04, 0.17, 0.3].map((v) => box("log", 0.52, 0.42, 0.05, k * 0.65, y, z + v - 0.06)), box("cut", 0.03, 0.24, 0.21, k * 0.915, y, z + 0.08), box("flameB", 0.03, 0.17, 0.15, k * 0.928, y, z + 0.11), box("logD", 0.02, 0.022, 0.15, k * 0.945, y, z + 0.11),
    ...[-1, 1].flatMap((j) => [...face(roof, [[x0, y + j * 0.3, t - 0.04], [x1 + k * 0.1, y + j * 0.3, t - 0.04], [x1 + k * 0.1, y, t + 0.23], [x0, y, t + 0.23]], 0.045), rod([x1 + k * 0.11, y + j * 0.34, t - 0.08], [x1 + k * 0.11, y - j * 0.08, t + 0.34], 0.022, 0.022, "logD", 5)]),
    ...face("logB", [[x1, y - 0.22, t], [x1, y + 0.22, t], [x1, y, t + 0.19]]), rod([x0, y, t + 0.24], [x1 + k * 0.12, y, t + 0.24], 0.032, 0.032, "logD", 5)];
}
/** A louvred smoke hole under its own steep roof, astride the ridge. */
function louvre(y: number, z: number, roof: string, len = 0.56): P {
  return [box("logB", 0.4, len, 0.34, 0, y, z - 0.1), ...[-1, 1].flatMap((k) => [0, 1].map((i) => box("dark", 0.02, len - 0.12, 0.05, k * 0.205, y, z + 0.04 + i * 0.09))),
    ...[-1, 1].flatMap((k) => face(roof, [[k * 0.36, y - len / 2 - 0.08, z + 0.2], [k * 0.36, y + len / 2 + 0.08, z + 0.2], [0, y + len / 2 + 0.08, z + 0.6], [0, y - len / 2 - 0.08, z + 0.6]], 0.045)),
    ...[-1, 1].flatMap((j) => [...face("log", [[-0.2, y + j * len / 2, z + 0.22], [0.2, y + j * len / 2, z + 0.22], [0, y + j * len / 2, z + 0.47]]), ...[-1, 1].map((k) => rod([k * 0.4, y + j * (len / 2 + 0.1), z + 0.17], [-k * 0.07, y + j * (len / 2 + 0.1), z + 0.72], 0.024, 0.022, "logD", 5))]),
    rod([0, y - len / 2 - 0.1, z + 0.61], [0, y + len / 2 + 0.1, z + 0.61], 0.035, 0.035, "logD", 6)];
}

const longParts: CutParts = long.parts({
  rows: [["win", "tech"], ["door", "win"], ["plain", "win"]],
  row: (at) => at === 0 ? [...dormer(-1, 0, long.zr(0.78), "shakeC"), ...dormer(1, 0, long.zr(0.78), "shakeC")] : at === 1 ? louvre(0, long.top, "shakeB") : chimney(0.6, 0, long.zr(0.6) - 0.15, 0.68),
  lone: () => [...chimney(0.56, 0.45, long.zr(0.56) - 0.15, 0.68), ...dormer(-1, 0, long.zr(0.78), "shakeC")],
  end: () => louvre(0.15, long.top, "shakeB", 0.44),
  knot: () => [box("logB", 0.56, 0.56, 0.4, 0, 0, long.top - 0.14), ...[-1, 1].flatMap((k) => [box("flameB", 0.16, 0.02, 0.12, 0, k * 0.285, long.top + 0.06), box("flameB", 0.02, 0.16, 0.12, k * 0.285, 0, long.top + 0.06)]), ...pyramid(["shake", "shakeB"], 0, 0, long.top + 0.24, 0.46, 0.52, "logD"), ...antlers(0, -0.3, long.top + 0.3, 0.7)],
});
const resinParts: CutParts = resin.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 0 ? chimney(-0.6, 0, resin.zr(0.6) - 0.15, 0.62) : at === 1 ? louvre(0, resin.top, "earthB") : [...dormer(1, 0, resin.zr(0.76), "earthB")],
  lone: () => [...chimney(-0.56, 0.4, resin.zr(0.56) - 0.15, 0.62), ...dormer(1, -0.1, resin.zr(0.76), "earthB")],
  end: () => chimney(0.56, 0.25, resin.zr(0.56) - 0.15, 0.55),
  knot: () => louvre(0, resin.top + 0.04, "earthB", 0.5),
});
const sawParts: CutParts = saw.parts({
  rows: [["win", "tech"], ["door", "win"], ["tech", "plain"]],
  row: (at) => at === 0 ? [...dormer(-1, 0, saw.zr(0.76), "shake"), ...dormer(1, 0, saw.zr(0.76), "shake")] : at === 1 ? [...chimney(0.6, 0, saw.zr(0.6) - 0.15, 0.55)] : louvre(0, saw.top, "shake", 0.5),
  lone: () => [...dormer(-1, 0, saw.zr(0.76), "shake"), ...dormer(1, 0, saw.zr(0.76), "shake")],
  end: () => louvre(0.2, saw.top, "shake", 0.44),
  knot: () => [...louvre(0, saw.top + 0.04, "shake", 0.46), ...pennant(0, 0, saw.top + 0.62, 0.45, "logD", "red")],
});

// ---------- the longhouse: the great porch, the watch turret, the bell of antlers ----------

/** The end of a wing: the great porch on carved posts under its own steep gable, a great rack of antlers. */
function porch(): P {
  const h = LONG.h, out: P = [...long.wing()], y0 = -1.82, y1 = -0.5, w = 0.84, top = h + 1.3;
  for (const k of [-1, 1]) {
    out.push(rod([k * 0.66, -1.7, 0], [k * 0.66, -1.7, h + 0.2], 0.11, 0.095, "logD", 9), ...[0.25, 0.5, 0.75].map((z, i) => cyl(i % 2 ? "cut" : "red", 0.112, 0.07, k * 0.66, -1.7, z, 9)));
    out.push(...face("shakeB", [[k * w, y0, h + 0.12], [k * w, y1, h + 0.12], [0, y1, top], [0, y0, top]], 0.055));
    for (const v of [0.33, 0.66]) out.push(rod([k * w * (1 - v), y0, h + 0.16 + (top - h - 0.12) * v], [k * w * (1 - v), y1, h + 0.16 + (top - h - 0.12) * v], 0.022, 0.022, "shakeD", 5));
    out.push(rod([k * (w + 0.08), y0 - 0.04, h + 0.06], [-k * 0.18, y0 - 0.04, top + 0.3], 0.052, 0.046, "logD", 6));
  }
  out.push(...log([-0.8, -1.7, h + 0.16], [0.8, -1.7, h + 0.16], 0.09), ...face("logB", [[-0.52, -1.6, h + 0.22], [0.52, -1.6, h + 0.22], [0, -1.6, top - 0.14]], 0.06), ...antlers(0, -1.68, h + 0.55, 1.5), rod([0, y0 - 0.08, top + 0.03], [0, y1, top + 0.03], 0.06, 0.06, "logD", 8),
    box("stone", 1.6, 0.56, 0.05, 0, -1.48, 0), ...woodpile(-1.02, -1.36, 3, 3), ...barrel(1.0, -1.34, 0, 1.1, "cutB"));
  return out;
}
/**
 * The bend: the watch turret of the forest folk, round logs, its open gallery and pointed roof. It stands whole in the
 * corner tile (middle -1, under 0.95 wide), so that tile seen alone is a whole tower.
 */
function turret(): P {
  const c = -1, out: P = [...long.bend()];
  out.push(cyl("stoneB", 0.47, 0.2, c, c, 0, 8));
  for (let k = 0; k < 23; k++) out.push(cyl(k % 2 ? "log" : "logB", 0.39, 0.128, c, c, 0.16 + k * 0.126, 8));
  out.push(box("dark", 0.17, 0.05, 0.22, c, c - 0.36, 1.15), box("flameB", 0.1, 0.02, 0.15, c, c - 0.39, 1.18), box("flameB", 0.02, 0.1, 0.15, c - 0.37, c, 1.75), box("flameB", 0.1, 0.02, 0.15, c, c - 0.37, 2.25), box("flameB", 0.1, 0.02, 0.15, c, c - 0.37, 2.72), cyl("logD", 0.47, 0.1, c, c, 3.05, 8));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8, b = a + Math.PI / 4, p = (q: number, z: number, r = 0.43): Vec3 => [c + Math.cos(q) * r, c + Math.sin(q) * r, z];
    out.push(rod(p(a, 3.12), p(a, 3.46), 0.032, 0.032, "cut", 6), rod(p(a, 3.44), p(b, 3.44), 0.03, 0.03, "logD", 6), rod(p((a + b) / 2, 3.12, 0.4), p((a + b) / 2, 3.44, 0.4), 0.022, 0.022, "cut", 5), rod(p(a, 3.12), p(a, 3.8, 0.38), 0.036, 0.036, "logD", 6));
  }
  out.push(cyl("logB", 0.24, 0.62, c, c, 3.12, 8), cyl("shakeD", 0.47, 0.09, c, c, 3.74, 8), ...cone(["shake", "shakeB"], c, c, 3.8, 0.45, 0.92, 8, "logD"), ...pennant(c, c, 4.68, 0.42, "logD", "red"), ...antlers(c, c - 0.45, 2.88, 0.75));
  return out;
}
/** The T: the lantern tower of the clan, square logs, two roofs, a great fire bell; whole in the middle tile. */
function belfry(): P {
  const z = long.top - 0.45, out: P = [...long.fork()], four = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  out.push(box("logB", 0.8, 0.8, 1.05, 0, 0, z), ...range(8).map((i) => box("log", 0.83, 0.83, 0.06, 0, 0, z + 0.06 + i * 0.128)), ...four.map(([i, j]) => box("logD", 0.12, 0.12, 1.07, i * 0.4, j * 0.4, z)),
    box("flameB", 0.22, 0.02, 0.22, 0, -0.425, z + 0.66), box("flameB", 0.02, 0.22, 0.22, -0.425, 0, z + 0.66), box("logD", 0.03, 0.02, 0.22, 0, -0.445, z + 0.66), box("logD", 0.94, 0.94, 0.09, 0, 0, z + 1.03));
  for (const [i, j] of four) out.push(rod([i * 0.33, j * 0.33, z + 1.1], [i * 0.33, j * 0.33, z + 1.68], 0.05, 0.045, "logD", 7), rod([i * 0.33, j * 0.33, z + 1.46], [i * 0.18, j * 0.33, z + 1.65], 0.022, 0.022, "cut", 5));
  out.push(cyl("iron", 0.15, 0.24, 0, 0, z + 1.28, 10, 0.07), rod([0, 0, z + 1.5], [0, 0, z + 1.7], 0.014, 0.014, "rope", 4), ...pyramid(["shake", "shakeB"], 0, 0, z + 1.66, 0.45, 0.46, "logD"), box("logB", 0.3, 0.3, 0.3, 0, 0, z + 1.9), box("flameB", 0.1, 0.02, 0.12, 0, -0.155, z + 1.98), ...pyramid(["shakeC", "shake"], 0, 0, z + 2.18, 0.32, 0.6, "logD"), ...pennant(0, 0, z + 2.73, 0.4, "logD", "red"));
  return out;
}

// ---------- the resin house: the great kettle, the pitch kiln, the tower of casks ----------

/** The end of a wing: the boiling shed of resin, the great copper kettle on its furnace, the tall chimney. */
function kettle(): P {
  const out: P = [...resin.wing("plain")], y = -1.4, z = RESIN.h;
  out.push(cyl("stoneB", 0.46, 0.14, 0, y, 0, 12), cyl("stone", 0.4, 0.3, 0, y, 0.12, 12), box("dark", 0.26, 0.04, 0.19, 0, y - 0.4, 0.08), box("flame", 0.17, 0.03, 0.12, 0, y - 0.42, 0.08), box("flameB", 0.08, 0.02, 0.07, 0, y - 0.44, 0.08),
    cyl("iron", 0.3, 0.3, 0, y, 0.4, 14, 0.4), cyl("iron", 0.43, 0.05, 0, y, 0.68, 14), cyl("amber", 0.36, 0.02, 0, y, 0.72, 14), dot("amberB", -0.1, y, 0.74, 0.07, 0.03), rod([0.05, y, 0.6], [0.4, y - 0.2, 1.15], 0.022, 0.022, "cut", 5));
  for (const k of [-1, 1]) out.push(rod([k * 0.66, -1.72, 0], [k * 0.66, -1.72, z + 0.3], 0.065, 0.055, "logD", 7), ...face("logB", [[k * 0.82, -1.86, z + 0.22], [k * 0.82, -1.12, z + 0.3], [0, -1.12, z + 0.72], [0, -1.86, z + 0.64]], 0.05), rod([k * 0.86, -1.9, z + 0.18], [-k * 0.14, -1.9, z + 0.8], 0.04, 0.035, "logD", 6));
  out.push(rod([0, -1.92, z + 0.66], [0, -1.08, z + 0.74], 0.045, 0.045, "logD", 6), ...chimney(0.78, -0.86, resin.zr(0.78) - 0.2, 1.25), ...chimney(-0.8, -0.84, resin.zr(0.8) - 0.2, 0.9), ...barrel(-0.98, -1.4, 0, 1.2), ...barrel(0.98, -1.4, 0, 1.2, "amberB"), ...barrel(0.98, -1.4, 0.33, 0.95), ...woodpile(-0.62, -1.76, 2, 3, 0.065));
  return out;
}
/** The bend: the pitch kiln, a squat bulging furnace of stone under its clay cap, one tall iron flue; in the corner tile. */
function pitch(): P {
  const c = -1, out: P = [...resin.bend()];
  out.push({ shape: "lathe", sides: 12, role: "stone", pos: [c, c, 0], profile: [[0.4, 0], [0.47, 0.6], [0.46, 1.3], [0.36, 1.9], [0, 1.9]] },
    ...[[0.45, 0.35], [0.478, 1.0], [0.44, 1.55]].map(([r, z]) => cyl("iron", r, 0.07, c, c, z, 12)),
    { shape: "lathe", sides: 12, role: "earth", pos: [c, c, 1.88], profile: [[0.4, 0], [0.34, 0.3], [0.18, 0.52], [0, 0.56]] },
    cyl("iron", 0.11, 1.0, c, c, 2.35, 10, 0.09), cyl("iron", 0.17, 0.07, c, c, 3.3, 10), ...range(3).map((i) => rock(i % 2 ? "stone" : "stoneB", c + 0.07 * i, c + 0.04 * i, 3.55 + i * 0.2, 0.1 + i * 0.035, 0.1 + i * 0.035, 0.07 + i * 0.025, rng, 0.1, 1)),
    box("dark", 0.26, 0.08, 0.3, c, c - 0.43, 0.2), box("flame", 0.16, 0.04, 0.17, c, c - 0.46, 0.22), rod([c - 0.42, c, 0.5], [c - 0.34, c + 0.3, 0.34], 0.03, 0.03, "iron", 6), ...barrel(c - 0.34, c + 0.34, 0, 1), ...barrel(c + 0.34, c - 0.36, 0, 0.9));
  return out;
}
/** The T: the tower of casks, a hoist at its open loft; whole in the middle tile. */
function casks(): P {
  const z = resin.top - 0.45, out: P = [...resin.fork()];
  out.push(box("logB", 0.76, 0.76, 1.75, 0, 0, z), ...range(13).map((i) => box("log", 0.79, 0.79, 0.06, 0, 0, z + 0.06 + i * 0.132)), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("logD", 0.11, 0.11, 1.79, i * 0.38, j * 0.38, z)),
    box("dark", 0.4, 0.05, 0.4, 0, -0.385, z + 1.15), box("cut", 0.46, 0.08, 0.05, 0, -0.41, z + 1.11), ...barrel(0, -0.385, z + 1.16, 0.65), box("flameB", 0.02, 0.2, 0.2, -0.405, 0, z + 1.2), box("flameB", 0.2, 0.02, 0.16, 0, -0.405, z + 0.62),
    rod([0, -0.35, z + 1.68], [0, -0.47, z + 1.68], 0.035, 0.03, "logD", 6), rod([0, -0.44, z + 1.68], [0, -0.44, z + 0.98], 0.009, 0.009, "rope", 4), ...barrel(0, -0.44, z + 0.82, 0.45, "amberB"),
    ...pyramid(["earthB", "logB"], 0, 0, z + 1.75, 0.46, 0.92, "logD"), ...pennant(0, 0, z + 2.62, 0.4, "logD", "red"));
  return out;
}

// ---------- the sawyers' hall: the sawing bench, the drying tower, the log crane ----------

/** The end of a wing: the great doors open, a trunk on its rollers going in to the saw, under the hay loft. */
function sawBench(): P {
  const out: P = [...saw.wing("plain")], t = saw.top;
  out.push(box("dark", 0.94, 0.06, 0.74, 0, F - 0.04, 0), ...[-1, 1].flatMap((k) => [box("logD", 0.11, 0.12, 0.84, k * 0.53, F - 0.07, 0), box("red", 0.06, 0.4, 0.7, k * 0.64, F - 0.22, 0), box("cut", 0.075, 0.38, 0.05, k * 0.64, F - 0.22, 0.14), box("cut", 0.075, 0.38, 0.05, k * 0.64, F - 0.22, 0.52)]), box("logD", 1.3, 0.14, 0.11, 0, F - 0.07, 0.78),
    ...log([0, -1.98, 0.27], [0, -1.18, 0.27], 0.17), ...[-1.78, -1.4].map((y) => rod([-0.34, y, 0.07], [0.34, y, 0.07], 0.06, 0.06, "logD", 8)), box("iron", 0.62, 0.025, 0.12, 0, -1.55, 0.44), ...[-1, 1].map((k) => rod([k * 0.33, -1.55, 0.42], [k * 0.33, -1.55, 0.64], 0.025, 0.025, "cut", 6)),
    ...range(6).map((i) => box(i % 2 ? "cut" : "cutB", 0.3, 0.6, 0.06, -1.0, -1.5 + (i % 2) * 0.03, i * 0.065)), ...woodpile(1.0, -1.38, 4, 3));
  // the hay loft on the ridge, under 0.96 wide and in front of the middle tile
  out.push(box("logB", 0.74, 0.9, 0.58, 0, -0.98, t - 0.26), ...[0, 1, 2, 3].map((i) => box("log", 0.76, 0.92, 0.05, 0, -0.98, t - 0.2 + i * 0.13)), box("cut", 0.32, 0.03, 0.3, 0, -1.445, t - 0.06), box("dark", 0.24, 0.02, 0.23, 0, -1.465, t - 0.025),
    ...[-1, 1].flatMap((k) => [...face("shake", [[k * 0.46, -1.48, t + 0.26], [k * 0.46, -0.54, t + 0.26], [0, -0.54, t + 0.82], [0, -1.48, t + 0.82]], 0.05), rod([k * 0.46, -1.5, t + 0.22], [-k * 0.1, -1.5, t + 0.98], 0.032, 0.03, "logD", 6)]),
    ...[-1, 1].flatMap((j) => face("logB", [[-0.38, -0.98 + j * 0.45, t + 0.3], [0.38, -0.98 + j * 0.45, t + 0.3], [0, -0.98 + j * 0.45, t + 0.74]])), rod([0, -1.5, t + 0.84], [0, -0.53, t + 0.84], 0.045, 0.045, "logB", 6), rod([0, -1.4, t + 0.6], [0, -1.8, t + 0.6], 0.035, 0.03, "logD", 6), rod([0, -1.76, t + 0.6], [0, -1.79, 0.55], 0.009, 0.009, "rope", 4), dot("iron", 0, -1.79, 0.55, 0.04));
  return out;
}
/** The bend: the tall drying tower of planks, louvred, under a steep roof; whole in the corner tile. */
function drying(): P {
  const c = -1, h = 2.9, w = 0.74, out: P = [...saw.bend()];
  out.push(box("stone", w + 0.16, w + 0.16, 0.2, c, c, 0), box("dark", w - 0.08, w - 0.08, h, c, c, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("logD", 0.12, 0.12, h, c + i * w / 2, c + j * w / 2, 0)),
    ...range(17).map((i) => box(i % 3 ? "cutB" : "cut", w, w, 0.085, c, c, 0.22 + i * 0.156)), box("logD", w + 0.14, w + 0.14, 0.09, c, c, h), box("flameB", 0.2, 0.02, 0.22, c, c - w / 2 - 0.005, 2.3), box("flameB", 0.02, 0.2, 0.22, c - w / 2 - 0.005, c, 1.6),
    ...pyramid(["shake", "shakeC"], c, c, h + 0.08, 0.46, 0.95, "logD"), ...pennant(c, c, h + 0.98, 0.42, "logD", "red"), ...range(5).map((i) => box(i % 2 ? "cut" : "cutB", 0.6, 0.12, 0.055, c + (i % 2) * 0.04, c - 0.45, i * 0.07)), ...woodpile(c - 0.43, c + 0.1, 3, 1, 0.065));
  return out;
}
/** The T: the great log crane, a tall mast and its jib over a winch house; whole in the middle tile. */
function crane(): P {
  const z = saw.top - 0.4, out: P = [...saw.fork()];
  out.push(box("logB", 0.78, 0.78, 0.9, 0, 0, z), ...range(7).map((i) => box("log", 0.81, 0.81, 0.06, 0, 0, z + 0.05 + i * 0.13)), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("logD", 0.11, 0.11, 0.92, i * 0.39, j * 0.39, z)), box("flameB", 0.22, 0.02, 0.2, 0, -0.415, z + 0.58), ...pyramid(["shakeC", "shake"], 0, 0, z + 0.9, 0.46, 0.46, "logD"),
    rod([0, 0, z + 1.1], [0, 0, z + 2.85], 0.1, 0.075, "logD", 9), cyl("cut", 0.075, 0.1, 0, 0, z + 2.85, 9, 0.01), ...log([0.34, 0.14, z + 2.3], [-0.42, -0.24, z + 2.52], 0.06), rod([0, 0, z + 1.8], [-0.3, -0.17, z + 2.45], 0.04, 0.04, "logB", 6),
    rod([0, 0, z + 2.82], [-0.4, -0.23, z + 2.54], 0.012, 0.012, "rope", 4), rod([0, 0, z + 2.82], [0.32, 0.13, z + 2.34], 0.012, 0.012, "rope", 4), rod([-0.2, -0.3, z + 2.42], [-0.2, -0.3, z + 1.85], 0.01, 0.01, "rope", 4), ...[-1, 1].map((k) => rod([-0.2, -0.3, z + 1.85], [-0.2 + k * 0.17, -0.3, z + 1.65], 0.008, 0.008, "rope", 4)),
    ...log([-0.45, -0.3, z + 1.62], [0.08, -0.3, z + 1.62], 0.09), box("stone", 0.2, 0.2, 0.24, 0.32, 0.13, z + 2.06));
  return out;
}

export const FOREST_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    forestlong: { kind: "flong", head: "fporch", bend: "fwatch", fork: "fbell", name: "La longère des trappeurs", looks: ["aux lucarnes", "au lanterneau", "à la cheminée"] },
    forestresin: { kind: "fres", head: "fkettle", bend: "fpitch", fork: "fcask", name: "La résinerie", looks: ["à la cheminée", "au lanterneau", "à la lucarne"] },
    forestsaw: { kind: "fsaw", head: "fbench", bend: "fdry", fork: "fcrane", name: "La scierie", looks: ["aux lucarnes", "à la cheminée", "au lanterneau"] },
  },
  names: {
    flong: "Longère", fporch: "Porche aux bois de cerf", fwatch: "Tour de guet", fbell: "Tour de la cloche",
    fres: "Résinerie", fkettle: "Chaudière à résine", fpitch: "Four à poix", fcask: "Tour aux tonneaux",
    fsaw: "Halle des scieurs", fbench: "Banc de scie", fdry: "Séchoir à planches", fcrane: "Grue à grumes",
  },
  own: { flong: longParts, fres: resinParts, fsaw: sawParts },
  joined: {
    fporch: { Head: porch }, fwatch: { Turn: turret }, fbell: { Fork: belfry },
    fkettle: { Head: kettle }, fpitch: { Turn: pitch }, fcask: { Fork: casks },
    fbench: { Head: sawBench }, fdry: { Turn: drying }, fcrane: { Fork: crane },
  },
};

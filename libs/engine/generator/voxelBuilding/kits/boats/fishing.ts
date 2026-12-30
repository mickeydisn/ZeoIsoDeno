/**
 * The buildings of the shore, pieces of the "boats" kit: fishing hut, shipyard, wooden jetty and stone
 * quay. Door to the south; `fill` (0 to 1) grows the heap of what waits to be fetched.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { log, rod } from "../camp/camp.ts";
import { box, cyl, type Rng } from "../drawing/hameauOutils.ts";
import { bench, cask, coil, cord, hull, lantern, panel } from "./boatParts.ts";

type Shore = (rng: Rng, fill: number) => Primitive[];

/** A plank floor on posts, from x0 to x1 and y0 to y1, its top at z. */
function deck(rng: Rng, x0: number, x1: number, y0: number, y1: number, z: number): Primitive[] {
  const out: Primitive[] = [], n = Math.round((x1 - x0) / 0.14);
  for (let i = 0; i < n; i++) out.push(box(i % 3 ? "plank" : "plankB", (x1 - x0) / n - 0.012, y1 - y0 - rng() * 0.05, 0.035, x0 + (i + 0.5) * (x1 - x0) / n, (y0 + y1) / 2, z - 0.035));
  for (const x of [x0 + 0.08, (x0 + x1) / 2, x1 - 0.08]) for (const y of [y0 + 0.08, y1 - 0.08]) out.push(cyl("spar", 0.05, z + 0.08, x, y, 0, 7));
  return out;
}

/** Baskets of fish, as many as the fill says. */
const catches = (rng: Rng, fill: number, x: number, y: number, z: number): Primitive[] => Array.from({ length: Math.ceil(fill * 6) }, (_, i) => {
  const cx = x + (i % 3) * 0.24, cy = y + Math.floor(i / 3) * 0.24;
  return [cyl("basket", 0.08, 0.11, cx, cy, z, 8, 0.11), ...[0, 1, 2].map(() => box("fish", 0.11, 0.035, 0.03, cx + (rng() - 0.5) * 0.06, cy + (rng() - 0.5) * 0.06, z + 0.11, rng() * 3))];
}).flat();

/** A plank cabin under a two-sided roof of patched canvas. */
function cabin(x: number, y: number, w: number, d: number): Primitive[] {
  const h = 0.55, top = h + 0.34, out = [box("wood", w, d, h, x, y, 0.08), box("hollow", 0.26, 0.02, 0.36, x, y + d / 2 + 0.005, 0.08), box("lamp", 0.14, 0.02, 0.12, x - w * 0.3, y + d / 2 + 0.006, 0.34)];
  for (const s of [-1, 1]) {
    out.push(...panel(s < 0 ? "canvas" : "canvasB", [x - w / 2 - 0.08, y + s * (d / 2 + 0.12), h], [x + w / 2 + 0.08, y + s * (d / 2 + 0.12), h], [x + w / 2 + 0.08, y, top], [x - w / 2 - 0.08, y, top], 0.04));
    for (const e of [-1, 1]) out.push(rod([x + e * (w / 2 + 0.08), y + s * (d / 2 + 0.14), h - 0.02], [x + e * (w / 2 + 0.08), y, top + 0.04], 0.025, 0.025, "spar", 5));
  }
  return [...out, rod([x - w / 2 - 0.12, y, top + 0.02], [x + w / 2 + 0.12, y, top + 0.02], 0.035, 0.035, "spar", 6)];
}

const hut: Shore = (rng, fill) => {
  const out = [...cabin(-0.55, -0.5, 1.3, 1.0), ...deck(rng, -1.35, 1.35, 0.25, 1.3, 0.12)];
  // the drying rack, its fish and a net hung between two poles
  for (const x of [0.45, 1.25]) out.push(cyl("spar", 0.035, 0.85, x, -0.85, 0, 6), cyl("spar", 0.035, 0.7, x, -0.2, 0, 6));
  out.push(cord([0.45, -0.85, 0.8], [1.25, -0.85, 0.8], 0.012), cord([0.45, -0.2, 0.66], [1.25, -0.2, 0.66], 0.012));
  for (let i = 0; i < 6; i++) out.push(box("fish", 0.035, 0.05, 0.17, 0.52 + i * 0.13, -0.85, 0.62));
  for (let i = 0; i <= 8; i++) out.push(cord([0.45 + i * 0.1, -0.2, 0.66], [0.45 + i * 0.1, -0.12, 0.2], 0.006, "net"));
  for (const z of [0.3, 0.44, 0.56]) out.push(cord([0.45, -0.15, z], [1.25, -0.15, z], 0.006, "net"));
  return [...out, ...catches(rng, fill, -0.3, 0.6, 0.12), ...cask(-1.1, 0.55, 0.12), ...coil(0.95, 1.0, 0.12, 0.1), ...lantern(1.22, 1.15, 0.12)];
};

const shipyard: Shore = (rng, fill) => {
  // a hull being planked on its slip, frames still bare above it
  const plan: [number, number, number, number][] = [[-0.9, 0.2, 0.12, 0.55], [-0.3, 0.42, 0.28, 0.45], [0.4, 0.4, 0.26, 0.46], [1.05, 0.02, 0.01, 0.62]];
  const out: Primitive[] = [...hull(plan, ["woodB", "wood", "woodB"], "cut", "hollow", 0.2).map((p) => p.shape === "hull" ? { ...p, pos: [p.pos![0], p.pos![1] + 0.3, p.pos![2] + 0.14] as [number, number, number], planes: p.planes } : { ...p, pos: [p.pos![0], p.pos![1] + 0.3, p.pos![2] + 0.14] as [number, number, number] })];
  for (const x of [-0.6, -0.1, 0.4]) out.push(box("spar", 0.12, 1.3, 0.1, x, 0.3, 0), rod([x, -0.12, 0.6], [x, -0.2, 0.92], 0.025, 0.02, "cut", 5), rod([x, 0.72, 0.6], [x, 0.8, 0.92], 0.025, 0.02, "cut", 5));
  // the crane pole, the timber stock and the shed
  out.push(cyl("spar", 0.06, 1.7, 1.15, -0.7, 0, 7), rod([1.15, -0.7, 1.65], [0.35, 0.05, 1.45], 0.04, 0.03, "spar", 6), cord([0.35, 0.05, 1.45], [0.35, 0.05, 0.95]), ...cabin(-0.9, -1.0, 0.95, 0.65));
  for (let i = 0; i < 3 + Math.ceil(fill * 6); i++) out.push(...log([-0.2 + (i % 3) * 0.02, -1.25 + (i % 3) * 0.17, 0.08 + Math.floor(i / 3) * 0.14], [1.2, -1.25 + (i % 3) * 0.17, 0.08 + Math.floor(i / 3) * 0.14], 0.075, "log", "logCut"));
  return [...out, ...bench(0.9, 1.15, 0), ...cask(-1.2, 0.9, 0), ...coil(1.2, 0.8, 0), ...lantern(-1.25, 1.2, 0), ...(rng() > 2 ? [] : [])];
};

const jetty: Shore = (rng, fill) => [
  ...deck(rng, -0.95, 0.95, -0.35, 0.35, 0.16), ...[-0.85, 0.05, 0.85].map((x) => cyl("spar", 0.06, 0.34, x, 0.42, 0, 7)),
  ...catches(rng, fill, -0.6, -0.2, 0.16), ...coil(0.6, 0.12, 0.16), ...lantern(0.82, -0.2, 0.16),
];

const quay: Shore = (rng, fill) => {
  const out: Primitive[] = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) out.push(box((i + j) % 3 ? "stone" : "stoneB", 0.23, 0.33, 0.24 + rng() * 0.015, -0.84 + i * 0.24, -0.5 + j * 0.34, 0));
  for (const x of [-0.75, 0, 0.75]) out.push(cyl("iron", 0.055, 0.14, x, 0.62, 0.24, 8, 0.075), box("spar", 0.09, 0.08, 0.3, x + 0.17, 0.75, 0));
  return [...out, ...catches(rng, fill, -0.7, -0.45, 0.25), ...cask(0.55, -0.3, 0.25), ...cask(0.72, -0.1, 0.25), ...coil(0.3, 0.3, 0.25), ...lantern(-0.82, 0.45, 0.25)];
};

export const SHORE_PIECES: Record<string, Shore> = { cabane_peche: hut, chantier_naval: shipyard, ponton: jetty, quai_pierre: quay };

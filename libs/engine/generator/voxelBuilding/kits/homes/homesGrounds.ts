/** Homes: the ways, worn earth to setts, each with a soft edge where the grass comes in. No fence. Pure. */
import { box, flat, type Model, type Primitive, Q, rock, type Rng, slabOf } from "./homesTools.ts";

/** The open sides of each shape, as in building/grow/research/researchTiles.ts, and the letters of the looks. */
const SHAPES: Record<string, number[]> = { In: [0, 1, 2, 3], Wall: [0, 1, 3], Corner: [0, 1], Line: [0, 2], End: [0], Single: [] }, LOOKS = ["A", "B", "C"];

type Pt = [number, number];
const turnTo = ([x, y]: Pt, d: number): Pt => { const c = Math.round(Math.cos(d * Q)), s = Math.round(Math.sin(d * Q)); return [x * c - y * s, x * s + y * c]; };
/** How far a bend reaches from its inner corner, and half the width of a way one tile wide. */
const BEND = 0.95;
const isBend = (open: number[]) => open.length === 2 && open[1] - open[0] === 1;
/** The outline of the ground of a tile: a bend is a quarter round, an end is round, a free side waves. */
function outline(open: number[], half: number, rng: Rng): Pt[][] {
  if (isBend(open)) {
    const arc = Array.from({ length: 9 }, (_, i): Pt => { const a = Math.PI / 2 + (i / 8) * (Math.PI / 2), r = BEND * (i % 8 ? 0.96 + rng() * 0.08 : 1); return [0.503 + Math.cos(a) * r, -0.503 + Math.sin(a) * r]; });
    return [[[0.503, -0.503], ...arc]];
  }
  const out: Pt[][] = open.length === 4 ? [[[-0.503, -0.503], [0.503, -0.503], [0.503, 0.503], [-0.503, 0.503]]] : [];
  if (open.length === 3) {
    const wave = Array.from({ length: 7 }, (_, i): Pt => [0.503 - (i / 6) * 1.006, i % 6 ? 0.4 + rng() * 0.09 : 0.45]);
    return [[[-0.503, -0.503], [0.503, -0.503], ...wave]];
  }
  if (open.length < 3) out.push(Array.from({ length: 14 }, (_, i): Pt => { const a = (i / 14) * Math.PI * 2, s = Math.min(half, 0.44) * (0.92 + rng() * 0.14); return [Math.cos(a) * s, Math.sin(a) * s]; }));
  if (open.length < 3) for (const d of open) out.push(([[-half, -0.503], [half, -0.503], [half * (0.9 + rng() * 0.12), -0.2], [half * 0.9, 0], [-half * 0.9, 0], [-half * (0.9 + rng() * 0.12), -0.2]] as Pt[]).map((p) => turnTo(p, d)));
  return out;
}
/** Is a stone at (x, y) on the way? `slack`: how much of the edge is ragged. */
function onWay(x: number, y: number, open: number[], half: number, slack: number): boolean {
  if (isBend(open)) return Math.hypot(x - 0.5, y + 0.5) < BEND - slack;
  if (open.length === 4) return true;
  if (open.length === 3) return y < 0.44 - slack;
  if (Math.hypot(x, y) < half - slack * 0.6) return true;
  return open.some((d) => { const [a, b] = turnTo([x, y], (4 - d) % 4); return Math.abs(a) < half - slack && b < 0.05; });
}
/** Grass and pebbles where the way stops. */
function verge(open: number[], half: number, rng: Rng, stones: boolean): Primitive[] {
  const out: Primitive[] = [], side = (t: number): Pt[] => isBend(open) ? [turnTo([Math.cos(Math.PI * (0.55 + 0.4 * (t + 0.5))) * BEND + 0.5, Math.sin(Math.PI * (0.55 + 0.4 * (t + 0.5))) * BEND - 0.5], 0)] : [0, 1, 2, 3].filter((d) => !open.includes(d)).map((d) => turnTo([t, -Math.min(half + 0.02, 0.45)], d));
  for (let i = 0; i < 2; i++) for (const [x, y] of side(rng() * 0.8 - 0.4)) out.push(stones && rng() < 0.4 ? rock("stone1", x, y, 0.02, 0.05, 0.045, 0.035, rng, 0.2, 0) : rock(i ? "leafC" : "leaf", x, y, 0.02, 0.05, 0.05, 0.05, rng, 0.25, 0));
  return out;
}
/** A way walked into the ground. */
function trodden(open: number[], rng: Rng, roles: string[], half: number): Primitive[] {
  const out: Primitive[] = outline(open, half, rng).map((p, i) => slabOf(roles[0], p, 0, 0.012 + i * 0.0002));
  for (let i = 0; i < 9; i++) { const x = rng() * 0.7 - 0.35, y = rng() * 0.7 - 0.35; if (onWay(x, y, open, half, 0.1)) out.push(flat(roles[1 + (i % 2)], 0.05 + rng() * 0.08, 0.0125, 0.003, 7, x, y)); }
  return [...out, ...verge(open, half, rng, true)];
}
/** Laid stones: `n` rows in a tile, fewer and askew along the grass. */
function paved(open: number[], v: number, rng: Rng, n: number, roles: string[], bed: string, half: number): Primitive[] {
  const out: Primitive[] = outline(open, half, rng).map((p, i) => slabOf(bed, p, 0, 0.012 + i * 0.0002)), w = 1 / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * w - 0.5, y = (j + 0.5) * w - 0.5, deep = onWay(x, y, open, half, w * 0.75);
    if (!onWay(x, y, open, half, w * 0.3) || (!deep && rng() < 0.3)) continue;
    out.push(box(roles[Math.floor(rng() * roles.length + v) % roles.length], w - 0.025 - rng() * 0.02, w - 0.025 - rng() * 0.02, 0.014, x, y, 0.008, (rng() - 0.5) * (deep ? 0.12 : 0.6)));
  }
  return [...out, ...verge(open, half, rng, false)];
}
const DRAW: ((open: number[], v: number, rng: Rng) => Primitive[])[] = [
  (o, _v, r) => trodden(o, r, ["sand", "sandB", "sandC"], 0.32), (o, _v, r) => trodden(o, r, ["sandC", "sand", "soil"], 0.36),
  (o, v, r) => paved(o, v, r, 4, ["foot", "footP", "settC", "foot"], "sandC", 0.4), (o, v, r) => paved(o, v, r, 5, ["sett", "settB", "settC", "sett"], "settD", 0.4),
];
export const homeGround = (age: number): Model => ({ w: 1, d: 1, parts: Object.fromEntries(Object.entries(SHAPES).flatMap(([shape, open]) => LOOKS.map((l, v) => [`${shape}${l}`, (r: Rng) => DRAW[age - 1](open, v, r)]))) });

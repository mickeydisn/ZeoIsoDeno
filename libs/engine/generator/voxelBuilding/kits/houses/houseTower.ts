/**
 * Towers that are the bend or the crossing of a house laid tile by tile (grow/bodies.ts, `Body.tower`): the three tiles by
 * three of its `Turn` or its `Fork`, its middle at (0, 0). In a bend the tower stands from the ground and the wings die
 * against it; over a crossing it rises out of the ridges. Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { polyNormal } from "../../../../asset/voxelEnv/primitives.ts";
import { box, clip, hallPart, type HallStyle, type Model, moved, polysOf, type Primitive, type Rng, sheet, spun, turned, type Vec3 } from "../research/researchTools.ts";

type Poly = ReturnType<typeof polysOf>[number];
const Q = Math.PI / 2, TAU = Math.PI * 2;
/** A part of a drawing cut square at y = 0, what lies toward S: each piece closed where it is cut. */
function cutSquare(prim: Primitive): Poly[] {
  const polys = polysOf([prim]), kept = polys.map(({ pts, role }) => ({ role, pts: clip(pts, ([, y]) => y) })).filter(({ pts }) => pts.length > 2);
  const edge = polys.some(({ pts }) => pts.some(([, y]) => y < -1e-4)) ? kept.flatMap(({ pts }) => pts.filter(([, y]) => Math.abs(y) < 1e-4)) : [];
  // (the outline of the cut: a piece is convex)
  edge.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const half = (list: Vec3[]) => list.reduce<Vec3[]>((out, p) => {
    while (out.length > 1) { const [a, b] = out.slice(-2); if ((b[0] - a[0]) * (p[2] - a[2]) - (b[2] - a[2]) * (p[0] - a[0]) > 1e-7) break; out.pop(); }
    return [...out, p];
  }, []);
  const pts = [...half(edge).slice(0, -1), ...half([...edge].reverse()).slice(0, -1)];
  return pts.length > 2 ? [...kept, { pts, role: kept[0].role }] : kept;
}
/**
 * The two wings of a bend, toward S and E, from the straight part of the house (its `Line`): ridge and slopes run level
 * up to the middle, where the tower closes them. In the inner corner each stops where it meets the other. What stands
 * on the roof or hangs on the wall beside the tower is left out.
 */
export function bendWings(line: Primitive[]): Poly[] {
  // (the roof is what slopes from end to end)
  const eave = Math.min(...polysOf(line).filter(({ pts }) => { const nz = polyNormal(pts)[2], ys = pts.map(([, y]) => y); return nz > 0.15 && nz < 0.97 && Math.max(...ys) - Math.min(...ys) > 2.5; }).flatMap(({ pts }) => pts.map(([, , z]) => z)));
  const spans = line.map((p) => { const pts = polysOf([p]).flatMap((q) => q.pts); return [0, 1, 2].map((d) => [Math.min(...pts.map((v) => v[d])), Math.max(...pts.map((v) => v[d]))]); });
  // what stands on the roof or out of the wall goes whole: the pieces that touch, from one that the tower would cut
  const apart = (n: number) => { const [x, y, z] = spans[n]; return y[1] - y[0] < 1.8 && (z[0] > eave - 0.1 || Math.max(-x[0], x[1]) > 1.3); };
  const loose = line.map((_, n) => n).filter(apart), out = new Set(line.map((_, n) => n).filter((n) => spans[n][1][1] - spans[n][1][0] < 1.1 && spans[n][1][0] < 0.02 && spans[n][1][1] > 0));
  for (const n of loose) if (spans[n][1][1] > -BESIDE && spans[n][1][0] < (spans[n][2][0] > eave - 0.1 ? BESIDE : 0.02)) out.add(n);
  const next = loose.filter((n) => out.has(n));
  for (let a = next.pop(); a !== undefined; a = next.pop()) for (const b of loose) if (!out.has(b) && spans[a].every(([lo, hi], d) => lo < spans[b][d][1] + 0.01 && spans[b][d][0] < hi + 0.01)) out.add(b), next.push(b);
  const row = line.filter((_, n) => !out.has(n)).flatMap(cutSquare), corner = (polys: Poly[], side: number): Poly[] => polys.flatMap(({ pts, role }) => {
    const west = clip(pts, ([x]) => -x * side), inner = clip(clip(pts, ([x]) => x * side), ([x, y]) => y - x * side);
    return [west, inner].filter((p) => p.length > 2).map((p) => ({ pts: p, role }));
  });
  // (a quarter turn: S to E, the outer side W to N)
  return [...corner(row, 1), ...corner(row, -1).map(({ pts, role }) => ({ role, pts: pts.map(([x, y, z]): Vec3 => [y, -x, z]) }))];
}
/** How far from the middle a tower may touch what a house has on its roof. */
const BESIDE = 0.9;
/** The three wings of a crossing, whole. */
export const crossingWings = (style: HallStyle): Primitive[] => hallPart({ ...style, crown: undefined }, "Fork");

/** A round of `n` faces about the middle: `ring` lays a profile, `face` a drawing made on N (its wall at y = -apothem). One face looks N. */
export function round(n: number) {
  const half = Q + Math.PI / n;
  return {
    apothem: (r: number) => r * Math.cos(Math.PI / n),
    side: (r: number) => 2 * r * Math.sin(Math.PI / n),
    ring: (profile: [number, number][], role: (i: number, k: number) => string) => spun(profile, n, role, 0, 0, half),
    face: (i: number, p: Primitive[]) => turned(p, (i * TAU) / n),
    each: (draw: (i: number) => Primitive[]) => Array.from({ length: n }, (_, i) => turned(draw(i), (i * TAU) / n)).flat(),
  };
}
/** Courses of dressed stones on a round wall, from z0 to z1. */
export const stones = (n: number, r: (z: number) => number, z0: number, z1: number, roles: string[]): Primitive[] => {
  const { apothem, face } = round(n), out: Primitive[] = [];
  for (let z = z0, row = 0; z < z1; z += 0.19, row++) for (let i = row % 2; i < n; i += 2) out.push(...face(i, [box(roles[(i + row * 3) % roles.length], 0.26, 0.02, 0.13, ((row * 0.618 + i * 0.37) % 1) * 0.16 - 0.08, -apothem(r(z)) - 0.004, z)]));
  return out;
};
/** A house as a tower finds it: the height of its ridge, the level the top of the tower begins at. */
export interface House {
  ridge: number;
  at: number;
}
/** A tower at one joint: what it draws in the house from the ground or the ridges up to `at`, for each house; and what stands over it, from 0, once for all. */
export interface Tower<D> {
  base: (house: House, dress: D) => Primitive[];
  top: (rng: Rng, dress: D) => Primitive[];
}
/** A house a tower is drawn with: its kind and model, the level its top begins at, its own dress, and the top it wears. */
export interface HostHouse<D> {
  kind: string;
  model: Model;
  at: number;
  /** The height of its flat roof, when it is a podium the tower stands on (`TowerHost`). */
  flat?: number;
  dress: D;
  top?: number;
}
const within = (pts: Vec3[], r: number) => pts.every(([x, y]) => Math.hypot(x, y) < r);
/** What is left of a crossing for a tower, and what went: what stood over its middle. */
function openCrossing(polys: Poly[], ridge: number): { kept: Poly[]; gone: Poly[] } {
  const crown = ({ pts }: Poly) => within(pts, 0.9) && pts.some(([, , z]) => z > ridge - 0.25);
  return { kept: polys.filter((p) => !crown(p)), gone: polys.filter(crown) };
}
/** What of a tower in a bend can be seen: inside the two wings only what may come out of the roofs. */
const outOfWings = (polys: Poly[], ridge: number): Poly[] => polys.map((p) => p.pts.every(([x, y]) => (x > -0.03 && y > -1) || (y > -0.03 && x > -1)) ? { ...p, pts: clip(p.pts, ([, , z]) => z - ridge + 1.4) } : p).filter((p) => p.pts.length > 2);
export const asPrims = (polys: Poly[]): Primitive[] => polys.flatMap(({ pts, role }) => sheet(role, pts) ?? []);
/** The lowest level that differs from the house alone in the tile `i` of a joint; none: Infinity. */
function lowest(changed: Poly[], i: number): number {
  const cx = i % 3 - 1, cy = Math.floor(i / 3) - 1, h = 0.49;
  const zs = changed.flatMap(({ pts }) => clip(clip(clip(clip(pts, ([x]) => x - cx + h), ([x]) => cx + h - x), ([, y]) => y - cy + h), ([, y]) => cy + h - y).map(([, , z]) => z));
  return Math.floor(zs.reduce((a, z) => Math.min(a, z), Infinity) + 0.01);
}
/**
 * The models of a tower. `kind`: its joints with each house, up to the level its top begins at; a sheet holds only the
 * levels that differ from the crossing of the house alone, or the whole bend, its two wings straight up to the tower. `kind_top`: its tops, the same for every house.
 */
export function towerModels<D>(kind: string, hosts: readonly HostHouse<D>[], joints: Record<string, Tower<D>>, tops: readonly D[]): Record<string, Model> {
  const made = new Map<string, { polys: Poly[]; changed?: Poly[] }>(), parts = hosts.flatMap((h) => Object.keys(joints).map((joint) => ({ id: `${h.kind} ${joint}`, h, joint })));
  const make = ({ id, h, joint }: typeof parts[number]) => {
    if (!made.has(id)) {
      // (the very drawing of the house alone, so that its own levels go on under a crossing)
      const alone = (part: string) => h.model.parts[part](subRng(7, `${h.kind} ${part}`));
      if (h.flat) {
        const all = polysOf(alone(joint)), base = polysOf(joints[joint].base({ ridge: h.flat, at: h.at }, h.dress)), cut = (side: number) => all.map((p) => ({ ...p, pts: clip(p.pts, ([, , z]) => (z - h.flat!) * side) })).filter((p) => p.pts.length > 2);
        made.set(id, { polys: [...cut(-1), ...base], changed: [...cut(1), ...base] });
        return made.get(id)!;
      }
      const crossing = polysOf(alone("Fork"));
      const ridge = Math.max(...crossing.flatMap(({ pts }) => pts.filter(([, y]) => Math.abs(y) > 1.3).map(([, , z]) => z))), base = polysOf(joints[joint].base({ ridge, at: h.at }, h.dress));
      if (joint === "Fork") {
        const { kept, gone } = openCrossing(crossing, ridge);
        made.set(id, { polys: [...kept, ...base], changed: [...gone, ...base] });
      } else made.set(id, { polys: [...bendWings(alone("Line")), ...outOfWings(base, ridge)] });
    }
    return made.get(id)!;
  };
  const top = (joint: string, h: HostHouse<D>, rng: Rng) => joints[joint].top(rng, tops[Math.min(h.top ?? 0, tops.length - 1)]);
  const model = (over: boolean): Model => ({ w: 3, d: 3, parts: Object.fromEntries(parts.map((p) => [p.id, (rng: Rng) => [...asPrims(make(p).polys), ...over ? moved(top(p.joint, p.h, rng), 0, 0, p.h.at) : []]])) });
  return {
    [kind]: { ...model(false), low: (part, i) => { const { changed } = make(parts.find((p) => p.id === part)!); return changed ? lowest(changed, i) : 0; }, whole: model(true) },
    [`${kind}_top`]: { w: 3, d: 3, parts: Object.fromEntries(tops.flatMap((dress, t) => Object.entries(joints).map(([joint, d]) => [`${t} ${joint}`, (rng: Rng) => d.top(rng, dress)]))) },
  };
}
/** The houses of a tower from its kind in the graph (`tower`), in that order. */
export const hostsOf = <D>(on: Readonly<Record<string, { at: number; top?: number; flat?: number }>>, models: Record<string, [Model, D]>): HostHouse<D>[] => Object.entries(on).map(([kind, { at, top, flat }]) => ({ kind, at, top, flat, model: models[kind][0], dress: models[kind][1] }));

/**
 * A dungeon drawn tile by tile: the layout of building/grow/dungeons/dungeonGraph.ts in the drawings of kits/dungeons.ts. Faces
 * that cross the edge of a tile are cut there, so that the game can one day bake one sprite per tile. Each tile is then
 * raised to its level and given the rock of its drop, so the relief is in the faces themselves. `dungeonPicture`
 * is the whole of it in one picture. The ground is that of the dungeon's set (game/groundSets.ts), spread past the
 * fence. Pure, the same for the same (id, seed).
 */
import { subRng } from "../../asset/voxelEnv/params.ts";
import { projectModel, renderMesh } from "../../asset/voxelEnv/render.ts";
import { facesToMesh, modelFaces } from "../../asset/voxelEnv/stylize.ts";
import { GROUND_SETS, groundAround, SET_FIRST } from "../../game/groundSets.ts";
import type { Raster } from "../../raster/raster.ts";
import { CELL, type DungeonId, type DungeonLayout, dungeonLayout, type DungeonRelief, type DungeonSize } from "../building/grow/dungeons/dungeonGraph.ts";
import { DUNGEON_PALETTE, DUNGEON_STYLES, DUNGEON_THINGS, turnedThing } from "./kits/dungeons.ts";
import { LATE_TALL } from "./kits/dungeonsLate.ts";
import { FORECOURTS } from "./kits/dungeonsCourts.ts";
import { cutRuin, cutTileFaces } from "./kits/dungeonsCut.ts";
import { rock } from "./kits/homesTools.ts";
import { tone } from "./tone.ts";
import type { ColoredFace } from "./types.ts";

type V = [number, number, number];
type Prims = Parameters<typeof modelFaces>[0];

/** What stops a walker: a building, a landmark ("house") or the wall ("fence"); null: open ground, ways, gates. */
export type DungeonSolid = "house" | "fence" | null;
export interface DungeonSceneTile {
  /** The tile, from the middle of the dungeon. */
  x: number;
  y: number;
  solid: DungeonSolid;
  /** Its level in steps of LEVEL_Z, already in the faces. */
  level: number;
  /** About the middle of the tile. */
  faces: ColoredFace[];
}
export interface DungeonScene {
  tiles: DungeonSceneTile[];
  /** The open tiles of the wall, the only ways in (two a gate). */
  entrances: { x: number; y: number }[];
}

/** The height of one step of the relief. */
export const LEVEL_Z = 0.32;

export { tone };

/** The faces of these primitives, coloured from the dungeon palette, darker near the ground. */
export function paint(prims: Prims, rng: () => number, place: (p: V) => V): ColoredFace[] {
  return modelFaces(prims).map((f) => {
    const z = f.pts.reduce((s, p) => s + p[2], 0) / f.pts.length;
    const color = tone(DUNGEON_PALETTE[f.role] ?? "#ff00ff", (0.82 + 0.18 * Math.max(0, Math.min(1, z * 1.6))) * (0.96 + rng() * 0.08));
    return { pts: f.pts.map((p) => place(p as V)), color };
  });
}

const flatTile = (x: number, y: number, z: number, hex: string, k: number, side = 1): ColoredFace => ({
  pts: [[x, y, z], [x + side, y, z], [x + side, y + side, z], [x, y + side, z]],
  color: tone(hex, k),
});
/** Broad soft stains over the ground. */
const toneAt = (tones: readonly [string, string, string], x: number, y: number) => {
  const v = Math.sin(x * 0.37 + Math.sin(y * 0.23) * 2) + Math.cos(y * 0.31 - x * 0.12);
  return DUNGEON_PALETTE[tones[v > 0.75 ? 2 : v < -0.75 ? 1 : 0]];
};

const key = ([x, y]: readonly [number, number]) => `${x},${y}`;

/** The ground laid on the dungeon and about it: each tile of the layout and its colour. */
function coats(o: DungeonLayout, seed: number): Map<string, { x: number; y: number; hex: string }> {
  // a dungeon without a set of its own takes the desert
  const set = GROUND_SETS.find((s) => s.id === o.id) ?? GROUND_SETS.find((s) => s.id === "camp")!, shades = set.shades;
  return new Map(groundAround(set.id, seed, o.ground).map(([x, y, n]) => [key([x, y]), { x, y, hex: shades[(n - SET_FIRST) % 3] }]));
}

/** The whole dungeon in the tiles of the layout; `joins`: wall tiles of a neighbour its wall runs on to. */
export function wholeFaces(o: DungeonLayout, seed: number, joins: readonly (readonly [number, number])[] = []): ColoredFace[] {
  const faces: ColoredFace[] = [], rng = subRng(seed, `scene ${o.id}`), style = DUNGEON_STYLES[o.id];
  // a dungeon that grows: a stream for each detail, so that what did not change is drawn the same
  const own = (what: string) => o.steady ? subRng(seed, `scene ${o.id} ${what}`) : rng;
  const put = (prims: Prims, x: number, y: number, rng: () => number, a = 0, tall = 1, size = 1) => {
    const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    for (const f of paint(prims, rng, ([px, py, pz]) => [(px * c - py * s) * size + x, (px * s + py * c) * size + y, pz * tall * size])) faces.push(f);
  };
  const coat = coats(o, seed), paths = new Set([...o.paths, ...o.ring].map(key)), walls = new Set([...o.wall, ...joins].map(key));
  const built = new Set(o.things.flatMap((t) => Array.from({ length: t.w * t.h }, (_, i) => key([t.x + (i % t.w), t.y + Math.floor(i / t.w)]))));
  const paved = new Set([...o.yards, ...o.courts, ...o.decor.flatMap((d) => d.cells)].map(key));
  for (const [x, y] of o.ground) {
    const k = key([x, y]), path = paths.has(k), rng = own(`ground ${k}`);
    faces.push(flatTile(x, y, -0.02, path ? DUNGEON_PALETTE[style.path[(x * 7 + y * 3) % 5 ? 0 : 1]] : coat.get(k)!.hex, 0.99 + rng() * 0.02));
    if (path && rng() < 0.15) faces.push(flatTile(x + 0.1 + rng() * 0.4, y + 0.1 + rng() * 0.4, -0.01, DUNGEON_PALETTE[style.path[1]], 1, 0.35));
    else if (!path && !paved.has(k) && !built.has(k) && !walls.has(k) && rng() < 0.06) put(style.litter(subRng(seed, `litter ${k}`)), x + 0.2 + rng() * 0.6, y + 0.2 + rng() * 0.6, rng);
  }
  // the flat plazas: paving of one plain light colour, its joints showing, a dark hem where they end
  const yards = new Set(o.yards.map(key));
  for (const [x, y] of o.yards) {
    faces.push(flatTile(x, y, -0.014, style.plaza, 0.86), flatTile(x + 0.05, y + 0.05, -0.012, style.plaza, (x + y) % 2 ? 1 : 0.96, 0.9));
    for (const [dx, dy] of AROUND) {
      if (yards.has(key([x + dx, y + dy]))) continue;
      const x0 = x + (dx > 0 ? 0.84 : 0), x1 = x + (dx < 0 ? 0.16 : 1), y0 = y + (dy > 0 ? 0.84 : 0), y1 = y + (dy < 0 ? 0.16 : 1);
      faces.push({ pts: [[x0, y0, -0.008], [x1, y0, -0.008], [x1, y1, -0.008], [x0, y1, -0.008]], color: tone(style.plaza, 0.62) });
    }
  }
  // the forecourts: a paving of their own before the buildings, or a decor, tile by tile
  const front = FORECOURTS[o.id];
  for (const [x, y] of o.courts) {
    const w = front.wide, m = (1 - w) / 2;
    faces.push(flatTile(x, y, -0.012, DUNGEON_PALETTE[front.joint], 1), flatTile(x + 0.08, y + 0.08, -0.01, DUNGEON_PALETTE[front.slab], (x + y) % 2 ? 1 : 0.93, 0.84), flatTile(x + m, y + m, -0.008, DUNGEON_PALETTE[front.mark], 1, w));
  }
  for (const d of o.decor) for (const [x, y] of d.cells) put(front.decor[d.kind](subRng(seed, `decor ${x},${y}`)), x + 0.5, y + 0.5, own(`decor ${x},${y}`));
  // the ways over the plazas: paved, their edges marked, two tiles wide
  for (const k of paths) {
    const [x, y] = k.split(",").map(Number);
    if (walls.has(k)) continue;
    faces.push(flatTile(x, y, -0.006, DUNGEON_PALETTE[style.path[(x + y) % 2]], 1.08));
    for (const [dx, dy] of AROUND) {
      if (paths.has(key([x + dx, y + dy])) || walls.has(key([x + dx, y + dy]))) continue;
      const x0 = x + (dx > 0 ? 0.86 : 0), x1 = x + (dx < 0 ? 0.14 : 1), y0 = y + (dy > 0 ? 0.86 : 0), y1 = y + (dy < 0 ? 0.14 : 1);
      faces.push({ pts: [[x0, y0, -0.003], [x1, y0, -0.003], [x1, y1, -0.003], [x0, y1, -0.003]], color: tone(DUNGEON_PALETTE[style.path[0]], 0.7) });
    }
  }
  for (const t of o.things) {
    if (t.tiles) {
      for (const c of t.tiles) for (const f of cutTileFaces(c.name, c.turn, c.x, c.y)) faces.push(f);
      continue;
    }
    if (t.parts) {
      // laid tile by tile on its cells; the lap of a tile over the next is left out, the scene cuts by itself
      const laid = cutRuin(t.kind, t.parts.map((p): [number, number] => [(p.x - t.x) / CELL, (p.y - t.y) / CELL]));
      for (const c of laid) {
        const x = t.x + c.x, y = t.y + c.y, snap = (v: number, lo: number) => v < lo && v > lo - 0.007 ? lo : v > lo + 1 && v < lo + 1.007 ? lo + 1 : v;
        for (const f of cutTileFaces(c.name, c.turn, x, y)) faces.push({ ...f, pts: f.pts.map(([a, b, h]): V => [snap(a, x), snap(b, y), h]) });
      }
      continue;
    }
    if (t.kind === "mass") {
      const mass = new Set(t.solid.map(key));
      for (const [x, y] of t.solid) {
        // how far in from the rim, two at most
        const deep = [1, 2].filter((r) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => mass.has(key([x + dx, y + dy])))).length;
        put(style.mass(subRng(seed, `mass ${x},${y}`), deep), x + 0.5, y + 0.5, own(`mass ${x},${y}`));
      }
      continue;
    }
    const prims = turnedThing(DUNGEON_THINGS[t.kind](subRng(seed, `${t.kind} ${t.x},${t.y}`), Math.round(t.w / (t.scale ?? 1))), t.turn);
    put(prims, t.x + t.w / 2, t.y + t.h / 2, own(`${t.kind} ${t.x},${t.y}`), 0, LATE_TALL[t.kind], t.scale);
  }
  const gate = new Set(o.entrances.map(key));
  const beside = new Set(o.gates.flatMap((g) => g.cells.flatMap(([x, y]) => [-1, 1].map((s) => g.side === "south" ? key([x + s, y]) : key([x, y + s])))).filter((k) => !gate.has(k)));
  [...o.wall].sort(([a, b], [c, d]) => Math.atan2(b - o.h / 2, a - o.w / 2) - Math.atan2(d - o.h / 2, c - o.w / 2)).forEach(([x, y], i) => {
    // (counted round the place, which changes as it grows: by the tile then)
    const n = o.steady ? Math.abs(x + y) : i;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (walls.has(key([x + dx, y + dy]))) put(style.wall(subRng(seed, `wall ${x},${y},${dx},${dy}`), n), x + 0.5, y + 0.5, own(`wall ${x},${y},${dx},${dy}`), Math.atan2(dy, dx));
    // the piers of a gate take the place of the posts
    if (!beside.has(key([x, y]))) put(style.post(subRng(seed, `post ${x},${y}`), n), x + 0.5, y + 0.5, own(`post ${x},${y}`));
  });
  for (const g of o.gates) {
    const [x, y] = g.cells[0];
    // the west gate is turned so that its face looks out
    if (g.side === "south") put(style.gate(subRng(seed, "gate s")), x + 1, y + 0.5, own("gate s"));
    else put(style.gate(subRng(seed, "gate w")), x + 0.5, y + 1, own("gate w"), -Math.PI / 2);
  }
  return faces;
}

/** The part of a face on one side of the plane `axis` = `v`: above it (`sign` 1) or below (-1). */
function cut(pts: V[], axis: 0 | 1, v: number, sign: 1 | -1): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], da = (a[axis] - v) * sign, db = (b[axis] - v) * sign;
    if (da >= 0) out.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) out.push(a.map((c, j) => c + ((b[j] - c) * da) / (da - db)) as V);
  }
  return out;
}

const EPS = 1e-6;
/** The tiles a face reaches along one axis; flat on an edge, it goes to the tile behind it. */
function span(pts: V[], axis: 0 | 1, back: number): [number, number] {
  const lo = Math.min(...pts.map((p) => p[axis])), hi = Math.max(...pts.map((p) => p[axis]));
  if (hi - lo < 4 * EPS) return [Math.floor(lo + back * 4 * EPS), Math.floor(lo + back * 4 * EPS)];
  return [Math.floor(lo + EPS), Math.floor(hi - EPS)];
}
/** Which way is into the solid, along x and y: against the normal of the face. */
function behind([a, b, c]: V[]): [number, number] {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [-Math.sign(u[1] * w[2] - u[2] * w[1]), -Math.sign(u[2] * w[0] - u[0] * w[2])];
}

/** An upright face of rock on a side of the tile (x, y), from `z0` to `z1`, about the tile's corner of lowest x and y. */
function drop(x: number, y: number, [dx, dy]: readonly [number, number], z0: number, z1: number, cliff: readonly string[], rng: () => number): ColoredFace[] {
  const [a, b]: V[] = dx < 0 ? [[0, 1, 0], [0, 0, 0]] : dx > 0 ? [[1, 0, 0], [1, 1, 0]] : dy < 0 ? [[0, 0, 0], [1, 0, 0]] : [[1, 1, 0], [0, 1, 0]];
  const out: ColoredFace[] = [], at = (p: V, z: number): V => [p[0] + x, p[1] + y, z];
  // bands of rock, a dark lip on top
  for (let top = z1, i = 0; top > z0 + 1e-6; i++) {
    const low = Math.max(z0, top - (i ? LEVEL_Z : 0.07));
    out.push({ pts: [at(a, low), at(b, low), at(b, top), at(a, top)], color: tone(DUNGEON_PALETTE[cliff[i ? 1 + (i % 2 ? 0 : 1) : 0]], (i ? 0.82 : 0.6) * (0.9 + rng() * 0.2)) });
    top = low;
  }
  return out;
}

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function dungeonScene(id: string, seed: number, size?: DungeonSize, relief?: DungeonRelief): DungeonScene {
  return sceneOf(dungeonLayout(id as DungeonId, seed, size, relief), seed);
}

/** The drawing of a layout already made. */
export function sceneOf(layout: DungeonLayout, seed: number): DungeonScene {
  const { tiles, entrances } = build(layout, seed);
  return { tiles, entrances };
}

/** The scene, and which of its tiles (of the layout) are only ground spread past the fence. */
function build(o: DungeonLayout, seed: number): DungeonScene & { spread: Set<string> } {
  const ox = Math.floor(o.w / 2), oy = Math.floor(o.h / 2);
  const style = DUNGEON_STYLES[o.id], rng = subRng(seed, `drop ${o.id}`), inside = new Set(o.ground.map(key));
  // past the dungeon, the level of its nearest tile: no step at the fence
  const levelAt = (x: number, y: number): number => {
    if (inside.has(key([x, y]))) return o.level[y * o.w + x];
    let best = Infinity, level = 0;
    for (const [a, b] of o.ground) {
      const d = Math.hypot(a - x, b - y);
      if (d < best) best = d, level = o.level[b * o.w + a];
    }
    return level;
  };
  const fall = (x: number, y: number, [dx, dy]: readonly [number, number]) => o.steady ? subRng(seed, `drop ${o.id} ${x},${y},${dx},${dy}`) : rng;
  const tiles = new Map<string, DungeonSceneTile>();
  const tile = (x: number, y: number): DungeonSceneTile => {
    const k = `${x},${y}`;
    let t = tiles.get(k);
    if (!t) tiles.set(k, t = { x: x - ox, y: y - oy, solid: null, level: levelAt(x, y), faces: [] });
    return t;
  };
  const local = (f: ColoredFace, x: number, y: number, z: number): ColoredFace => ({ ...f, pts: f.pts.map(([a, b, c]): V => [a - x - 0.5, b - y - 0.5, c + z]) });
  for (const f of wholeFaces(o, seed)) {
    const back = behind(f.pts), [x0, x1] = span(f.pts, 0, back[0]), [y0, y1] = span(f.pts, 1, back[1]);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      let pts = f.pts;
      if (x > x0) pts = cut(pts, 0, x, 1);
      if (x < x1) pts = cut(pts, 0, x + 1, -1);
      if (y > y0) pts = cut(pts, 1, y, 1);
      if (y < y1) pts = cut(pts, 1, y + 1, -1);
      if (pts.length > 2) {
        const t = tile(x, y);
        t.faces.push(local({ ...f, pts }, x, y, t.level * LEVEL_Z));
      }
    }
  }
  for (const [x, y] of o.wall) tile(x, y).solid = "fence";
  for (const t of o.things) for (const [x, y] of t.solid) tile(x, y).solid = "house";
  for (const d of o.decor) for (const [x, y] of d.cells) tile(x, y).solid = "house";
  for (const [x, y] of o.entrances) tile(x, y).solid = null;
  /** A flat strip along one side of a tile, about its middle. */
  const edge = (dx: number, dy: number, wide: number, z: number, role: string, k: number): ColoredFace[] => {
    const x0 = dx > 0 ? 0.5 - wide : -0.5, x1 = dx < 0 ? -0.5 + wide : 0.5, y0 = dy > 0 ? 0.5 - wide : -0.5, y1 = dy < 0 ? -0.5 + wide : 0.5;
    return [{ pts: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color: tone(DUNGEON_PALETTE[role], k) }];
  };
  for (const [x, y] of o.ground) {
    const t = tile(x, y), z = t.level * LEVEL_Z;
    for (const [dx, dy] of AROUND) {
      const n = inside.has(key([x + dx, y + dy])) ? tile(x + dx, y + dy) : undefined;
      // a step one walks: a light nosing on the high side, a half tread on the low one
      if (n && t.solid === null && n.solid === null && t.level === n.level + 1) {
        t.faces.push(...edge(dx, dy, 0.16, z + 0.006, style.path[1], 1.16));
        n.faces.push(...edge(-dx, -dy, 0.3, z - LEVEL_Z / 2, style.path[1], 1.04));
        for (const f of drop(x, y, [dx, dy], z - LEVEL_Z, z, [style.path[0], style.path[0], style.path[0]], fall(x, y, [dx, dy]))) t.faces.push(local(f, x, y, 0));
        continue;
      }
      const low = levelAt(x + dx, y + dy) * LEVEL_Z;
      if (low < z) for (const f of drop(x, y, [dx, dy], low, z, style.cliff, fall(x, y, [dx, dy]))) t.faces.push(local(f, x, y, 0));
    }
  }
  // past the fence, the ground of the set, also under what only overhangs from the dungeon
  const spread = new Map<string, DungeonSceneTile>();
  for (const [k, c] of coats(o, seed)) {
    if (inside.has(k)) continue;
    const over = tiles.get(k), t = tile(c.x, c.y);
    t.faces.unshift(flatTile(-0.5, -0.5, t.level * LEVEL_Z - 0.02, c.hex, 1));
    if (!over) spread.set(k, t);
  }
  for (const [k, t] of spread) {
    const [x, y] = k.split(",").map(Number);
    for (const [dx, dy] of AROUND) {
      const n = spread.get(key([x + dx, y + dy]));
      if (n && n.level < t.level) for (const f of drop(x, y, [dx, dy], n.level * LEVEL_Z, t.level * LEVEL_Z - 0.02, style.cliff, fall(x, y, [dx, dy]))) t.faces.push(local(f, x, y, 0));
    }
  }
  return { tiles: [...tiles.values()].sort((a, b) => a.y - b.y || a.x - b.x), spread: new Set(spread.keys()), entrances: o.entrances.map(([x, y]) => ({ x: x - ox, y: y - oy })) };
}

/**
 * The whole dungeon in the mountain about it, seen in the game's iso view, `width` px wide at most; its size in tiles.
 */
export function dungeonPicture(id: string, seed: number, width = 1600, size?: DungeonSize): { raster: Raster; w: number; h: number; gates: number } {
  const o = dungeonLayout(id as DungeonId, seed, size), style = DUNGEON_STYLES[o.id], rng = subRng(seed, `land ${o.id}`);
  const scene = build(o, seed), inside = new Set(o.ground.map(key)), coat = coats(o, seed), ox = Math.floor(o.w / 2), oy = Math.floor(o.h / 2);
  const faces: ColoredFace[] = [];
  const height = new Map<string, number>();
  for (const t of scene.tiles) {
    // the ground past the fence is laid with the land, on its own levels
    const k = key([t.x + ox, t.y + oy]);
    if (scene.spread.has(k)) continue;
    if (inside.has(k)) height.set(k, t.level);
    // past the fence, what overhangs without the ground put under it
    for (const f of !inside.has(k) && coat.has(k) ? t.faces.slice(1) : t.faces) faces.push({ ...f, pts: f.pts.map(([a, b, c]): V => [a + t.x + ox + 0.5, b + t.y + oy + 0.5, c]) });
  }
  // the land about: it climbs behind the place and falls away before it
  const R = 6, land = new Map<string, number>(), out = new Set(o.gates.flatMap((g) => g.cells.flatMap(([a, b]) => [1, 2, 3, 4].map((d) => g.side === "south" ? key([a, b - d]) : key([a - d, b])))));
  for (let x = -R; x < o.w + R; x++) for (let y = -R; y < o.h + R; y++) {
    if (height.has(key([x, y]))) continue;
    let best = R + 1, near: [number, number] = [0, 0];
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
      const d = Math.hypot(dx, dy);
      if (d < best && height.has(key([x + dx, y + dy]))) best = d, near = [dx, dy];
    }
    if (best > R) continue;
    const base = height.get(key([x + near[0], y + near[1]]))!, back = -(near[0] + near[1]) / best;
    const bumps = Math.sin(x * 0.5 + Math.sin(y * 0.31) * 2) + Math.cos(y * 0.43 - x * 0.2);
    // flat over the painted ground, the mountain starts past it
    const z = out.has(key([x, y])) || coat.has(key([x, y])) ? base : base + Math.round((back > 0.3 ? best * 1.1 + bumps * 1.4 : -best * 0.8 + bumps * 0.6) - 0.5);
    land.set(key([x, y]), z);
  }
  const floor = Math.min(0, ...land.values()) - 1;
  for (const [k, l] of land) {
    const [x, y] = k.split(",").map(Number), z = l * LEVEL_Z, way = out.has(k);
    faces.push(flatTile(x, y, z - 0.02, way ? DUNGEON_PALETTE[style.path[0]] : coat.get(k)?.hex ?? toneAt(style.ground, x, y), way ? 0.9 : coat.has(k) ? 0.99 + rng() * 0.02 : (l > 4 ? 0.64 : 0.56) + rng() * 0.05));
    for (const d of [[-1, 0], [0, -1], [1, 0], [0, 1]] as const) {
      const n = key([x + d[0], y + d[1]]), low = (land.get(n) ?? height.get(n) ?? floor) * LEVEL_Z;
      if (low < z - 0.02) faces.push(...drop(x, y, d, low, z - 0.02, style.cliff, rng));
    }
    if (!way && rng() < 0.12) for (const f of paint([rock(style.cliff[0], 0, 0, 0.1, 0.3 + rng() * 0.3, 0.3, 0.25 + rng() * 0.3, rng, 0.35, 0)], rng, ([a, b, c]) => [a + x + 0.5, b + y + 0.5, c + z])) faces.push(f);
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of faces) {
    for (const p of f.pts) {
      const [x, y] = projectModel(p, 0);
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
  }
  // 64 px a tile along the sheets: scaled down to fit
  const k = Math.min(1, (width - 24) / (x1 - x0));
  const scaled = faces.map((f) => ({ pts: f.pts.map(([a, b, c]): V => [a * k, b * k, c * k]), color: f.color }));
  let X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
  for (const f of scaled) {
    for (const p of f.pts) {
      const [x, y] = projectModel(p, 0);
      X0 = Math.min(X0, x), X1 = Math.max(X1, x), Y0 = Math.min(Y0, y), Y1 = Math.max(Y1, y);
    }
  }
  const mesh = facesToMesh(scaled.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => scaled[i].color);
  const raster = renderMesh(mesh, { supersample: 2 }, { w: Math.ceil(X1 - X0) + 24, h: Math.ceil(Y1 - Y0) + 24, dx: 12 - X0, dy: 12 - Y0 });
  return { raster, w: o.w, h: o.h, gates: o.gates.length };
}

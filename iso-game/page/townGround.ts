/**
 * The ground of a growing quarter, painted under its pictures (none is redrawn): under a path or a court the colour of
 * its own paving, under what is built a darker one, under gardens and plants a fresh green, and the holes the quarter
 * closes round are filled. A village (ages 1 to 3) keeps its round paths: only what its tiles close round is painted,
 * in one earth, with the land's soft join. Pure.
 */
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";

export type TownKind = "path" | "building" | "garden";
export interface TownTile {
  x: number;
  y: number;
  ground: TownKind;
  color: [number, number, number];
  /** Meets the land by its soft join, not by a kerb (a village). */
  soft?: true;
}

/** Tiles a quarter closes round, or a notch of one tile: not its own. */
export interface TownHole {
  tiles: { x: number; y: number }[];
  ground: "path" | "garden";
}
/** A hole of this many tiles at most is paved; a larger one is a garden, unless paving is all round it. */
const SMALL = 3;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/**
 * The mean colour of each paving, measured on the full tiles of its sheet (img/asset-gen/voxel-kit/3d-<name>.png), the
 * green tufts left out. craft1 has a yard only, mostly grass: the earth of the other old yards.
 */
export const PAVINGS: Record<string, number> = {
  home1_ground: 0xa9885b, home2_ground: 0x95774d, home3_ground: 0x9b8869, home4_ground: 0x958a74, home5_ground: 0x908c84, home6_ground: 0xd2c4b3,
  craft1_yard: 0x8f7551, craft2_path: 0x95815a, craft3_path: 0x75716a, craft4_ground: 0x79655b, craft5_ground: 0x666369, craft6_ground: 0xc7beac,
  research1_ground: 0x836648, research2_ground: 0x92846c, research3_ground: 0xb7aa8c, research4_ground: 0xbfb5a0, research5_ground: 0xc7bdab,
  store1_path: 0x89775b, store1_way: 0x8e7c5d, store2_path: 0x95815a, store2_way: 0x927e58,
  warehouse3_path: 0x777165, warehouse3_way: 0x726d61, warehouse4_path: 0x958c7a, warehouse4_way: 0x8e8674, store5_ground: 0xbeb4a0,
};
const EARTH = 0x8f7551;
/** The green of the gardens: a lawn lighter and fresher than the meadow, so it is not taken for a shadow. */
const GARDEN = 0x9cc650;
/** The land of grass, that a village's gardens stay close to. */
const MEADOW = 0x7dad49;

const FLOOR = /^3d-([a-z0-9]+)_(?:[a-z]+_top_|link_)?(yard|ground|path|way)(?:_|#|$)/;
const GREEN = /_(plants|trees?|garden|orchard|patch|garth|herbs|palm|thing|shade)(_|-|#|$)/;

const rgb = (c: number): [number, number, number] => [c >> 16 & 255, c >> 8 & 255, c & 255];
const mix = (a: number, b: number, k: number): [number, number, number] => {
  const to = rgb(b);
  return rgb(a).map((v, i) => Math.round(v + (to[i] - v) * k)) as [number, number, number];
};

/** The paving this tile shows, "home4_ground"; a yard takes the path of its kit. null: none known. */
function pavingOf(t: LayoutTile): string | null {
  for (const i of t.items) {
    const m = !i.up && FLOOR.exec(i.key);
    if (!m) continue;
    const name = [`${m[1]}_${m[2]}`, `${m[1]}_path`, `${m[1]}_ground`].find((n) => n in PAVINGS);
    if (name) return name;
  }
  return null;
}

const key = (x: number, y: number): string => `${x},${y}`;

/**
 * The empty tiles the tiles of `town` close round (not reached from outside), by group; with `notches`, those closed on
 * three sides too. `taken`: a tile that is not to be filled.
 */
export function townHoles(town: ReadonlyMap<string, TownKind>, notches: boolean, taken: (x: number, y: number) => boolean): TownHole[] {
  if (!town.size) return [];
  const at = [...town.keys()].map((k) => k.split(",").map(Number));
  const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const seen = new Set<string>(), holes: TownHole[] = [];
  /** The empty tiles joined to this one, and the town tiles along them. */
  const spread = (x: number, y: number) => {
    const tiles = [{ x, y }], along: TownKind[] = [];
    seen.add(key(x, y));
    for (let i = 0; i < tiles.length; i++) {
      for (const [a, b] of SIDES) {
        const u = tiles[i].x + a, v = tiles[i].y + b, k = key(u, v), kind = town.get(k);
        if (kind) along.push(kind);
        else if (u >= x0 && u <= x1 && v >= y0 && v <= y1 && !seen.has(k)) seen.add(k), tiles.push({ x: u, y: v });
      }
    }
    return { tiles, along };
  };
  const add = (tiles: TownHole["tiles"], along: TownKind[]) => {
    const free = tiles.filter((t) => !taken(t.x, t.y));
    if (free.length) holes.push({ tiles: free, ground: tiles.length <= SMALL || along.every((k) => k === "path") ? "path" : "garden" });
  };
  spread(x0, y0);
  const outside = [...seen];
  for (let x = x0 + 1; x < x1; x++) {
    for (let y = y0 + 1; y < y1; y++) {
      if (town.has(key(x, y)) || seen.has(key(x, y))) continue;
      const { tiles, along } = spread(x, y);
      add(tiles, along);
    }
  }
  if (!notches) return holes;
  for (const k of outside) {
    const [x, y] = k.split(",").map(Number), along = SIDES.flatMap(([a, b]) => town.get(key(x + a, y + b)) ?? []);
    if (along.length >= 3) add([{ x, y }], along);
  }
  return holes;
}

/**
 * The painted ground of one quarter: its tiles that take one, and its holes. `taken`: a tile something else stands on,
 * never filled.
 */
export function townGround(tiles: readonly LayoutTile[], taken: (x: number, y: number) => boolean = () => false): TownTile[] {
  const pavings = tiles.map(pavingOf), count = new Map<string, number>();
  for (const p of pavings) if (p) count.set(p, (count.get(p) ?? 0) + 1);
  // the paving most laid: under the bare courts, the holes, and what the other colours follow
  const most = [...count].sort((a, b) => b[1] - a[1])[0]?.[0], main = PAVINGS[most ?? ""] ?? EARTH;
  const village = !most || /[123]_/.test(most);
  // quieter than the paving (towards a grey of the same light) and darker
  const [r, g, b] = rgb(main), grey = Math.round((r + g + b) / 3) * 0x10101;
  const built = mix(main, grey, 0.25).map((v) => Math.round(v * 0.84)) as [number, number, number], garden = village ? mix(GARDEN, MEADOW, 0.35) : mix(GARDEN, main, 0.08);
  const soft = village ? { soft: true as const } : {};
  const kinds = new Map(tiles.map((t, i): [string, TownKind] => {
    const green = !t.solid && t.items.some((it) => GREEN.test(it.key));
    return [key(t.x, t.y), pavings[i] ? "path" : green ? "garden" : t.walk ? "path" : "building"];
  }));
  const around = (x: number, y: number) => SIDES.filter(([a, b]) => kinds.has(key(x + a, y + b))).length;
  // a tree or a plant alone at the edge stays in the meadow, and so no tooth sticks out
  const loose = tiles.filter((t, i) => !pavings[i] && !t.solid);
  for (let more = true; more;) {
    more = false;
    for (const t of loose) if (around(t.x, t.y) < 2) more = kinds.delete(key(t.x, t.y)) || more;
  }
  const own = new Set(tiles.map((t) => key(t.x, t.y)));
  const holes = townHoles(kinds, !village, (x, y) => own.has(key(x, y)) || taken(x, y));
  const inside = new Set([...kinds.keys(), ...holes.flatMap((h) => h.tiles.map((t) => key(t.x, t.y)))]);
  const out: TownTile[] = [];
  tiles.forEach((t, i) => {
    const ground = kinds.get(key(t.x, t.y)), paving = pavings[i];
    if (!ground || (village && SIDES.some(([a, b]) => !inside.has(key(t.x + a, t.y + b))))) return;
    // a village has one earth: nothing darker under what stands on it
    const color = ground === "garden" ? garden : ground === "building" && !village ? built : rgb(paving ? PAVINGS[paving] : main);
    out.push({ x: t.x, y: t.y, ground: village && ground === "building" ? "path" : ground, color, ...soft });
  });
  for (const h of holes) for (const { x, y } of h.tiles) out.push({ x, y, ground: h.ground, color: h.ground === "garden" ? garden : rgb(main), ...soft });
  return out;
}

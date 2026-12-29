/**
 * An outpost drawn tile by tile, so that the game can bake one sprite per tile: the layout of
 * building/grow/families/outpostGraph.ts in the blocks and the style of its people (kits/outposts.ts). Faces that cross the edge
 * of a tile are cut there. Pure, the same for the same (people, seed, size).
 */
import { subRng } from "../../asset/voxelEnv/params.ts";
import { modelFaces } from "../../asset/voxelEnv/stylize.ts";
import { blockTiles, type Outpost, outpostLayout } from "../building/grow/families/outpostGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "../building/grow/families/outpostKinds.ts";
import { type CellHouse, cellHouseDraw } from "./kits/forestHouses.ts";
import { OUTPOST_BLOCKS, OUTPOST_PALETTE, OUTPOST_STYLES, outpostGround } from "./kits/outposts.ts";
import type { ColoredFace } from "./types.ts";

type V = [number, number, number];
type Prims = Parameters<typeof modelFaces>[0];

/** What stops a walker: a house (with its add-ons and turrets) or the fence; null: open (ways, court, gate, yards). */
export type OutpostSolid = "house" | "fence" | null;
export interface OutpostSceneTile {
  /** The tile, from the outpost centre. */
  x: number;
  y: number;
  solid: OutpostSolid;
  /** The sides the fence runs along (`LayoutTile.walls`): a path on the tile does not open them. */
  walls?: number;
  /** About the centre of the tile. */
  faces: ColoredFace[];
}

/** The faces of these primitives, coloured from the outpost palette, darker near the ground. */
export function outpostPaint(prims: Prims, rng: () => number, place: (p: V) => V = (p) => p, mirror = false, bare?: ReadonlySet<string>): ColoredFace[] {
  // `bare`: the roles of the soil, not drawn when they lie flat on it: the ground of the place is under
  return modelFaces(prims).filter((f) => !bare?.has(f.role) || f.pts.some((p) => p[2] > 0.035)).map((f) => {
    const hex = OUTPOST_PALETTE[f.role] ?? "#ff00ff", z = f.pts.reduce((s, p) => s + p[2], 0) / f.pts.length;
    const k = (0.87 + 0.13 * Math.max(0, Math.min(1, z * 2))) * (0.97 + rng() * 0.06);
    const color = [1, 3, 5].map((i) => Math.min(1, (parseInt(hex.slice(i, i + 2), 16) / 255) * k)) as V;
    const pts = f.pts.map((p) => place(p as V));
    return { pts: mirror ? pts.reverse() : pts, color };
  });
}

/** The map tile of the layout that stands at the centre, the (0, 0) of the scene. */
export function outpostOrigin(o: Outpost): [number, number] {
  const mid = (i: 0 | 1) => Math.floor((Math.min(...o.ground.map((t) => t[i])) + Math.max(...o.ground.map((t) => t[i]))) / 2);
  return [mid(0), mid(1)];
}

/** House `i` of an outpost: the ground under it, its footing and itself; `rng` shades its faces. */
export function outpostHouse(people: OutpostPeople, h: CellHouse, i: number, seed: number, rng: () => number): ColoredFace[] {
  const style = OUTPOST_STYLES[people];
  const stains = new Set([style.soil, ...style.spots.filter((r) => r !== "earth" && r !== "roughB")]), bare = style.under === "open" ? stains : new Set([style.soil]);
  return [
    ...h.cells.flatMap(([x, y]) => outpostPaint(outpostGround(style, style.under, subRng(seed, `under ${x},${y}`)), rng, ([a, b, c]) => [a + x + 0.5, b + y + 0.5, c], false, bare)),
    ...outpostPaint(style.base?.(h, subRng(seed, `base ${i}`)) ?? [], rng),
    ...outpostPaint(style.hall?.(h, subRng(seed, `house ${i}`), i) ?? cellHouseDraw(h, subRng(seed, `house ${i}`), style.house), rng, ([a, b, c]) => [a, b, c + (style.floor ?? 0)]),
  ];
}

/** The whole outpost in the tiles of the layout. */
function wholeFaces(o: Outpost, seed: number): ColoredFace[] {
  const faces: ColoredFace[] = [], rng = subRng(seed, `scene ${o.people}`), style = OUTPOST_STYLES[o.people];
  const put = (list: ColoredFace[]) => { for (const f of list) faces.push(f); };
  const at = (dx: number, dy: number, dz = 0) => ([x, y, z]: V): V => [x + dx, y + dy, z + dz];
  const key = ([x, y]: readonly [number, number]) => `${x},${y}`;
  const built = new Set(o.blocks.flatMap((b) => blockTiles(b).map(key))), paths = new Set(o.paths.map(key)), square = new Set(o.square.map(key));
  const walk = new Set([...paths, ...square]);
  // the soil of the people, and its stains: the ways keep their own
  const soil = new Set([style.soil]), stains = new Set([style.soil, ...style.spots.filter((r) => r !== "earth" && r !== "roughB")]);
  o.houses.forEach((h, i) => {
    for (const [x, y] of h.cells) built.add(`${x},${y}`);
    put(outpostHouse(o.people, h, i, seed, rng));
  });
  o.turrets.forEach(([x, y]) => {
    built.add(`${x},${y}`);
    put(outpostPaint(outpostGround(style, style.under, subRng(seed, "turret")), rng, at(x + 0.5, y + 0.5), false, style.under === "open" ? stains : soil));
    put(outpostPaint(style.turret(subRng(seed, "turret")), rng, at(x + 0.5, y + 0.5)));
  });
  for (const [x, y] of o.ground) {
    const k = `${x},${y}`;
    if (built.has(k)) continue;
    const what = square.has(k) ? "square" : paths.has(k) ? "path" : "open";
    const alongX = (walk.has(`${x - 1},${y}`) || walk.has(`${x + 1},${y}`)) && !walk.has(`${x},${y - 1}`) && !walk.has(`${x},${y + 1}`);
    put(outpostPaint(outpostGround(style, what, subRng(seed, `ground ${k}`), alongX), rng, at(x + 0.5, y + 0.5), false, what === "open" ? stains : soil));
  }
  o.blocks.forEach((b, i) => {
    // the same kind a second time is drawn anew
    const prims = OUTPOST_BLOCKS[b.kind](subRng(7 + i, b.kind)), c = [1, 0, -1, 0][b.turn], s = [0, 1, 0, -1][b.turn];
    put(outpostPaint(prims, rng, ([x, y, z]) => { const mx = b.mirror ? -x : x; return [mx * c - y * s + b.x + 1, mx * s + y * c + b.y + 1, z]; }, b.mirror, stains));
  });
  // the fence, a little inside the edge: shorter at an outer corner, longer at an inner one, a post at each turn
  const IN = 0.14;
  const before = new Map(o.fence.map((r) => [key(r.b), r]));
  const turnOf = (c: "outer" | "inner" | null | undefined) => c === "outer" ? -IN : c === "inner" ? IN : 0;
  for (const r of o.fence) {
    const ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1];
    const prev = before.get(key(r.a)), start = -0.5 - turnOf(prev?.corner), end = 0.5 + turnOf(r.corner);
    // inward: to the left of the way along the side
    const mx = (r.a[0] + r.b[0]) / 2 - uy * IN, my = (r.a[1] + r.b[1]) / 2 + ux * IN;
    const place = ([x, y, z]: V): V => [mx + x * ux - y * uy, my + x * uy + y * ux, z];
    put(outpostPaint(style.fence(subRng(seed, `fence ${r.a} ${r.b}`), start, end), rng, place));
    if (r.corner) {
      const [px, py] = place([end, 0, 0]);
      put(outpostPaint(style.post(subRng(seed, `post ${r.b}`)), rng, at(px, py)));
    }
  }
  put(outpostPaint(style.gate(subRng(seed, "gate")), rng, at(0, IN)));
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

/** Faces cut at the edges of the tiles: what each tile holds, about its middle. */
export function splitTiles(faces: ColoredFace[]): { x: number; y: number; faces: ColoredFace[] }[] {
  const tiles = new Map<string, { x: number; y: number; faces: ColoredFace[] }>();
  for (const f of faces) {
    const back = behind(f.pts), [x0, x1] = span(f.pts, 0, back[0]), [y0, y1] = span(f.pts, 1, back[1]);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      let pts = f.pts;
      if (x > x0) pts = cut(pts, 0, x, 1);
      if (x < x1) pts = cut(pts, 0, x + 1, -1);
      if (y > y0) pts = cut(pts, 1, y, 1);
      if (y < y1) pts = cut(pts, 1, y + 1, -1);
      if (pts.length <= 2) continue;
      if (!tiles.has(`${x},${y}`)) tiles.set(`${x},${y}`, { x, y, faces: [] });
      tiles.get(`${x},${y}`)!.faces.push({ ...f, pts: pts.map(([a, b, c]): V => [a - x - 0.5, b - y - 0.5, c]) });
    }
  }
  return [...tiles.values()];
}

export function outpostScene(people: string, seed: number, size: number): { tiles: OutpostSceneTile[] } {
  if (!(people in OUTPOSTS)) throw new Error(`no outpost for ${people}`);
  const o = outpostLayout(people as OutpostPeople, seed, size), [ox, oy] = outpostOrigin(o);
  const tiles = new Map<string, OutpostSceneTile>();
  const tile = (x: number, y: number): OutpostSceneTile => {
    const id = `${x},${y}`;
    if (!tiles.has(id)) tiles.set(id, { x: x - ox, y: y - oy, solid: null, faces: [] });
    return tiles.get(id)!;
  };
  for (const part of splitTiles(wholeFaces(o, seed))) tile(part.x, part.y).faces = part.faces;
  // the fence first, then the open tiles and the houses over it
  for (const r of o.fence) {
    const ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1];
    const t = tile(Math.floor((r.a[0] + r.b[0]) / 2 - uy / 2), Math.floor((r.a[1] + r.b[1]) / 2 + ux / 2));
    t.solid = "fence";
    // outward is (uy, -ux): +x, +y, -x, -y
    t.walls = (t.walls ?? 0) | (uy > 0 ? 1 : ux < 0 ? 2 : uy < 0 ? 4 : 8);
  }
  for (const [x, y] of [...o.paths, ...o.square, [-1, 0], [0, 0]]) tile(x, y).solid = null;
  const houses = [...o.houses.flatMap((h) => h.cells), ...o.turrets, ...o.blocks.filter((b) => b.role === "annex").flatMap(blockTiles)];
  for (const [x, y] of houses) tile(x, y).solid = "house";
  return { tiles: [...tiles.values()].sort((a, b) => a.y - b.y || a.x - b.x) };
}

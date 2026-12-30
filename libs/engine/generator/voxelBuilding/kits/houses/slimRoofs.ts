/**
 * The roofs of the houses two tiles wide (slimHouse.ts). A roof group is a cross-section (`PROFILE`): two tiles of one
 * group share an edge, so there the heights must be the same. All the rest is the trade's: what it lays on the slopes, whether
 * its end is a hip or a gable, what stands on the deck. Four families of section: slopes (straight, rounded or broken), a
 * flat deck behind a parapet, and low slopes under a glazed lantern. Pure.
 */
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../model/edges.ts";
import { turnPrim } from "../../model/parts.ts";
import type { TileShape } from "../../types.ts";
import { rod } from "../camp/camp.ts";
import { box } from "../drawing/hameauOutils.ts";
import { hash } from "../harvest/trades/logWalls.ts";

export type RoofGroup =
  | "thatch" | "hide" | "nursery" | "hearth" | "barn" | "crop" | "timber2" | "stone2" | "fire2" | "brick3" | "iron3" | "works4" | "vault6"
  | "cache1" | "shed2" | "grain2" | "hall3" | "vault3" | "trade4" | "salt4" | "deck6" | "drum6" | "carry3" | "relay2";

/** A cross-section, from the eave (d = 0) to the ridge (d = 1 + EAVE): the roof is under every line z = a d + b. */
export interface RoofProfile {
  lines: readonly (readonly [number, number])[];
  /** How much taller than 1 the walls are. */
  lift?: number;
  /** A flat deck: the height of the parapet along its outer sides. */
  parapet?: number;
  /** A lantern along the ridge: its glazed walls stand `from` in from the eave and rise by `up`. */
  lantern?: { from: number; up: number; pitch: number };
  /** Nothing but the section and its covering: the trade draws the edges itself (the stores of ages 1 and 6). */
  bare?: boolean;
  /** The radius of the outer corners. */
  round?: number;
}

/** The eave of walls 1 high (their base is 0.16), and the overhang. */
export const Z1 = 1.16, EAVE = 0.06;

export const PROFILE: Readonly<Record<RoofGroup, RoofProfile>> = {
  // age 1: rounded like a haystack; a tent; a low trellis
  thatch: { lines: [[1.55, 0], [0.95, 0.2], [0.42, 0.6]] },
  hide: { lines: [[0.85, 0]] },
  nursery: { lines: [[0.5, 0]] },
  // the farm: a tall hearth roof, the broken slopes of a barn, a steep thatch
  hearth: { lines: [[0.8, 0]] },
  barn: { lines: [[1.65, 0], [0.5, 0.48]] },
  crop: { lines: [[0.95, 0]] },
  // workshops of age 2: steep shingles, stone terraces, low tiles
  timber2: { lines: [[1, 0]] },
  stone2: { lines: [[0, 0.05]], lift: 0.12, parapet: 0.17 },
  fire2: { lines: [[0.6, 0]] },
  // age 3: tall brick blocks with a deck, iron halls with a lantern
  brick3: { lines: [[0, 0.05]], lift: 0.74, parapet: 0.2 },
  iron3: { lines: [[0.42, 0]], lift: 0.5, lantern: { from: 0.5, up: 0.36, pitch: 0.42 } },
  // workshops of age 4: the pitched copper and glass roof of the city's works; of age 6: a low rounded shell
  works4: { lines: [[0.74, 0]], lift: 0.4 },
  vault6: { lines: [[1.25, 0], [0.7, 0.21], [0.22, 0.55]], lift: 0.45, bare: true },
  // the stores. Age 1: a floor of poles on stilts; age 2: a low shed, a tall granary on feet
  cache1: { lines: [[0, 0.05]], bare: true },
  shed2: { lines: [[0.52, 0]] },
  grain2: { lines: [[1.12, 0]], lift: 0.62 },
  // age 3: a high hall roof, a barrel vault of stone
  hall3: { lines: [[1.12, 0]], lift: 0.6 },
  vault3: { lines: [[1.5, 0], [0.75, 0.21], [0.2, 0.52]], lift: 0.42 },
  // age 4: two storeys more under slate or glass; low walls under a huge roof
  // the posts of those who carry: the quay and the cart shed (age 3), the porters' relay (age 2), a little taller than a shed
  carry3: { lines: [[0.86, 0]], lift: 0.34 },
  relay2: { lines: [[0.76, 0]], lift: 0.22 },
  trade4: { lines: [[0.86, 0]], lift: 1.2 },
  salt4: { lines: [[1.9, 0]], lift: 0.06 },
  // age 6: flat decks with round corners, high or low
  deck6: { lines: [[0, 0.05]], lift: 1.5, bare: true, round: 0.42 },
  drum6: { lines: [[0, 0.05]], lift: 0.02, bare: true, round: 0.42 },
};

/** A tile's roof: its section, and the sides it slopes down to (a gable end does not slope to its front, N). */
export interface RoofTile {
  shape: TileShape;
  group: RoofGroup;
  slopes: readonly number[];
  gable: boolean;
  /** The height of the eave. */
  z1: number;
}

export const NORMAL = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const outers = (shape: TileShape) => [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));

export function roofTile(shape: TileShape, group: RoofGroup, gable = false): RoofTile {
  return { shape, group, gable, slopes: outers(shape).filter((s) => !gable || s !== 0), z1: Z1 + (PROFILE[group].lift ?? 0) };
}

const heightAt = (group: RoofGroup, d: number): number => Math.min(...PROFILE[group].lines.map(([a, b]) => a * d + b));
/** How high the slopes rise over the eave, without the lantern. */
export const riseOf = (group: RoofGroup): number => heightAt(group, 1 + EAVE);
/** The top of the roof along the middle of the house, lantern included. */
export function ridgeZ(group: RoofGroup): number {
  const { lift = 0, lantern } = PROFILE[group];
  return Z1 + lift + (lantern ? heightAt(group, lantern.from) + lantern.up + lantern.pitch * (1 + EAVE - lantern.from) : riseOf(group));
}

/** How far (x, y) is from the eave. */
function inward(t: RoofTile, x: number, y: number): number {
  const d = NORMAL.map(([nx, ny]) => nx * x + ny * y);
  let h = 1 + EAVE;
  for (const s of t.slopes) h = Math.min(h, 0.5 + EAVE - d[s]);
  for (const c of t.shape.notches) h = Math.min(h, Math.max(0.5 - d[c], 0.5 - d[(c + 1) % 4]) + EAVE);
  return h;
}
/** The height of the slopes at (x, y) of a tile: to lay things on them. */
export const surfaceZ = (t: RoofTile, x: number, y: number): number => t.z1 + heightAt(t.group, inward(t, x, y));

type Plane = [number, number, number, number];
/** How far a gable's slopes stand out over its front. */
const VERGE = 0.12;
/** The tile's box, over its outer sides by the eave. */
function bounds(t: RoofTile, front = VERGE): Plane[] {
  const o = (s: number) => (isOuter(t.shape.sides[s]) ? (t.gable && s === 0 ? front : EAVE) : 0);
  return [[-1, 0, 0, 0.5 + o(3)], [1, 0, 0, 0.5 + o(1)], [0, -1, 0, 0.5 + o(0)], [0, 1, 0, 0.5 + o(2)], ...rounding(t.shape, PROFILE[t.group].round ?? 0)];
}
/** The planes that round the outer corner of a tile, `grow` out of its walls: none on a straight side. */
export function rounding(shape: TileShape, r: number, grow = EAVE): Plane[] {
  const on = outers(shape), out: Plane[] = [];
  if (r <= 0) return out;
  for (const s of on) {
    if (!on.includes((s + 1) % 4)) continue;
    const a = NORMAL[s], b = NORMAL[(s + 1) % 4], c = 0.5 + grow - r;
    for (let i = 1; i < 6; i++) {
      const u = Math.cos((i / 6) * Math.PI / 2), v = Math.sin((i / 6) * Math.PI / 2), x = a[0] * u + b[0] * v, y = a[1] * u + b[1] * v;
      out.push([x, y, 0, x * (a[0] + b[0]) * c + y * (a[1] + b[1]) * c + r]);
    }
  }
  return out;
}
/** The sets of slopes whose union is the roof: one, or the two of an inner corner. */
const choices = (t: RoofTile): number[][] => t.shape.notches.length ? [[t.shape.notches[0]], [(t.shape.notches[0] + 1) % 4]] : [[...t.slopes]];
const under = (s: number, a: number, b: number, z1: number): Plane => [a * NORMAL[s][0], a * NORMAL[s][1], 1, z1 + b + a * (0.5 + EAVE)];

/** The slopes as solids from the eave up. */
function solids(t: RoofTile, role: string, lift = 0, front = VERGE): HullPrim[] {
  const z = t.z1 + lift, lines = PROFILE[t.group].lines;
  return choices(t).map((sides) => ({
    shape: "hull", role,
    planes: [...bounds(t, front), [0, 0, -1, -z], [0, 0, 1, z + riseOf(t.group)], ...sides.flatMap((s) => lines.map(([a, b]) => under(s, a, b, z)))],
  }));
}
/** The slopes of a gable end as boards `thick` deep, one for each line of the section. */
function boards(t: RoofTile, role: string, lift = 0, thick = 0.1): HullPrim[] {
  const lines = PROFILE[t.group].lines, z = t.z1 + lift;
  return t.slopes.flatMap((s) =>
    lines.map(([a, b], i): HullPrim => {
      const from = i ? (b - lines[i - 1][1]) / (lines[i - 1][0] - a) : 0, to = i < lines.length - 1 ? (lines[i + 1][1] - b) / (a - lines[i + 1][0]) : 1 + EAVE;
      const [nx, ny] = NORMAL[s], top = under(s, a, b, z);
      return { shape: "hull", role, planes: [...bounds(t), top, [-top[0], -top[1], -1, -top[3] + thick + lift], [nx, ny, 0, 0.5 + EAVE - from], [-nx, -ny, 0, to - 0.5 - EAVE]] };
    })
  );
}
/** The slopes of a tile over its group's section (the boards of a gable, else solids). */
export const slopeHulls = (t: RoofTile, role: string, lift = 0): HullPrim[] => t.gable && t.slopes.length && riseOf(t.group) > 0.1 ? boards(t, role, lift) : solids(t, role, lift);

export const ALL = [-0.7, 0.7, -0.7, 0.7];
/** A piece of covering: the slopes inside x0..x1, y0..y1 and between the heights `a` and `b` over the eave, `lift` proud. */
export function roofPatch(t: RoofTile, role: string, [x0, x1, y0, y1]: number[], a: number, b: number, lift: number): Primitive[] {
  const at = [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]].map(([x, y]) => surfaceZ(t, x, y) - t.z1);
  // out of reach: nothing of the slope is in this window at this height
  if (!t.shape.notches.length && (Math.min(...at) > b + 0.001 || Math.max(...at) < a - 0.001)) return [];
  return slopeHulls(t, role, lift).map((h) => ({
    ...h,
    planes: [...h.planes, [0, 0, -1, -(t.z1 + lift + a)], [0, 0, 1, t.z1 + lift + b], [-1, 0, 0, -x0], [1, 0, 0, x1], [0, -1, 0, -y0], [0, 1, 0, y1]] as HullPrim["planes"],
  }));
}

/** A course between two parts (0 the eave, 1 the ridge) of the slope, cut in tufts of unequal length. */
export function ragged(t: RoofTile, roles: string[], from: number, to: number, lift: number, n = 8, drop = 0.07): Primitive[] {
  const out: Primitive[] = [], w = 1.24 / n, k = riseOf(t.group);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = -0.62 + i * w, y = -0.62 + j * w;
      out.push(...roofPatch(t, roles[(i + j) % roles.length], [x, x + w, y, y + w], (from + hash(i, j) * drop) * k, to * k, lift + hash(j + 7, i) * 0.02));
    }
  }
  return out;
}
/** Loose ends hanging under the eaves. */
export function fringe(t: RoofTile, roles: string[], n = 11, len = 0.09): Primitive[] {
  return t.slopes.flatMap((s) => {
    const [nx, ny] = NORMAL[s];
    return Array.from({ length: n }, (_, i) => {
      const u = -0.5 + (i + 0.5) / n, l = len * (0.4 + hash(i, s));
      return box(roles[i % roles.length], nx ? 0.03 : 0.8 / n, nx ? 0.8 / n : 0.03, l, nx * 0.565 - ny * u, ny * 0.565 + nx * u, t.z1 + 0.04 - l);
    });
  });
}
/** Thin lines along the eaves, at these parts of the slope: rows of tiles, shingles, sheets. */
export const rows = (t: RoofTile, role: string, at: number[], width = 0.05, lift = 0.012): Primitive[] =>
  at.flatMap((a) => roofPatch(t, role, ALL, a * riseOf(t.group), (a + width) * riseOf(t.group), lift));
/** Ribs down the slope, `n` to a tile: seams of sheet metal, battens, poles. */
export function ribs(t: RoofTile, role: string, n: number, width = 0.03, lift = 0.025): Primitive[] {
  const out: Primitive[] = [], k = riseOf(t.group);
  const sides = t.shape.notches.length ? [3, 0] : t.slopes, sign = t.shape.notches.length ? -1 : 1;
  for (const s of sides) {
    for (let i = 0; i < n; i++) {
      const u = -0.5 + (i + 0.5) / n, w = width / 2;
      const win = s % 2 ? [-0.7, 0.7, u - w, u + w] : [u - w, u + w, -0.7, 0.7];
      for (const p of roofPatch(t, role, win, 0, k, lift) as HullPrim[]) {
        // a rib stops where another slope begins (at a hip, at a valley)
        const [nx, ny] = NORMAL[s], planes = [...p.planes];
        for (const o of sides) if (o !== s) planes.push([sign * (NORMAL[o][0] - nx), sign * (NORMAL[o][1] - ny), 0, 0]);
        out.push({ ...p, planes });
      }
    }
  }
  return out;
}

/** The covering of each group, for the trades that do not bring their own. */
export const COVER: Record<RoofGroup, (t: RoofTile) => Primitive[]> = {
  thatch: (t) => [
    ...ragged(t, ["thatchDark"], -0.03, 0.26, 0.05), ...ragged(t, ["thatchLight", "thatchCrown"], 0.32, 0.6, 0.035), ...ragged(t, ["thatchLight", "thatchDark"], 0.68, 1, 0.03),
    ...fringe(t, ["thatchDark", "thatchLight"]),
  ],
  hide: (t) => {
    const out: Primitive[] = [];
    // four large hide patches, stitched with bone and rope
    const quarters = [[-0.6, 0, -0.6, 0], [0, 0.6, -0.6, 0], [-0.6, 0, 0, 0.6], [0, 0.6, 0, 0.6]];
    quarters.forEach((q, i) => out.push(...roofPatch(t, i === 1 || i === 2 ? "hideHB" : "hideH", q, 0, 1.1, 0.025)));
    for (let i = 0; i < 9; i++) {
      const u = -0.5 + i * 0.125, role = i % 2 ? "bone" : "rope";
      out.push(box(role, 0.09, 0.03, 0.02, 0, u, surfaceZ(t, 0, u) + 0.015), box(role, 0.03, 0.09, 0.02, u, 0, surfaceZ(t, u, 0) + 0.015));
    }
    return [...out, ...fringe(t, ["hideHB", "hideH"])];
  },
  timber2: (t) => [...ragged(t, ["shingleDark"], 0.03, 0.2, 0.03), ...ragged(t, ["shinglePale", "shingleMid"], 0.35, 0.52, 0.03), ...ragged(t, ["shinglePale", "shingleDark"], 0.7, 0.87, 0.03)],
  stone2: (t) => flags(t, ["slabPale", "slabMid"]),
  fire2: (t) => [...rows(t, "fireLine", [0.09, 0.28, 0.46, 0.65, 0.83]), ...rows(t, "firePale", [0.17, 0.55])],
  brick3: (t) => flags(t, ["leadPale", "leadMid"]),
  iron3: (t) => ribs(t, "tileDark", 5),
  works4: (t) => rows(t, "verdD", [0.3, 0.62]), vault6: () => [],
  cache1: () => [], shed2: (t) => ribs(t, "woodDark", 6), grain2: (t) => ragged(t, ["shinglePale", "shingleDark"], 0.1, 0.9, 0.03), hall3: (t) => ragged(t, ["shinglePale", "shingleDark"], 0.1, 0.9, 0.03), vault3: (t) => ribs(t, "wIron", 2),
  carry3: () => [], relay2: () => [],
  trade4: (t) => ribs(t, "tileDark", 5), salt4: (t) => ragged(t, ["shinglePale", "shingleDark"], 0.1, 0.9, 0.03), deck6: () => [], drum6: () => [],
  nursery: (t) => rows(t, "nurseryLine", [0.14, 0.39, 0.64, 0.84]),
  hearth: (t) => rows(t, "hearthLine", [0.12, 0.32, 0.52, 0.72]),
  barn: (t) => [...rows(t, "barnLine", [0.17, 0.49, 0.78]), ...rows(t, "barnPale", [0.33, 0.65])],
  crop: (t) => [...ragged(t, ["cropPale", "cropDark"], 0.29, 0.58, 0.03), ...rows(t, "cropDark", [0.17, 0.65]), ...fringe(t, ["cropPale", "cropDark"], 13, 0.08)],
};

/** Large flat slabs over a deck, their joints showing. */
export function flags(t: RoofTile, roles: string[], n = 3): Primitive[] {
  const out: Primitive[] = [], w = 1 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) out.push(box(roles[(i * 2 + j * 3 + (i * j) % 2) % roles.length], w - 0.025, w - 0.025, 0.012, -0.5 + (i + 0.5) * w, -0.5 + (j + 0.5) * w, t.z1 + 0.05));
  }
  return out;
}

/** The colours of a roof's woodwork: the band under the eave, the gutter, the ridge. */
export interface RoofTrim {
  band: string;
  gutter: string;
  ridge: string;
  /** Radius of the ridge. */
  thick?: number;
}
const TRIM: RoofTrim = { band: "woodDark", gutter: "post", ridge: "woodDark" };

/** The ridge, its hips and its valley: where the slopes of a tile meet. */
function ridge(t: RoofTile, trim: RoofTrim): Primitive[] {
  const r = trim.thick ?? 0.035, lines = PROFILE[t.group].lines;
  // broken at each change of slope, so that it lies on the roof
  const cuts = [0, ...lines.slice(1).map(([a, b], i) => (b - lines[i][1]) / (lines[i][0] - a)), 1 + EAVE];
  const line = (x0: number, y0: number, x1: number, y1: number): Primitive => rod([x0, y0, surfaceZ(t, x0, y0) + r], [x1, y1, surfaceZ(t, x1, y1) + r], r, r, trim.ridge, 6);
  if (t.shape.notches.length) {
    // the two ridges come in from E and S, the valley runs down to the inner corner (NW)
    return [line(0.47, -0.5, 0.47, 0.47), line(-0.5, 0.47, 0.47, 0.47), ...cuts.slice(1).map((d, i) => line(cuts[i] - 0.5 - EAVE, cuts[i] - 0.5 - EAVE, Math.min(0.47, d - 0.5 - EAVE), Math.min(0.47, d - 0.5 - EAVE)))];
  }
  if (t.slopes.length === 1) {
    const s = t.slopes[0], z = surfaceZ(t, -0.47 * NORMAL[s][0], -0.47 * NORMAL[s][1]) + r;
    // over the front of a gable, on whichever end of the line it is
    const out = t.gable ? VERGE + 0.02 : 0, a = s === 1 ? out : 0, b = s === 3 ? out : 0;
    return [turnPrim(rod([-0.5 - a, 0.47, z], [0.5 + b, 0.47, z], r, r, trim.ridge, 6), s)];
  }
  if (t.slopes.length !== 2) return [];
  // the hip from the outer corner to the inner one
  const x = t.slopes.includes(3) ? -1 : 1, y = t.slopes.includes(0) ? -1 : 1, at = (d: number) => 0.5 + EAVE - Math.min(d, 1.03);
  return cuts.slice(1).map((d, i) => line(at(cuts[i]) * x, at(cuts[i]) * y, at(d) * x, at(d) * y));
}

/** A low wall along the outer sides of a deck, its coping; it turns at an inner corner. */
function parapet(t: RoofTile, h: number, role: string, coping: string): Primitive[] {
  const out: Primitive[] = [];
  for (const s of outers(t.shape)) out.push(...[box(role, 1 + 2 * EAVE, 0.12, h, 0, -0.5, t.z1), box(coping, 1 + 2 * EAVE + 0.02, 0.17, 0.05, 0, -0.5, t.z1 + h)].map((p) => clip(turnPrim(p, s) as Primitive, t)));
  for (const _ of t.shape.notches) out.push(box(role, 0.12, 0.12, h, -0.5, -0.5, t.z1), box(coping, 0.17, 0.17, 0.05, -0.5, -0.5, t.z1 + h));
  return out;
}
/** A box kept inside the tile on its inner sides (two neighbours never draw the same place). */
function clip(p: Primitive, t: RoofTile): Primitive {
  if (p.shape !== "box") return p;
  const [x, y, z] = p.pos ?? [0, 0, 0], quarter = Math.abs(Math.round((p.rot?.[2] ?? 0) / (Math.PI / 2))) % 2;
  const [w, d] = quarter ? [p.size[1], p.size[0]] : [p.size[0], p.size[1]], inner = (s: number) => (isOuter(t.shape.sides[s]) ? Infinity : 0.5);
  return { shape: "hull", role: p.role, planes: [[1, 0, 0, Math.min(x + w / 2, inner(1))], [-1, 0, 0, Math.min(w / 2 - x, inner(3))], [0, 1, 0, Math.min(y + d / 2, inner(2))], [0, -1, 0, Math.min(d / 2 - y, inner(0))], [0, 0, 1, z + p.size[2]], [0, 0, -1, -z]] };
}

/** The lantern along the ridge: its glazed walls with their bars, its own low roof. */
function lantern(t: RoofTile, glass: string, bars: string, cap: string): Primitive[] {
  const { from, up, pitch } = PROFILE[t.group].lantern!, z0 = t.z1 + heightAt(t.group, from), top = z0 + up, out: Primitive[] = [];
  const front = t.gable ? 0.02 : 0;
  for (const sides of choices(t)) {
    const at = (grow: number): Plane[] => sides.map((s) => [NORMAL[s][0], NORMAL[s][1], 0, 0.5 + EAVE - from + grow] as Plane);
    const over = (h: number): Plane[] => sides.map((s) => under(s, pitch, -pitch * from, top + h));
    out.push({ shape: "hull", role: glass, planes: [...bounds(t, front), ...at(0), ...over(0), [0, 0, -1, -t.z1], [0, 0, 1, 9]] });
    out.push({ shape: "hull", role: cap, planes: [...bounds(t, front + 0.1), ...at(0.07), ...over(0.07), [0, 0, -1, -top + 0.02], [0, 0, 1, 9]] });
    for (const s of sides) {
      const y = -(0.5 + EAVE - from) - 0.01;
      // drawn along N, from the inner corner of a notch or the hip of an end
      const [a, b] = t.shape.notches.length ? (s === 0 ? [-0.5, y + 0.01] : [-y - 0.01, 0.5]) : [sides.includes((s + 3) % 4) ? y : -0.5 - (t.gable && s === 1 ? front : 0), sides.includes((s + 1) % 4) ? -y : 0.5];
      const lo = Math.min(a, b), hi = Math.max(a, b), n = Math.max(2, Math.round((hi - lo) / 0.17));
      const drawn = [box(bars, hi - lo, 0.05, 0.05, (lo + hi) / 2, y, z0 - 0.01), box(bars, hi - lo, 0.04, 0.03, (lo + hi) / 2, y, z0 + up * 0.55)];
      for (let i = 0; i <= n; i++) drawn.push(box(bars, i % n ? 0.028 : 0.05, 0.045, up, lo + ((hi - lo) * i) / n, y, z0));
      out.push(...drawn.map((p) => turnPrim(p, s)));
    }
  }
  return out;
}

/** What a trade says of its roof; what it leaves out is its group's. */
export interface RoofLook {
  /** The colour of the slopes or of the deck. */
  base?: string;
  cover?(t: RoofTile): Primitive[];
  trim?: RoofTrim;
  /** The wall that fills its gable, and how far back it stands (y; -0.47 is the front wall). */
  gable?: { role: string; y?: number };
  /** The parapet's wall and coping (decks), the lantern's glass, bars and roof. */
  parapet?: readonly [string, string];
  lantern?: readonly [string, string, string];
}

/** The roof of a tile: its band, its slopes or its deck, the covering, the ridge. */
export function slimRoof(t: RoofTile, look: RoofLook = {}): Primitive[] {
  const { shape, z1 } = t, prof = PROFILE[t.group], trim = look.trim ?? TRIM, base = look.base ?? `roof_${t.group}`;
  if (prof.bare) return [...solids(t, base), ...(look.cover ?? COVER[t.group])(t)];
  const o = (s: number) => (isOuter(shape.sides[s]) ? EAVE : 0);
  const x0 = -0.5 - o(3), x1 = 0.5 + o(1), y0 = -0.5 - o(0), y1 = 0.5 + o(2);
  const out: Primitive[] = [box(trim.band, x1 - x0, y1 - y0, 0.16, (x0 + x1) / 2, (y0 + y1) / 2, z1 - 0.16)];
  for (const s of outers(shape)) {
    if (t.gable && s === 0) continue;
    out.push(turnPrim(box(trim.gutter, 1 + 2 * EAVE, 0.045, 0.06, 0, -0.5 - EAVE, z1 - 0.02), s));
  }
  if (prof.parapet) return [...out, ...solids(t, base), ...(look.cover ?? COVER[t.group])(t), ...parapet(t, prof.parapet, ...(look.parapet ?? [trim.band, trim.gutter] as const))];
  if (t.gable) {
    // the gable: its wall under the boards, the boards' edge at the front
    const y = look.gable?.y ?? -0.47;
    out.push(...solids(t, look.gable?.role ?? base, -0.04, -0.5 - y), ...slopeHulls(t, base));
    out.push(...boards(t, trim.gutter, 0.02, 0.15).map((h) => ({ ...h, planes: [...h.planes, [0, 1, 0, -0.5 - VERGE + 0.05] as Plane, [0, -1, 0, 0.5 + VERGE + 0.02] as Plane].filter((_, i) => i !== 2) })));
  } else out.push(...solids(t, base));
  out.push(...(look.cover ?? COVER[t.group])(t));
  if (prof.lantern) out.push(...lantern(t, ...(look.lantern ?? ["glass", "wIron", base] as const)));
  else out.push(...ridge(t, trim));
  return out;
}

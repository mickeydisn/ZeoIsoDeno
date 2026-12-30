/**
 * The house kit: walls on the outside sides, a roof over the whole tile.
 *
 * Roof by distance field: over its base, the roof's height is
 * g(distance to the nearest outside edge), g a concave profile (a straight
 * slope for `hip`, a quarter circle for `dome`), capped. One outside side gives
 * a slope, two a hip corner, four a pyramid, none the flat top. An inner corner
 * (notch) gives g(max(dx, dy)) from that corner: the valley. Tiles next to each
 * other always meet, since both use the same formula on their shared edge.
 *
 * g is the lowest of a few lines (a concave piecewise-linear profile), so each
 * piece of roof is an intersection of planes: a convex `hull`. A notch is a max:
 * the union of two hulls (2^n for n notches).
 */
import { pick, pickInt, sub, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter, SIDE_NORMAL } from "../../model/edges.ts";
import { box, turnPrim, WALL_DEFAULTS, wallAlongN, wallParams } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

type Plane = [number, number, number, number];

/** A concave profile as lines z = a d + b (the roof is under every line). */
export type Profile = [number, number][];

/** The profile of a roof kind: `hip` one slope, `dome` chords of a quarter circle rising over `radius` tiles. */
export function roofProfile(kind: string, pitch: number, cap: number, radius: number, segments: number): Profile {
  if (kind === "dome") {
    const R = Math.max(0.05, radius), n = Math.max(1, Math.round(segments));
    const g = (d: number) => cap * Math.sqrt(Math.max(0, 1 - (1 - Math.min(d, R) / R) ** 2));
    const out: Profile = [];
    for (let k = 0; k < n; k++) {
      const d0 = (R * k) / n, d1 = (R * (k + 1)) / n;
      const a = (g(d1) - g(d0)) / (d1 - d0);
      out.push([a, g(d0) - a * d0]);
    }
    return out;
  }
  return [[pitch, 0]];
}

/**
 * The planes "z <= z1 + g(distance to side s)", the distance measured from the
 * edge pushed out by `eave`: for each line (a, b), a n.xy + z <= z1 + b + a (0.5 + eave).
 */
function sidePlanes(s: number, profile: Profile, z1: number, eave: number): Plane[] {
  const [nx, ny] = SIDE_NORMAL[s];
  return profile.map(([a, b]) => [a * nx, a * ny, 1, z1 + b + a * (0.5 + eave)]);
}

/** The tile's box (pushed out by `eave` on the outside sides). */
export function tileBounds(shape: TileShape, eave: number): { x0: number; x1: number; y0: number; y1: number } {
  const o = (s: number) => (isOuter(shape.sides[s]) ? eave : 0);
  return { x0: -0.5 - o(3), x1: 0.5 + o(1), y0: -0.5 - o(0), y1: 0.5 + o(2) };
}

const boundPlanes = (b: ReturnType<typeof tileBounds>, z0: number, ztop: number): Plane[] => [
  [1, 0, 0, b.x1], [-1, 0, 0, -b.x0], [0, 1, 0, b.y1], [0, -1, 0, -b.y0], [0, 0, -1, -z0], [0, 0, 1, ztop],
];

/** The pieces of roof of a tile over z1 (one hull, or the union of a notch's). */
export function roofHulls(shape: TileShape, profile: Profile, z1: number, cap: number, eave: number, role = "roof"): HullPrim[] {
  const b = tileBounds(shape, eave);
  const base = boundPlanes(b, z1, z1 + cap);
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  if (outer.length || !shape.notches.length) {
    const planes = [...base, ...outer.flatMap((s) => sidePlanes(s, profile, z1, eave))];
    return [{ shape: "hull", planes, role }];
  }
  // Each notch c: the max over its two sides c and c + 1, so the union over the choices.
  const hulls: HullPrim[] = [];
  for (let m = 0; m < 1 << shape.notches.length; m++) {
    const chosen = shape.notches.map((c, i) => (m >> i) & 1 ? (c + 1) % 4 : c);
    hulls.push({ shape: "hull", planes: [...base, ...chosen.flatMap((s) => sidePlanes(s, profile, z1, 0))], role });
  }
  return hulls;
}

/**
 * Solar panels on a straight slope: for each outside side, a thin plate over the
 * part of the roof that slopes down to it, `margin` in from its borders.
 */
function solarPanels(shape: TileShape, pitch: number, z1: number, cap: number, eave: number, margin: number, thick: number): HullPrim[] {
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const b = tileBounds(shape, eave);
  const out: HullPrim[] = [];
  for (const s of outer) {
    const [nx, ny] = SIDE_NORMAL[s], top = z1 + pitch * (0.5 + eave);
    const planes: Plane[] = [
      [pitch * nx, pitch * ny, 1, top + thick], // under the slope raised by `thick`
      [-pitch * nx, -pitch * ny, -1, -top], // over the slope
      [nx, ny, 0, 0.5 + eave - margin], // up from the eave
      [-pitch * nx, -pitch * ny, 0, cap - margin * pitch - pitch * (0.5 + eave)], // below the top
      [1, 0, 0, b.x1 - margin], [-1, 0, 0, -b.x0 - margin], [0, 1, 0, b.y1 - margin], [0, -1, 0, -b.y0 - margin],
    ];
    // Only where this side is the nearest outside side.
    for (const j of outer) if (j !== s) planes.push([SIDE_NORMAL[j][0] - nx, SIDE_NORMAL[j][1] - ny, 0, -margin]);
    out.push({ shape: "hull", planes, role: "panel" });
  }
  return out;
}

export const HOUSE_DEFAULTS: ParamTree = {
  storeys: 1,
  wall: { ...WALL_DEFAULTS },
  roof: {
    kind: "hip",
    base: 0.16,
    band: 0.06,
    pitch: 0.9,
    cap: 0.45,
    eave: 0.04,
    rim: 0.03,
    radius: 0.5,
    segments: 4,
    panels: "plain",
    parapet: 0.1,
  },
  shade: { faceJitter: 0.03, heightAO: 0.15 },
};

export const house: BuildingArchetype = {
  id: "house",
  label: "House: panelled walls on the outside sides, a roof over the tile",
  defaults: HOUSE_DEFAULTS,
  palette: {
    wall: "#cdd4de",
    base: "#555c68",
    band: "#e99a22",
    trim: "#a3acb9",
    post: "#bcc4cf",
    pipe: "#8f99a7",
    glass: "#2a3647",
    lit: "#ffc766",
    door: "#727d8c",
    roof: "#c2cad5",
    roofBase: "#b3bcc8",
    panel: "#2a3350",
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const out: Primitive[] = [];
    const height = Math.max(0, ctx.storeys ?? pick(params.storeys, subRng(ctx.seed, "storeys"), 1));
    const w = wallParams(sub(params, "wall"), subRng(ctx.seed, "wall"));
    // Walls: one per outside side, drawn along N then turned onto the side.
    for (let s = 0; s < 4; s++) {
      if (!isOuter(shape.sides[s])) continue;
      const rng = subRng(ctx.seed, `windows${s}`);
      for (const p of wallAlongN(w, height, shape.sides[s] === "door", rng)) out.push(turnPrim(p, s));
    }
    out.push(...roofPrims(sub(params, "roof"), shape, height, ctx.seed, w.relief));
    return out;
  },
};

/** The roof of a tile whose walls stop at `z0` (shared with the corridor kit). */
export function roofPrims(roof: ParamTree, shape: TileShape, z0: number, seed: number, relief: number): Primitive[] {
  const rng = subRng(seed, "roof");
  const kind = typeof roof.kind === "string" ? roof.kind : "hip";
  if (kind === "none") return [];
  const out: Primitive[] = [];
  const baseH = Math.max(0, pick(roof.base, rng, 0.16)), bandH = Math.max(0, pick(roof.band, rng, 0.06));
  const eave = Math.max(0, pick(roof.eave, rng, 0.04)), rim = Math.max(0, pick(roof.rim, rng, 0.03));
  const pitch = Math.max(0.05, pick(roof.pitch, rng, 0.9));
  const cap = Math.max(0, Math.min(pick(roof.cap, rng, 0.45), kind === "dome" ? 10 : pitch));
  const b = tileBounds(shape, eave);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, sx = b.x1 - b.x0, sy = b.y1 - b.y0;
  if (baseH > 0) out.push(box("roofBase", cx, cy, z0, sx, sy, baseH));
  if (bandH > 0 && baseH > 0) {
    // The band stands out on the outside sides only.
    const o = (s: number) => (isOuter(shape.sides[s]) ? relief : 0);
    const bx0 = b.x0 - o(3), bx1 = b.x1 + o(1), by0 = b.y0 - o(0), by1 = b.y1 + o(2);
    out.push(box("band", (bx0 + bx1) / 2, (by0 + by1) / 2, z0 + Math.max(0, (baseH - bandH) / 2), bx1 - bx0, by1 - by0, Math.min(bandH, baseH)));
  }
  const z1 = z0 + baseH;
  if (kind === "flat") {
    const par = Math.max(0, pick(roof.parapet, rng, 0.1));
    for (let s = 0; s < 4; s++) {
      if (!isOuter(shape.sides[s]) || par <= 0) continue;
      out.push(turnPrim(box("roofBase", 0, -0.5 - eave + 0.04, z1, 1 + 2 * eave, 0.08, par), s));
      if (rim > 0) out.push(turnPrim(box("band", 0, -0.5 - eave + 0.04, z1 + par, 1 + 2 * eave, 0.09, rim), s));
    }
    return out;
  }
  const profile = roofProfile(kind, pitch, cap, pick(roof.radius, rng, 0.5), pickInt(roof.segments, rng, 4));
  out.push(...roofHulls(shape, profile, z1, cap, eave));
  for (let s = 0; s < 4; s++) {
    if (isOuter(shape.sides[s]) && rim > 0) out.push(turnPrim(box("band", 0, -0.5 - eave + rim * 0.6, z1, 1 + 2 * eave, rim * 1.2, rim), s));
  }
  if (kind === "hip" && roof.panels === "solar") out.push(...solarPanels(shape, pitch, z1, cap, eave, 0.07, 0.02));
  return out;
}

/** The first open side, the face a shop looks out of; -1 when none is. */
export const front = (shape: TileShape): number => [0, 3, 1, 2].find((s) => isOuter(shape.sides[s])) ?? -1;
/** Which ends of the run along side `s` are open. */
export const endsOf = (shape: TileShape, s: number): { w: boolean; e: boolean } => ({ w: isOuter(shape.sides[(s + 3) % 4]), e: isOuter(shape.sides[(s + 1) % 4]) });

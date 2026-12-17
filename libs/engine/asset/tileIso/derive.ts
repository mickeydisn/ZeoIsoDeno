/**
 * Derived rows: rows built from the cells of another row of the sheet (Sheet
 * Editor, written to the _fixed sheet under the source rows; they cannot be
 * edited). Two families of source rows:
 *  - a slope (square footprint) gives roof corners, outer and inner;
 *  - a wall (a box thinner along W than D, as the Wall preset) gives a wall
 *    corner.
 *
 * Roof corners. An outer corner (roofCorner) is the lower of two slopes at a quarter turn
 * from each other, an inner corner (roofValley) the higher one. A corner
 * turned k (quarter turns, in its cell) takes:
 *  - A: the slope turned k (it rises along the corner's own +u),
 *  - B: the slope turned k + 1 (it rises along +v),
 * each from the column of the slope row that shows it, else the mirror of the
 * column that shows its mirror (a mirror swaps the map's x and y: turned t
 * becomes turned 1 - t), shifted so both are centred on the corner.
 * Which of A or B a pixel shows (labels):
 *  - k even: the hip / valley is a vertical line of the cell, every pixel of a
 *    side belongs to the same slope: a straight cut, exact;
 *  - k odd: the pixel's ray hits the corner (geometry) on a face of A or of
 *    B. A ray that only hits the part of a slope the corner cuts away is
 *    empty; the other pixels around the form take their nearest label (art
 *    outlines), farther ones are empty.
 *
 * Wall corner (wallCorner, an L): the wall turned k (on the corner's +u
 * edge) and the wall turned k + 1 (on its +v edge), each where it stands
 * (a mirrored one is shifted there). A pixel shows the wall its ray meets
 * first (two boxes), or the other one where that cell has no pixel (art a
 * bit off its box leaves no hole); the other pixels whichever cell has one
 * (A first).
 *
 * Needs quarter-turn columns: the 8-axes columns N W S E stay empty. Pure
 * (no DOM).
 */
import { dirTurns, project } from "../../iso/tileOutline.ts";
import { TILE_ISO, type TileIsoConf, type TileIsoForm } from "./tileIsoConfig.ts";

export type DeriveKind = "roofCorner" | "roofValley" | "wallCorner";

/** The rows of source rows: a slope or a wall (deriveFamily). */
export type DeriveFamily = "slope" | "wall";

/** The rows a row can derive, by family, in the order they are added: kind, label, hint, family. */
export const DERIVE_KINDS: readonly [DeriveKind, string, string, DeriveFamily][] = [
  ["roofCorner", "Outer corner", "Two slopes meeting on a hip: the lower of two turned cells", "slope"],
  ["roofValley", "Inner corner", "Two slopes meeting in a valley: the higher of two turned cells", "slope"],
  ["wallCorner", "Wall corner", "The wall and the wall turned once, an L: corner of a building", "wall"],
];

export const isDeriveKind = (v: unknown): v is DeriveKind => DERIVE_KINDS.some(([k]) => k === v);

const familyOf = (kind: DeriveKind): DeriveFamily => DERIVE_KINDS.find(([k]) => k === kind)![3];

/** Which rows a form derives: a slope's, a wall's (a box thinner along W than D), or none. */
export function deriveFamily(form: TileIsoForm): DeriveFamily | null {
  if (form.kind === "slope") return "slope";
  if (form.kind === "box" && form.w < form.d) return "wall";
  return null;
}

/** The kinds of the family of `form` (shown even when it cannot derive yet: canDerive). */
export const deriveKindsOf = (form: TileIsoForm): DeriveKind[] => {
  const fam = deriveFamily(form);
  return DERIVE_KINDS.filter(([, , , f]) => f === fam).map(([k]) => k);
};

/** Whether `form` can derive rows (of kind `kind`): a slope on a square footprint, or a wall. */
export function canDerive(form: TileIsoForm, kind?: DeriveKind): boolean {
  const fam = deriveFamily(form);
  if (!fam || (kind && familyOf(kind) !== fam)) return false;
  return fam === "wall" || Math.abs(form.w - form.d) < 1e-9;
}

/**
 * The tile iso of a row derived from row `src`, with its mask:
 *  - a roof corner: the slope's form, of kind `kind`;
 *  - a wall corner: an L of side D and thickness W, its outer edges on the
 *    wall's outer face.
 */
export function derivedTileIso(src: TileIsoConf, kind: DeriveKind): TileIsoConf {
  const f = src.form;
  if (kind === "roofCorner" || kind === "roofValley") return { ...src, form: { ...f, kind } };
  // The L's centre: its +u edge on the wall's outer face (x + w / 2).
  const c = f.x + f.w / 2 - f.d / 2;
  return { ...src, form: { ...f, kind: "corner", w: f.d, d: f.d, x: c, y: c, b: 0, t: f.w } };
}

const mod4 = (n: number) => ((n % 4) + 4) % 4;

/** Quarter turns of `form` in the cell of `dir` (0..3), or null for a half turn (8-axes columns). */
export function cellTurns(form: TileIsoForm, dir: string): number | null {
  const t = form.rot + (form.turn ? dirTurns(dir) : 0);
  return Number.isInteger(t) ? mod4(t) : null;
}

/** One of the two slopes of a derived cell. */
export interface DeriveSource {
  /** Column of the slope row. */
  col: number;
  /** The cell is mirrored (flipped around the tile's centre line) first. */
  mirror: boolean;
  /** Then shifted, in cell px. */
  dx: number;
  dy: number;
}

/** How a derived cell is built. */
export interface DerivePlan {
  kind: DeriveKind;
  /** Quarter turns of the corner in its cell. */
  k: number;
  /** A (rises along the corner's +u), B (along +v). */
  a: DeriveSource;
  b: DeriveSource;
}

/** The centre of the footprint of `form` turned `t`, in map tiles from the tile's centre. */
function centreAt(form: TileIsoForm, t: number): { x: number; y: number } {
  const a = (t * Math.PI) / 2, cos = Math.cos(a), sin = Math.sin(a);
  return { x: form.x * cos - form.y * sin, y: form.x * sin + form.y * cos };
}

/** Screen px of a map offset (no height). */
const screen = (o: { x: number; y: number }) => ({
  x: TILE_ISO.stepX * (o.x - o.y),
  y: -TILE_ISO.stepY * (o.x + o.y),
});

/**
 * How column `col` (direction `dirs[col]`) of the row derived from `src`
 * (a slope or a wall row) is built from two of its cells, or null when it
 * cannot be (cannot derive, a half-turn column, no column of the row shows
 * a needed turn).
 */
export function derivePlan(src: TileIsoForm, kind: DeriveKind, dirs: readonly string[], col: number): DerivePlan | null {
  if (!canDerive(src, kind)) return null;
  const k = cellTurns(src, dirs[col]);
  if (k === null) return null;
  const turns = dirs.map((d) => cellTurns(src, d));
  // Roof corners: both slopes centred on the corner; wall corners: each wall where it stands.
  const corner = kind !== "wallCorner";
  const find = (t: number): DeriveSource | null => {
    const target = screen(centreAt(src, corner ? k : t));
    const want = mod4(t), mirrored = mod4(1 - t);
    // The cell itself first, then the first column that shows it, then a mirror.
    const pick = (turn: number) => (turns[col] === turn ? col : turns.indexOf(turn));
    let c = pick(want), mirror = false;
    if (c < 0) {
      c = pick(mirrored);
      mirror = true;
    }
    if (c < 0) return null;
    const o = centreAt(src, turns[c]!);
    const at = screen(mirror ? { x: o.y, y: o.x } : o);
    return { col: c, mirror, dx: target.x - at.x, dy: target.y - at.y };
  };
  const a = find(k), b = find(k + 1);
  return a && b ? { kind, k, a, b } : null;
}

/**
 * Label of a pixel: 0 empty, 1 cell A, 2 cell B, 3 (DERIVE_A_FIRST) A where
 * it has a pixel, else B, 4 (DERIVE_B_FIRST) B, else A.
 */
export type DeriveLabel = 0 | 1 | 2 | 3 | 4;

/** Labels that prefer a cell, and take the other where it has no pixel (wall corners). */
export const DERIVE_A_FIRST = 3;
export const DERIVE_B_FIRST = 4;

/** Pixels around the form (odd turns) that take the label of the nearest pixel on it. */
export const DERIVE_SPREAD_PX = 8;

/**
 * Which cell each pixel of the derived cell shows (TILE_ISO.cellW x cellH,
 * row by row): see the module doc. `slope` is the source row's form.
 */
export function deriveLabels(slope: TileIsoForm, plan: DerivePlan): Uint8Array {
  if (plan.kind === "wallCorner") return wallLabels(slope, plan.k);
  const { cellW: W, cellH: H } = TILE_ISO;
  const out = new Uint8Array(W * H);
  const outer = plan.kind === "roofCorner";
  // The corner's footprint and heights, in map tiles from the tile's origin.
  const o = centreAt(slope, plan.k);
  const cx = 0.5 + o.x, cy = 0.5 + o.y;
  if (plan.k % 2 === 0) {
    // Own u < v is the left of the centre line at k = 0, its right at k = 2. Outer: A where u < v.
    const line = project({ x: cx, y: cy, z: 0 }).x;
    const aLeft = (plan.k === 0) === outer;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) out[y * W + x] = (x + 0.5 < line) === aLeft ? 1 : 2;
    }
    return out;
  }
  const hw = slope.w / 2, { h, b } = slope;
  const a = (plan.k * Math.PI) / 2, cos = Math.round(Math.cos(a)), sin = Math.round(Math.sin(a));
  const { anchorX: ax, anchorY: ay, stepX, stepY, levelH } = TILE_ISO;
  const q0 = cx + cy - 2 * hw, q1 = cx + cy + 2 * hw, steps = 256, dq = (q1 - q0) / steps;
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      // The pixel's ray: X - Y = s is fixed, X + Y = q goes away from the eye and z down.
      const s = (px + 0.5 - ax) / stepX;
      let cut = false;
      for (let i = 0; i <= steps; i++) {
        const q = q0 + i * dq;
        const z = (ay - (py + 0.5) - stepY * q) / levelH - slope.z;
        if (z < 0) break;
        const dx = (s + q) / 2 - cx, dy = (q - s) / 2 - cy;
        if (Math.abs(dx) > hw || Math.abs(dy) > hw) continue;
        // Back to the corner's own frame (turned -k).
        const u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
        const ha = b + (h * (u + hw)) / slope.w, hb = b + (h * (v + hw)) / slope.d;
        if (z > (outer ? Math.min(ha, hb) : Math.max(ha, hb))) {
          // Inside the higher slope only: what the corner cuts away.
          if (z <= Math.max(ha, hb)) cut = true;
          continue;
        }
        out[py * W + px] = (outer ? ha <= hb : ha >= hb) ? 1 : 2;
        break;
      }
      if (cut && !out[py * W + px]) out[py * W + px] = CUT;
    }
  }
  const labels = spread(out, W, H, DERIVE_SPREAD_PX);
  for (let i = 0; i < labels.length; i++) if (labels[i] === CUT) labels[i] = 0;
  return labels;
}

/** A pixel cut away (deriveLabels): empty, and not spread into. */
const CUT = 255;

/** A box of the map: x, y in tiles from the tile's origin, z in levels. */
interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

/** The box of `form` (a box) turned `t` quarter turns. */
function boxAt(form: TileIsoForm, t: number): Box {
  const c = centreAt(form, t), odd = mod4(t) % 2 === 1;
  const hx = (odd ? form.d : form.w) / 2, hy = (odd ? form.w : form.d) / 2;
  return { x0: 0.5 + c.x - hx, x1: 0.5 + c.x + hx, y0: 0.5 + c.y - hy, y1: 0.5 + c.y + hy, z0: form.z, z1: form.z + form.h };
}

/**
 * Where the ray of cell pixel (px, py) (its centre) enters `box`: its q (X + Y,
 * growing away from the eye), or Infinity when it misses it.
 */
function rayEnter(box: Box, px: number, py: number): number {
  const { anchorX: ax, anchorY: ay, stepX, stepY, levelH } = TILE_ISO;
  // The ray: X - Y = s, X + Y = q, z = (ay - py - stepY q) / levelH.
  const s = (px + 0.5 - ax) / stepX, r = ay - (py + 0.5);
  const lo = Math.max(2 * box.x0 - s, 2 * box.y0 + s, (r - levelH * box.z1) / stepY);
  const hi = Math.min(2 * box.x1 - s, 2 * box.y1 + s, (r - levelH * box.z0) / stepY);
  return lo <= hi ? lo : Infinity;
}

/** Labels of a wall corner turned k: the wall its ray meets first, else A. */
function wallLabels(wall: TileIsoForm, k: number): Uint8Array {
  const { cellW: W, cellH: H } = TILE_ISO;
  const a = boxAt(wall, k), b = boxAt(wall, k + 1);
  const out = new Uint8Array(W * H);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const qa = rayEnter(a, px, py), qb = rayEnter(b, px, py);
      out[py * W + px] = qb < qa ? DERIVE_B_FIRST : DERIVE_A_FIRST;
    }
  }
  return out;
}

/** Grows the labelled pixels `n` px into the empty ones (4 neighbours, a step at a time). */
function spread(labels: Uint8Array, W: number, H: number, n: number): Uint8Array {
  let cur = labels;
  for (let pass = 0; pass < n; pass++) {
    const next = cur.slice();
    let grew = false;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (cur[i]) continue;
        const at = (j: number) => (cur[j] === CUT ? 0 : cur[j]);
        const l = (x > 0 && at(i - 1)) || (x < W - 1 && at(i + 1)) || (y > 0 && at(i - W)) || (y < H - 1 && at(i + W)) || 0;
        if (l) {
          next[i] = l;
          grew = true;
        }
      }
    }
    cur = next;
    if (!grew) break;
  }
  return cur;
}

/** A derived row of a sheet: from row `from` (its form: `source`), of kind `kind`, its tile iso `conf`. */
export interface DerivedRow {
  from: number;
  kind: DeriveKind;
  source: TileIsoForm;
  conf: TileIsoConf;
}

/**
 * Parts shared by the kits: a primitive turned onto a side, and the panelled
 * wall of the banana3 assets (dark plinth, light panels, an orange band per
 * storey, posts at the ends, seams, windows, a door). Built along the N side
 * (x from -0.5 to 0.5, the outside towards -y), then turned onto its side.
 */
import { pick, pickInt, sub } from "../../../asset/voxelEnv/params.ts";
import type { BoxPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { turnPoint } from "./edges.ts";
import type { ParamTree, Vec3 } from "../types.ts";

/** A primitive turned `q` quarter turns about the tile's centre (N -> E), as its tile turns. */
export function turnPrim<T extends Primitive>(prim: T, q: number): T {
  const n = ((q % 4) + 4) % 4;
  if (!n) return prim;
  const rot = prim.rot ?? [0, 0, 0];
  return { ...prim, pos: turnPoint(prim.pos ?? [0, 0, 0], n), rot: [rot[0], rot[1], rot[2] + (n * Math.PI) / 2] };
}

/** A box of size (sx, sy, sz), centred on (x, y), its base at z. */
export const box = (role: string, x: number, y: number, z: number, sx: number, sy: number, sz: number): BoxPrim => ({
  shape: "box",
  size: [Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz)],
  pos: [x, y, z],
  role,
});

/** The wall parameters, drawn once per tile (`rng`). */
export interface WallParams {
  thick: number;
  base: number;
  band: number;
  bandAt: number;
  post: number;
  panels: number;
  seam: number;
  windows: number;
  winW: number;
  winH: number;
  winAt: number;
  doorW: number;
  doorH: number;
  relief: number;
  details: number;
  brace: number;
  panes: number;
  joists: number;
  lit: number;
}

export const WALL_DEFAULTS: ParamTree = {
  thick: 0.1,
  base: 0.1,
  band: 0.07,
  bandAt: 0.18,
  post: 0.07,
  panels: 2,
  seam: 0.014,
  windows: 0.35,
  winW: 0.24,
  winH: 0.26,
  winAt: 0.55,
  doorW: 0.32,
  doorH: 0.68,
  relief: 0.02,
  details: 0.45,
  brace: 0,
  panes: 0,
  joists: 0,
  lit: 0,
};

export function wallParams(tree: ParamTree, rng: () => number): WallParams {
  return {
    thick: pick(tree.thick, rng, 0.1),
    base: pick(tree.base, rng, 0.1),
    band: pick(tree.band, rng, 0.07),
    bandAt: pick(tree.bandAt, rng, 0.18),
    post: pick(tree.post, rng, 0.07),
    panels: Math.max(1, pickInt(tree.panels, rng, 2)),
    seam: pick(tree.seam, rng, 0.014),
    windows: pick(tree.windows, rng, 0.35),
    winW: pick(tree.winW, rng, 0.24),
    winH: pick(tree.winH, rng, 0.26),
    winAt: pick(tree.winAt, rng, 0.55),
    doorW: pick(tree.doorW, rng, 0.32),
    doorH: pick(tree.doorH, rng, 0.68),
    relief: pick(tree.relief, rng, 0.02),
    details: pick(tree.details, rng, 0.45),
    brace: pick(tree.brace, rng, 0),
    panes: pickInt(tree.panes, rng, 0),
    joists: pickInt(tree.joists, rng, 0),
    lit: pick(tree.lit, rng, 0),
  };
}

/**
 * A wall along the N side, `height` levels high (a band every level), with a
 * door when `door`. `rng` draws the windows. Its outside face is on the tile's
 * edge (y = -0.5); the details stand out by `relief`.
 */
export function wallAlongN(w: WallParams, height: number, door: boolean, rng: () => number): Primitive[] {
  const out: Primitive[] = [];
  const t = w.thick, r = w.relief, y = -0.5 + t / 2;
  if (height <= 1e-6) return out;
  out.push(box("wall", 0, y, 0, 1, t, height));
  if (w.base > 0) out.push(box("base", 0, y - r / 2, 0, 1, t + r, Math.min(w.base, height)));
  const storeys = Math.max(1, Math.ceil(height - 1e-6));
  for (let k = 0; k < storeys; k++) {
    const z = k + w.bandAt;
    if (w.band > 0 && z + w.band <= height + 1e-6 && z >= w.base) out.push(box("band", 0, y - r / 2, z, 1, t + r, w.band));
  }
  // Seams between the panels, posts at both ends.
  for (let i = 1; i < w.panels; i++) out.push(box("trim", -0.5 + i / w.panels, y - r / 4, 0, w.seam, t + r / 2, height));
  if (w.post > 0) {
    for (const s of [-1, 1]) out.push(box("post", s * (0.5 - w.post / 2), y - r, 0, w.post, t + 2 * r, height));
  }
  // Windows: one chance per panel and storey; the door takes the middle of the ground floor.
  const doorHalf = door ? w.doorW / 2 + 0.05 : -1;
  const busy = new Set<string>();
  const windows: { cx: number; z0: number; ww: number; glass: BoxPrim }[] = [];
  for (let k = 0; k < storeys; k++) {
    for (let i = 0; i < w.panels; i++) {
      const cx = -0.5 + (i + 0.5) / w.panels;
      const roll = rng();
      if (roll >= w.windows) continue;
      const zc = k + w.winAt, z0 = zc - w.winH / 2;
      if (z0 + w.winH > height - 0.04 || z0 < w.base) continue;
      if (k === 0 && Math.abs(cx) < doorHalf + w.winW / 2) continue;
      const ww = Math.min(w.winW, 1 / w.panels - w.post - 0.04);
      if (ww <= 0.04) continue;
      busy.add(`${k}:${i}`);
      out.push(box("trim", cx, y - r * 0.75, z0 - 0.02, ww + 0.04, t + r * 1.5, w.winH + 0.04));
      const glass = box("glass", cx, y - r * 1.1, z0, ww, t + r * 2.2, w.winH);
      out.push(glass);
      windows.push({ cx, z0, ww, glass });
    }
  }
  // Details on the panels left free: a vent (a dark grille) or a pipe running up the panel.
  for (let k = 0; k < storeys; k++) {
    for (let i = 0; i < w.panels; i++) {
      const cx = -0.5 + (i + 0.5) / w.panels, pw = 1 / w.panels;
      if (busy.has(`${k}:${i}`) || rng() >= w.details) continue;
      if (k === 0 && door && Math.abs(cx) < doorHalf + 0.1) continue;
      const top = Math.min(k + 1, height) - 0.06;
      if (rng() < 0.5) {
        const vw = Math.min(0.18, pw * 0.6), vh = 0.12, z0 = Math.min(top - vh, k + w.winAt - vh / 2);
        if (z0 < w.base) continue;
        out.push(box("trim", cx, y - r * 0.6, z0, vw + 0.03, t + r * 1.2, vh + 0.03));
        for (let j = 0; j < 3; j++) out.push(box("base", cx, y - r * 0.9, z0 + 0.015 + j * (vh / 3), vw, t + r * 1.8, vh / 6));
      } else {
        const px = cx + (rng() < 0.5 ? -1 : 1) * pw * 0.25, z0 = Math.max(w.base, k);
        if (top - z0 < 0.1) continue;
        out.push(box("pipe", px, y - r * 1.4, z0, 0.035, 0.035, top - z0));
        out.push(box("trim", px, y - r * 1.2, z0 + (top - z0) * 0.3, 0.05, 0.05, 0.025));
      }
    }
  }
  if (door) {
    const dh = Math.min(w.doorH, height - 0.04);
    out.push(box("trim", 0, y - r * 0.75, 0, w.doorW + 0.06, t + r * 1.5, dh + 0.03));
    out.push(box("door", 0, y - r * 1.1, 0, w.doorW, t + r * 2.2, dh));
  }
  out.push(...timberDetails(w, height, storeys, door ? doorHalf : -1, busy, windows, rng));
  return out;
}

/**
 * The timber-frame details, all off by default: lit windows, glazing bars, joist
 * ends under each upper storey, slanted beams on the panels with no window. Drawn
 * last, and `rng` is used only by the details that are on: a wall without them
 * keeps its drawing.
 */
function timberDetails(
  w: WallParams, height: number, storeys: number, doorHalf: number, busy: Set<string>,
  windows: { cx: number; z0: number; ww: number; glass: BoxPrim }[], rng: () => number,
): Primitive[] {
  const out: Primitive[] = [];
  const t = w.thick, r = w.relief, y = -0.5 + t / 2;
  if (w.lit > 0) { for (const win of windows) if (rng() < w.lit) win.glass.role = "lit"; }
  if (w.panes > 1) {
    const bar = 0.014;
    for (const { cx, z0, ww } of windows) {
      for (let i = 1; i < w.panes; i++) out.push(box("trim", cx - ww / 2 + (ww * i) / w.panes, y - r * 1.3, z0, bar, t + r * 2.6, w.winH));
      for (let i = 1; i <= w.panes; i++) out.push(box("trim", cx, y - r * 1.3, z0 + (w.winH * i) / (w.panes + 1) - bar / 2, ww, t + r * 2.6, bar));
    }
  }
  if (w.joists > 0) {
    for (let k = 1; k < storeys; k++) {
      for (let i = 0; i < w.joists; i++) out.push(box("post", -0.5 + (i + 0.5) / w.joists, y - r * 2, k + w.bandAt - 0.055, 0.05, t + r * 4, 0.05));
    }
  }
  if (w.brace > 0) {
    const pw = 1 / w.panels, beam = Math.max(0.03, w.seam);
    for (let k = 0; k < storeys; k++) {
      for (let i = 0; i < w.panels; i++) {
        const cx = -0.5 + (i + 0.5) * pw;
        if (busy.has(`${k}:${i}`) || rng() >= w.brace) continue;
        if (k === 0 && doorHalf > 0 && Math.abs(cx) < doorHalf + pw / 2) continue;
        const z0 = k === 0 ? w.base : k + w.bandAt + w.band, z1 = Math.min(k + 1, height);
        // it leans towards the nearest end of the wall; the inset keeps its corners inside the panel
        const lean = cx < 0 || (cx === 0 && k % 2 === 0) ? -1 : 1;
        const dx = pw - w.post - 2 * beam, dz = z1 - z0 - beam;
        if (dx <= 0.05 || dz <= 0.1) continue;
        const b = box("trim", cx - (lean * dx) / 2, y - r * 0.4, z0 + beam / 2, beam, t + r * 0.8, Math.hypot(dx, dz));
        out.push({ ...b, rot: [0, lean * Math.atan2(dx, dz), 0] });
      }
    }
  }
  return out;
}

/** The wall group of a kit's params (its `wall` sub-tree over the defaults). */
export const wallTree = (params: ParamTree): ParamTree => ({ ...WALL_DEFAULTS, ...sub(params, "wall") });

/** A point on the tile, for clarity in the kits. */
export const P = (x: number, y: number, z: number): Vec3 => [x, y, z];

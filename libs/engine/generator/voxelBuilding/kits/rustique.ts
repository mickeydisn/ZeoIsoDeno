/**
 * Rustic wood parts for the age 2 hamlet: thick ragged thatch, grey shingles, real round log walls
 * with crossed corners and pale cut ends, gable-end boards, rope lashings.
 * Same frame as hameauOutils.ts (x east, y south, z up). Roofs have their ridge along x;
 * turn the result with `turned` for a ridge along y.
 */
import { polyNormal, primFaces } from "../../../asset/voxelEnv/primitives.ts";
import { TONE_SEP } from "../../../asset/voxelEnv/stylize.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { Material } from "../materials.ts";
import { rod } from "./camp.ts";
import { box, cyl, trunk } from "./hameauOutils.ts";

/** A repeatable hash noise in 0..1. */
export const noise = (i: number): number => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

/** Roles that must keep their own colour: light, flames, smoke, water, ground and the black of hollows. */
const NO_SHADE = /^(fire|flame|ember|smoke|smokeB|water|river|riverHi|dark|pitDark|earth|earthDark|spoil|soil|mud|ash|sawdust|wDust|wSlab|wSlabB|wSlabHi)$/;

/**
 * The common shading of the rustic models. A flat-lit low-poly model looks like plastic: this gives each
 * primitive a tone step (a "^n" suffix on its role, see TONE_SEP) from what is around it.
 *  - hollows: something close above it covers it (under an eave, between stacked logs, under a bench): darker, up to 3 steps;
 *  - the foot: touching the ground, one step darker (a contact shadow);
 *  - crests: nothing above it and it stands higher than its neighbours (a ridge, a log end, a rock top): one step lighter.
 * Flat faces cannot be shaded one by one here, so the cover is measured on the primitive's upward faces.
 */
export function shadeHollows(prims: Primitive[], strength = 1): Primitive[] {
  type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  type Up = { pts: Vec3[]; owner: number; n: Vec3; d: number; bb: Box };
  const boxes: Box[] = [], ups: Up[] = [], cell = 0.3, grid = new Map<number, number[]>();
  const key = (i: number, j: number) => (i + 512) * 4096 + (j + 512);
  prims.forEach((pr, k) => {
    const b: Box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
    for (const f of primFaces(pr)) {
      for (const p of f.pts) { b.x0 = Math.min(b.x0, p[0]); b.x1 = Math.max(b.x1, p[0]); b.y0 = Math.min(b.y0, p[1]); b.y1 = Math.max(b.y1, p[1]); b.z0 = Math.min(b.z0, p[2]); b.z1 = Math.max(b.z1, p[2]); }
      if (f.pts.length < 3) continue;
      const n = polyNormal(f.pts);
      if (n[2] < 0.25) continue; // only faces that look up can cover something
      const fb: Box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 0, z1: 0 };
      for (const p of f.pts) { fb.x0 = Math.min(fb.x0, p[0]); fb.x1 = Math.max(fb.x1, p[0]); fb.y0 = Math.min(fb.y0, p[1]); fb.y1 = Math.max(fb.y1, p[1]); }
      const id = ups.length;
      ups.push({ pts: f.pts, owner: k, n, d: n[0] * f.pts[0][0] + n[1] * f.pts[0][1] + n[2] * f.pts[0][2], bb: fb });
      for (let i = Math.floor(fb.x0 / cell); i <= Math.floor(fb.x1 / cell); i++) for (let j = Math.floor(fb.y0 / cell); j <= Math.floor(fb.y1 / cell); j++) {
        const g = grid.get(key(i, j)); if (g) g.push(id); else grid.set(key(i, j), [id]);
      }
    }
    boxes.push(b);
  });
  const inside = (pts: Vec3[], x: number, y: number): boolean => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      if ((pts[i][1] > y) !== (pts[j][1] > y) && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c;
    }
    return c;
  };
  /** The height of the highest upward surface above (x, y) and higher than zMin; -1 if none. */
  const lowestAbove = (x: number, y: number, zMin: number, self: number, zMax: number): number => {
    let best = -1;
    for (const id of grid.get(key(Math.floor(x / cell), Math.floor(y / cell))) ?? []) {
      const u = ups[id];
      if (u.owner === self || x < u.bb.x0 || x > u.bb.x1 || y < u.bb.y0 || y > u.bb.y1) continue;
      const z = (u.d - u.n[0] * x - u.n[1] * y) / u.n[2];
      if (z > zMin && z < zMax && inside(u.pts, x, y) && (best < 0 || z < best)) best = z;
    }
    return best;
  };
  return prims.map((pr, k) => {
    if (NO_SHADE.test(pr.role) || pr.role.includes(TONE_SEP)) return pr;
    const b = boxes[k];
    if (b.z1 - b.z0 < 1e-3 && b.z1 < 0.03) return pr; // a flat decal on the ground
    // samples spread over the primitive's footprint
    const nx = Math.max(1, Math.min(4, Math.round((b.x1 - b.x0) / 0.12))), ny = Math.max(1, Math.min(4, Math.round((b.y1 - b.y0) / 0.12)));
    let covered = 0, total = 0, gap = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = b.x0 + ((i + 0.5) / nx) * (b.x1 - b.x0), y = b.y0 + ((j + 0.5) / ny) * (b.y1 - b.y0);
      total++;
      const z = lowestAbove(x, y, (b.z0 + b.z1) / 2 + 0.01, k, b.z1 + 0.5);
      if (z >= 0) { covered++; gap += Math.min(1, (z - b.z1) / 0.5); }
    }
    const cover = covered / total;
    let tone = -Math.round(cover * (2.2 - 1.2 * (gap / Math.max(1, covered)))) * strength;
    if (b.z0 < 0.04 && cover < 0.5) tone -= 1; // contact shadow at the foot
    else if (cover === 0 && b.z1 - b.z0 < 0.4) {
      // a crest: higher than every neighbour round about
      let hi = true;
      for (let m = 0; m < boxes.length && hi; m++) {
        const o = boxes[m];
        if (m !== k && o.x0 < b.x1 + 0.12 && o.x1 > b.x0 - 0.12 && o.y0 < b.y1 + 0.12 && o.y1 > b.y0 - 0.12 && o.z1 > b.z1 + 0.01) hi = false;
      }
      if (hi) tone += 1;
    }
    tone = Math.max(-3, Math.min(2, tone));
    return tone === 0 ? pr : { ...pr, role: `${pr.role}${TONE_SEP}${tone}` };
  });
}

/**
 * A thick, shaggy thatch roof: narrow straw tufts that run down the slope, each a little turned, tilted and
 * longer or shorter than its neighbours, laid in overlapping courses from the eave up; a long ragged fringe at the
 * eave, ragged gable ends, a rolled ridge and crossed perches tied on top. The colour is brown straw, never yellow.
 * Centre (cx, cy), eave at z0, length `len` along x, width `wid` along y, rise H.
 */
export function thatchRoof(cx: number, cy: number, z0: number, len: number, wid: number, H: number, seed = 1, rows = 6): Primitive[] {
  const out: Primitive[] = [], hw = wid / 2 - 0.05, alpha = Math.atan2(H, hw), slope = Math.hypot(H, hw), seg = slope / rows;
  out.push({
    shape: "hull", role: "thatchCore", pos: [cx, cy, z0],
    planes: [[1, 0, 0, len / 2 * 0.95], [-1, 0, 0, len / 2 * 0.95], [0, 0, -1, 0], [0, H / hw, 1, H * 0.93], [0, -H / hw, 1, H * 0.93]],
  });
  const roles = ["thatch", "thatchB", "thatchC", "thatchB", "thatch", "thatch"];
  for (const s of [-1, 1]) {
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.45) / rows; // 0 at the eave, 1 at the ridge
      let x = -len / 2 - 0.02 - 0.15 * noise(seed + j * 7 + s), n = 0;
      while (x < len / 2 + 0.04) {
        const r1 = noise(seed * 3 + j * 31 + n * 7 + s * 101), r2 = noise(seed * 5 + j * 17 + n * 13 + s * 53), r3 = noise(seed * 9 + j * 5 + n * 3 + s * 29);
        const w = 0.2 + 0.12 * r1, across = seg * (1.8 + 0.5 * r2) + (j === 0 ? 0.12 : 0), edge = Math.abs(x) > len / 2 - 0.15;
        out.push({
          shape: "box", size: [w, across, 0.08 + 0.05 * r3], role: roles[Math.floor(r3 * 6) % 6],
          pos: [cx + Math.max(-len / 2 - 0.05, Math.min(len / 2 + 0.05, x + w / 2)), cy + s * (hw * (1 - t) + (j === 0 ? 0.04 + 0.1 * r2 : 0.04 * (r2 - 0.5))), z0 + H * t + 0.03 * j + 0.03 * r3 - 0.035 - (j === 0 ? 0.04 : 0)],
          rot: [-s * (alpha + (r2 - 0.5) * 0.1 + (j === 0 ? 0.14 : 0)), (r3 - 0.5) * 0.06, (r1 - 0.5) * (edge ? 0.5 : 0.1)],
        });
        x += w * (0.78 + 0.2 * r2); n++;
      }
    }
  }
  // the long shaggy fringe hanging at both eaves
  for (const s of [-1, 1]) for (let i = 0; i < Math.round(len / 0.1); i++) {
    const r1 = noise(seed * 11 + i * 3 + s * 7), r2 = noise(seed * 13 + i * 5 + s), x = cx - len / 2 + 0.04 + i * 0.1 + 0.03 * r2;
    out.push({ shape: "box", size: [0.04 + 0.03 * r1, 0.035, 0.16 + 0.2 * r1 * r2], role: r1 < 0.35 ? "thatchD" : r1 < 0.7 ? "thatchB" : "thatch", pos: [x, cy + s * (hw + 0.08 + 0.1 * r1), z0 - 0.15 - 0.12 * r1 * r2], rot: [-s * (0.35 + 0.35 * r1), 0, (r2 - 0.5) * 0.35] });
  }
  // a dark seam under each course, like the bands of a real thatch
  for (const s of [-1, 1]) for (let j = 1; j < rows; j++) out.push({ shape: "box", size: [len + 0.06, 0.04, 0.025], role: "thatchD", pos: [cx, cy + s * hw * (1 - j / rows) + s * 0.04, z0 + H * (j / rows) + 0.03 * j + 0.0], rot: [-s * alpha, 0, 0] });
  // the rolled ridge, thick and shaggy
  out.push(rod([cx - len / 2 - 0.03, cy, z0 + H + 0.03], [cx + len / 2 + 0.03, cy, z0 + H + 0.03], 0.16, 0.16, "thatchB", 8));
  for (let i = 0; i < Math.round(len / 0.3); i++) out.push({ shape: "blob", detail: 0, role: i % 3 ? "thatchC" : "thatch", jitter: 0.3, seed: seed + i, pos: [cx - len / 2 + 0.12 + i * 0.3, cy, z0 + H + 0.14], scale: [0.2, 0.17, 0.09] });
  // perches: a pole on each slope every 0.55, the two sides crossing over the ridge, lashed
  const nb = Math.max(2, Math.round(len / 0.55));
  for (let i = 0; i < nb; i++) {
    const x = cx - len / 2 + 0.18 + ((len - 0.36) * i) / (nb - 1);
    for (const s of [-1, 1]) out.push(rod([x, cy + s * (hw + 0.06), z0 + 0.06], [x + 0.05 * s, cy - s * 0.14, z0 + H + 0.36], 0.034, 0.03, "pole", 5));
    out.push(box("rope", 0.08, 0.08, 0.05, x, cy, z0 + H + 0.1));
  }
  return out;
}

/**
 * A grey shingle roof: staggered rows of wide overlapping boards of mixed greys, each a little crooked,
 * with a plank on the ridge. Same placement as `thatchRoof`.
 */
export function shingleRoof(cx: number, cy: number, z0: number, len: number, wid: number, H: number, seed = 1, rows = 8): Primitive[] {
  const out: Primitive[] = [], hw = wid / 2 - 0.045, alpha = Math.atan2(H, hw), seg = Math.hypot(H, hw) / rows;
  out.push({
    shape: "hull", role: "shingleCore", pos: [cx, cy, z0],
    planes: [[1, 0, 0, len / 2 * 0.95], [-1, 0, 0, len / 2 * 0.95], [0, 0, -1, 0], [0, H / hw, 1, H * 0.95], [0, -H / hw, 1, H * 0.95]],
  });
  const roles = ["shingle", "shingleB", "shingleC", "shingleD"];
  for (const s of [-1, 1]) {
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows;
      let x = -len / 2 - (j % 2 ? 0 : 0.2), n = 0;
      while (x < len / 2) {
        const r1 = noise(seed * 3 + j * 31 + n * 7 + s * 101), r2 = noise(seed * 5 + j * 17 + n * 13 + s * 53);
        const l = 0.3 + 0.22 * r1, x0 = Math.max(x, -len / 2), x1 = Math.min(x + l, len / 2);
        if (x1 - x0 > 0.04) {
          out.push({
            shape: "box", size: [x1 - x0 - 0.01, seg * 1.45, 0.04], role: roles[Math.floor(r1 * 4) % 4],
            pos: [cx + (x0 + x1) / 2, cy + s * hw * (1 - t), z0 + H * t + 0.012 * j + 0.012 * r2 - 0.02], rot: [-s * (alpha + (r2 - 0.5) * 0.07), 0, (r1 - 0.5) * 0.04],
          });
        }
        x += l; n++;
      }
    }
  }
  out.push(box("shingleD", len + 0.06, 0.14, 0.08, cx, cy, z0 + H - 0.03));
  return out;
}

/**
 * A log house body (ridge along x): round logs, a course along x then a course along y, crossed and
 * sticking out at the corners with pale cut ends. Half sizes hx, hy; `courses` rows high. Includes the dark
 * inside so the gaps between logs are dark. Returns the logs and the top height of the wall.
 */
export function logWalls(hx: number, hy: number, courses: number, seed = 1, r = 0.1): { prims: Primitive[]; top: number } {
  const out: Primitive[] = [], pitch = r * 1.82, roles = ["log", "logB", "logC", "logGrey"];
  out.push(box("dark", hx * 2 - 0.1, hy * 2 - 0.1, courses * pitch + 0.1, 0, 0, 0));
  for (let c = 0; c < courses; c++) {
    const z = 0.02 + r + c * pitch, over = 0.13 + 0.02 * noise(seed + c), alongX = c % 2 === 0;
    for (const s of [-1, 1]) {
      const role = roles[Math.floor(noise(seed * 7 + c * 5 + s * 3) * 4)];
      if (alongX) out.push(...trunk([-hx - over, s * hy, z], [hx + over, s * hy, z], r, role, "logCut", 8, 2));
      else out.push(...trunk([s * hx, -hy - over, z], [s * hx, hy + over, z], r, role, "logCut", 8, 2));
    }
  }
  // a few lashings of rope round the corner logs
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(cyl("rope", r * 1.08, 0.03, sx * (hx + 0.06), sy * hy, 0.02 + r * 0.0 + (courses - 1) * pitch - 0.0 + 0.0, 8));
  return { prims: out, top: 0.02 + courses * pitch };
}

/** A gable end: a triangle of vertical boards under the roof, at x = `x`, facing outwards (side +1 or -1). Half width hw at height z0, rise H. */
export function gableBoards(x: number, side: number, z0: number, hw: number, H: number): Primitive[] {
  const out: Primitive[] = [{ shape: "hull", role: "plankB", pos: [x, 0, z0], planes: [[1, 0, 0, 0.03], [-1, 0, 0, 0.03], [0, 0, -1, 0], [0, H / hw, 1, H], [0, -H / hw, 1, H]] }];
  const n = Math.round((hw * 2) / 0.13);
  for (let i = 1; i < n; i++) {
    const y = -hw + (i * hw * 2) / n, h = H * (1 - Math.abs(y) / hw);
    if (h > 0.05) out.push(box("woodDark", 0.015, 0.012, h - 0.02, x + side * 0.032, y, z0 + 0.01));
  }
  return out;
}

/** A plank door with frame, vertical boards, a crossbar and a rope handle, on a wall facing direction n (x or y), at (x, y), width w, height h. */
export function plankDoor(x: number, y: number, z: number, n: [number, number], w = 0.5, h = 0.8): Primitive[] {
  const out: Primitive[] = [];
  const alongX = n[1] !== 0; // wall runs along x when it faces y
  const at = (u: number, v: number, depth: number): [number, number, number] => alongX ? [x + u, y + n[1] * depth, z + v] : [x + n[0] * depth, y + u, z + v];
  const b = (role: string, sw: number, sh: number, sd: number, u: number, v: number, d: number): Primitive => {
    const p = at(u, v, d);
    return alongX ? box(role, sw, sd, sh, p[0], p[1], p[2]) : box(role, sd, sw, sh, p[0], p[1], p[2]);
  };
  out.push(b("woodDark", w, h, 0.04, 0, 0, 0.02), b("beam", 0.07, h + 0.08, 0.07, -w / 2 - 0.03, 0, 0.03), b("beam", 0.07, h + 0.08, 0.07, w / 2 + 0.03, 0, 0.03), b("beam", w + 0.17, 0.08, 0.07, 0, h, 0.03));
  for (let i = 0; i < 5; i++) out.push(b(i % 2 ? "plank" : "plankB", w / 5 - 0.012, h - 0.04, 0.03, -w / 2 + (i + 0.5) * (w / 5), 0.02, 0.045));
  out.push(b("woodDark", w - 0.04, 0.07, 0.03, 0, h * 0.25, 0.07), b("woodDark", w - 0.04, 0.07, 0.03, 0, h * 0.7, 0.07), b("rope", 0.03, 0.12, 0.035, w * 0.3, h * 0.45, 0.075));
  return out;
}

/** The tint of split, weathered wood for new roles: kit palettes use these names. */
export const RUSTIQUE_PALETTE: Record<string, string> = {
  thatch: "#7a6334", thatchB: "#6a5428", thatchC: "#8a7240", thatchD: "#4a3a1f", thatchCore: "#2a1f0e",
  shingle: "#716d65", shingleB: "#625e57", shingleC: "#7f7a70", shingleD: "#524e48", shingleCore: "#3b3834",
  logGrey: "#7a6b57", rockM: "#9b8a70", rockMB: "#7d6e58", rockMC: "#b09d80", rockMD: "#5e5244",
  // golden-brown straw (strands drawn by the `straw` material), twisted rope, round beige and brown rocks, grey chimney stones, grey-blue ore
  straw: "#b4934d", strawB: "#9e7e43", strawC: "#c6a763", strawD: "#7a6035", strawCore: "#33270f",
  cord: "#a58c58", cordDark: "#6a5838",
  boulder: "#97835f", boulderB: "#7d6850", boulderC: "#aa987b", boulderD: "#62523f",
  chim: "#625f5a", chimB: "#524f4b", chimTop: "#726f69",
  oreFe: "#5b708a", oreFeHi: "#869cb6", oreFeDark: "#3f4e60",
};
export const RUSTIQUE_MATERIALS: Record<string, Material> = {
  thatch: "thatch", thatchB: "thatch", thatchC: "thatch", thatchD: "thatch", thatchCore: "thatch",
  shingle: "wood", shingleB: "wood", shingleC: "wood", shingleD: "wood", shingleCore: "wood", logGrey: "bark", rockM: "rock", rockMB: "rock", rockMC: "rock", rockMD: "rock",
  straw: "straw", strawB: "straw", strawC: "straw", strawD: "straw", strawCore: "plain",
  cord: "twine", cordDark: "twine",
  boulder: "boulder", boulderB: "boulder", boulderC: "boulder", boulderD: "boulder",
  chim: "dryrock", chimB: "dryrock", chimTop: "dryrock",
  oreFe: "plain", oreFeHi: "plain", oreFeDark: "plain",
};

/** A band of rope tied round a pole at (x, y, z); `axis` is the direction of the pole. Thicker than the pole by 12%. */
export function lash(x: number, y: number, z: number, r: number, axis: "x" | "y" | "z" = "z", w = 0.055, role = "rope"): Primitive[] {
  const dark = role === "cord" ? "cordDark" : "ropeDark";
  const rot: Vec3 = axis === "z" ? [0, 0, 0] : axis === "x" ? [0, Math.PI / 2, 0] : [-Math.PI / 2, 0, 0];
  const d: Vec3 = axis === "z" ? [0, 0, -w / 2] : axis === "x" ? [-w / 2, 0, 0] : [0, -w / 2, 0];
  const out: Primitive[] = [{ shape: "frustum", r0: r * 1.14, r1: r * 1.14, h: w, sides: 8, role, pos: [x + d[0], y + d[1], z + d[2]], rot }];
  // a second, darker turn slightly offset and a knot hanging below, so the tie reads from above
  out.push({ shape: "frustum", r0: r * 1.18, r1: r * 1.18, h: w * 0.35, sides: 8, role: dark, pos: [x + d[0] + (axis === "x" ? w * 0.3 : 0), y + d[1] + (axis === "y" ? w * 0.3 : 0), z + d[2] + (axis === "z" ? w * 0.3 : 0)], rot });
  return out;
}

/** A rough boulder: a convex hull of unequal planes (angular like broken rock), half sizes rx, ry, height h, base at z. */
export function crag(role: string, x: number, y: number, z: number, rx: number, ry: number, h: number, seed = 1, n = 12): Primitive {
  const planes: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + noise(seed + i * 3) * 0.6) * Math.PI * 2) / n, c = Math.cos(a), s2 = Math.sin(a), e = 1 / Math.hypot(c / rx, s2 / ry);
    planes.push([c, s2, 0, e * (0.82 + 0.3 * noise(seed * 5 + i))]);
  }
  // a rounded, tilted top: four slanted planes under the flat one
  for (let k = 0; k < 4; k++) { const a = noise(seed + 80 + k) * 6.28; planes.push([Math.cos(a) * 0.7, Math.sin(a) * 0.7, 1, h * (0.86 + 0.1 * noise(seed + 95 + k))]); }
  planes.push([(noise(seed + 90) - 0.5) * 0.5, (noise(seed + 91) - 0.5) * 0.5, 1, h], [0, 0, -1, 0.03]);
  return { shape: "hull", planes, role, pos: [x, y, z], rot: [0, 0, noise(seed + 7) * 6.28] };
}

/**
 * A thick straw roof made of rolled courses: 4 rounded bolsters per slope (each cut in three uneven pieces), lying along the
 * ridge, each lower one overlapping the next; a long ragged fringe under the eave; a fat rolled ridge; crossed perches tied
 * over it. No flat boards: the strands are drawn by the `straw` material. Centre (cx, cy), eave at z0 (the outer surface of
 * the straw meets the wall plane there), length `len` along x, width `wid` along y, rise H. `south` is the side the camera sees.
 */
export function strawRoof(cx: number, cy: number, z0: number, len: number, wid: number, H: number, seed = 1, rows = 4): Primitive[] {
  const out: Primitive[] = [], hw = wid / 2, L = Math.hypot(H, hw);
  const roles = ["straw", "strawC", "strawB", "straw", "strawC"];
  // a point on a slope: t along it from the eave, d out of it (s = +1 south, -1 north)
  const at = (s: number, x: number, t: number, d: number): Vec3 => [x, cy + s * (hw - (hw / L) * t + (H / L) * d), z0 + (H / L) * t + (hw / L) * d];
  out.push({ shape: "hull", role: "strawCore", pos: [cx, cy, z0 - 0.02], planes: [[1, 0, 0, len / 2 * 0.96], [-1, 0, 0, len / 2 * 0.96], [0, 0, -1, 0], [0, H / hw, 1, H * 0.86], [0, -H / hw, 1, H * 0.86]] });
  for (const s of [1, -1]) {
    for (let j = 0; j < rows; j++) {
      const t = 0.15 + (j * (L - 0.5)) / (rows - 1), rho = 0.2 - 0.012 * j;
      const pieces = 3;
      for (let i = 0; i < pieces; i++) {
        const r1 = noise(seed * 3 + j * 11 + i * 5 + s * 7), r2 = noise(seed * 7 + j * 13 + i * 3 + s), r3 = noise(seed * 5 + j * 3 + i * 17 + s * 3);
        const x0 = -len / 2 + (i * len) / pieces - (i > 0 ? 0.1 : 0.0) + (i === 0 ? 0.0 : 0.04 * r1), x1 = -len / 2 + ((i + 1) * len) / pieces + (i < pieces - 1 ? 0.1 : 0.0);
        const d = 0.025 * (r2 - 0.5), tt = t + 0.04 * (r3 - 0.5);
        out.push(rod(at(s, cx + x0, tt, d), at(s, cx + x1 + 0.02 * r3, tt + 0.03 * (r1 - 0.5), d), rho * (0.88 + 0.3 * r1), rho * (0.88 + 0.3 * r2), roles[(j + i + (s > 0 ? 0 : 2)) % 5], 7));
      }
    }
  }
  // the ragged fringe under the eave: flat wisps of unequal length hanging and flaring out, long on the visible side
  for (const s of [1, -1]) {
    const step = s > 0 ? 0.062 : 0.2, n = Math.round(len / step);
    for (let i = 0; i < n; i++) {
      const r1 = noise(seed * 11 + i * 3 + s * 7), r2 = noise(seed * 13 + i * 5 + s), r3 = noise(seed * 29 + i * 7 + s * 5), x = cx - len / 2 + 0.04 + (i + 0.4 * r2) * step;
      const l = (s > 0 ? 0.1 : 0.1) + (s > 0 ? 0.15 : 0.14) * r1 * r1 + 0.04 * r3, a = at(s, x, 0.1, -0.06 - 0.08 * r2);
      out.push({ shape: "box", size: [step * (0.9 + 0.5 * r3), 0.022, l], role: r1 < 0.3 ? "strawD" : r1 < 0.65 ? "strawB" : "straw", pos: [a[0], a[1] + s * (0.03 + 0.06 * r1 + l * 0.15), a[2] - l * 0.95], rot: [-s * (0.25 + 0.3 * r1), 0, (r2 - 0.5) * 0.3] });
    }
  }
  // a short fringe along the foot of each higher row too, hanging over the row below
  for (const s of [1, -1]) for (let j = 1; j < rows; j++) {
    const t = 0.15 + (j * (L - 0.5)) / (rows - 1), step = s > 0 ? 0.12 : 0.18, n = Math.round(len / step);
    for (let i = 0; i < n; i++) {
      const r1 = noise(seed * 19 + j * 31 + i * 3 + s), r2 = noise(seed * 23 + j * 7 + i * 5 + s), a = at(s, cx - len / 2 + 0.05 + (i + r2) * step, t - 0.16, 0.14);
      out.push(rod(a, [a[0] + (r2 - 0.5) * 0.06, a[1] + s * 0.04, a[2] - 0.06 - 0.07 * r1], 0.03, 0.006, r1 < 0.4 ? "strawD" : "strawB", 4));
    }
  }
  // a short ragged tuft at each end of the lowest row, so the gable ends are not clean cuts
  for (const e of [-1, 1]) for (const s of [1, -1]) for (let j = 0; j < 4; j++) {
    const r1 = noise(seed * 17 + j * 5 + e * 3 + s), a = at(s, cx + e * (len / 2 - 0.02), 0.2 + j * 0.28, 0.02);
    out.push(rod(a, [a[0] + e * (0.05 + 0.05 * r1), a[1] + s * 0.02, a[2] - 0.12 - 0.06 * r1], 0.035, 0.012, j % 2 ? "strawD" : "strawB", 4));
  }
  // the rolled ridge: a fat bundle with lumps on top, ragged at both ends
  out.push(rod([cx - len / 2 - 0.04, cy, z0 + H + 0.1], [cx + len / 2 + 0.04, cy, z0 + H + 0.1], 0.19, 0.19, "strawB", 8));
  out.push(rod([cx - len / 2 - 0.02, cy - 0.04, z0 + H + 0.24], [cx + len / 2 + 0.02, cy + 0.03, z0 + H + 0.22], 0.12, 0.13, "strawC", 8));
  // perches: on each slope a pole every 0.55 resting on the crests, the two sides crossing over the ridge and tied
  const nb = Math.max(2, Math.round(len / 0.42));
  for (let i = 0; i < nb; i++) {
    const x = cx - len / 2 + 0.2 + ((len - 0.4) * i) / (nb - 1);
    for (const s of [1, -1]) out.push(rod(at(s, x + s * 0.03, -0.1, 0.2), at(s, x + s * 0.03, L + 0.32, 0.2), 0.027, 0.024, "pole", 6));
    const zc = z0 + H + 0.2 * (L / hw); // where the two poles cross, above the ridge
    out.push(...lash(x, cy, zc, 0.05, "y", 0.06, "cord"));
  }
  return out;
}

/**
 * Round log walls, every wall with a log at every course: the logs of the north and south walls (along x) lie at one height,
 * those of the east and west walls (along y) half a log higher, all of them running past the corners so the ends cross
 * and show their pale cuts. Half sizes hx, hy; `n` courses. Includes the dark inside. Returns the logs and the wall top.
 */
export function logWallsFull(hx: number, hy: number, n: number, seed = 1, r = 0.12): { prims: Primitive[]; top: number } {
  const out: Primitive[] = [], pitch = r * 1.82, roles = ["log", "logB", "logC", "logGrey", "log"];
  const top = 0.01 + r + (n - 1) * pitch + pitch / 2 + r;
  out.push(box("dark", hx * 2 - 0.05, hy * 2 - 0.05, top - 0.04, 0, 0, 0));
  for (let k = 0; k < n; k++) {
    const zx = 0.01 + r + k * pitch, zy = zx + pitch / 2;
    for (const s of [-1, 1]) {
      const ox = 0.11 + 0.05 * noise(seed + k * 3 + s), oy = 0.11 + 0.05 * noise(seed + k * 5 + s * 2);
      const rx = r * (0.95 + 0.1 * noise(seed * 3 + k + s)), ry = r * (0.95 + 0.1 * noise(seed * 5 + k * 7 + s));
      // tones set by hand: the generic hollow shading would darken every log that has another on top of it, so the whole wall goes black
      const tone = k === 0 ? "^-1" : k === n - 1 ? "^-1" : "^0";
      out.push(...trunk([-hx - ox, s * hy, zx], [hx + ox * (0.8 + 0.4 * noise(seed + k)), s * hy + 0.01 * noise(k), zx + 0.01], rx, roles[Math.floor(noise(seed * 7 + k * 5 + s * 3) * 5)] + tone, "logCut^0", 7, 2));
      out.push(...trunk([s * hx, -hy - oy, zy], [s * hx, hy + oy * (0.8 + 0.4 * noise(seed + k * 2)), zy + 0.01], ry, roles[Math.floor(noise(seed * 9 + k * 5 + s * 3) * 5)] + tone, "logCut^0", 7, 2));
    }
  }
  return { prims: out, top };
}

/**
 * A plank door in a wall facing +y (south) at (x, y), width w, height h: vertical boards of mixed brown bound by two cross
 * battens tied with rope, a diagonal brace, two split-log jambs and a lintel log. y is the outer face of the logs.
 */
export function southDoor(x: number, y: number, w = 0.5, h = 0.86): Primitive[] {
  const out: Primitive[] = [], z = 0.02;
  out.push(box("dark", w + 0.04, 0.05, h, x, y - 0.01, z));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const bw = w / n, off = 0.012 * noise(i * 3 + 1);
    out.push(box(i % 2 ? "plankB^0" : "plank^0", bw - 0.012, 0.045, h - 0.03 - 0.03 * noise(i + 9), x - w / 2 + (i + 0.5) * bw, y + 0.03 + off, z + 0.01));
  }
  for (const f of [0.2, 0.7]) {
    out.push(box("woodDark^0", w + 0.02, 0.035, 0.085, x, y + 0.07, z + h * f));
    for (const sx of [-1, 1]) out.push(...lash(x + sx * (w / 2 - 0.05), y + 0.07, z + h * f + 0.04, 0.02, "y", 0.05, "cord"));
  }
  out.push({ shape: "box", size: [0.07, 0.03, h * 0.82], role: "woodDark^0", pos: [x, y + 0.075, z + h * 0.09], rot: [0, -0.5, 0] });
  out.push(box("cord", 0.03, 0.05, 0.12, x + w * 0.3, y + 0.085, z + h * 0.45));
  for (const sx of [-1, 1]) out.push(...trunk([x + sx * (w / 2 + 0.07), y + 0.03, 0.0], [x + sx * (w / 2 + 0.07), y + 0.03, h + 0.1], 0.06, "log^0", "logCut^0", 7, 1));
  out.push(...trunk([x - w / 2 - 0.2, y + 0.03, h + 0.1], [x + w / 2 + 0.2, y + 0.03, h + 0.1], 0.065, "logB^0", "logCut^0", 7, 2));
  return out;
}

/** A small window with a tilted shutter in a wall facing +y at (x, y), centre height zc. */
export function southWindow(x: number, y: number, zc: number, w = 0.32, h = 0.26): Primitive[] {
  const out: Primitive[] = [box("dark", w, 0.05, h, x, y - 0.0, zc - h / 2)];
  out.push(box("woodDark", w + 0.12, 0.05, 0.05, x, y + 0.025, zc + h / 2), box("woodDark", w + 0.12, 0.06, 0.05, x, y + 0.03, zc - h / 2 - 0.05));
  for (const s of [-1, 1]) out.push(box("woodDark", 0.05, 0.05, h + 0.1, x + s * (w / 2 + 0.03), y + 0.025, zc - h / 2 - 0.05));
  out.push(box("plankB^0", 0.025, 0.16, h + 0.04, x + w / 2 + 0.05, y + 0.1, zc - h / 2 - 0.02, 0.15), box("woodDark^0", 0.03, 0.05, 0.04, x + w / 2 + 0.04, y + 0.03, zc - h / 2 + 0.03));
  out.push(box("woodDark", 0.02, 0.02, h, x, y + 0.03, zc - h / 2), box("woodDark", w, 0.02, 0.02, x, y + 0.03, zc));
  return out;
}

/**
 * A stack of grey stones, a little narrower towards the top, with a dark mouth and a flat capstone: no moss. Footprint centre (x, y),
 * from z0 to z0 + h. Stones are small boxes in courses, each a little turned and of its own grey.
 */
export function stoneChimney(x: number, y: number, z0: number, h: number, w = 0.36, seed = 1): Primitive[] {
  const out: Primitive[] = [], n = Math.max(3, Math.round(h / 0.1)), roles = ["chim", "chimB", "chimTop", "chim", "chimB"];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), ww = w * (1 - 0.1 * t), zk = z0 + (k * (h - 0.1)) / n;
    // two stones per course, side by side, then the next course turned by a quarter so the joints cross
    const alongX = k % 2 === 0, a = noise(seed + k * 3), b = noise(seed + k * 7);
    const cut = ww * (0.4 + 0.2 * a);
    for (const half of [0, 1]) {
      const len = half ? ww - cut - 0.01 : cut, pos = half ? cut / 2 + 0.005 : -(ww - cut) / 2 - 0.005, ox = alongX ? pos : 0, oy = alongX ? 0 : pos;
      out.push(box(roles[Math.floor((half ? b : a) * 5)], alongX ? len : ww, alongX ? ww : len, 0.1 + 0.015 * a, x + ox, y + oy, zk, (a - 0.5) * 0.12));
    }
  }
  out.push(box("chimTop", w + 0.05, w + 0.05, 0.06, x, y, z0 + h - 0.06), box("dark", w * 0.62, w * 0.62, 0.02, x, y, z0 + h + 0.0));
  return out;
}

/** A rounded boulder: a stretched icosphere (blob), flatter on top, a little uneven; base at z. */
export function boulder(role: string, x: number, y: number, z: number, rx: number, ry: number, h: number, seed = 1, detail = 1): Primitive {
  return { shape: "blob", detail, role, jitter: 0.1, seed, pos: [x, y, z + h * 0.45], rot: [0, 0, noise(seed + 3) * 6.28], scale: [rx, ry, h * 0.55] };
}

/**
 * An ore block: a faceted polyhedron whose faces stay sharp under the smoothed lighting (the page rounds the light between faces
 * that meet at less than 55 degrees, so no two neighbouring faces here do): four sides, four steeper slanted faces turned half a
 * quarter from them, a flat cap, all at unequal distances. Half sizes rx, ry, height h, base at z.
 */
export function oreBlock(role: string, x: number, y: number, z: number, rx: number, ry: number, h: number, seed = 1): Primitive {
  const planes: [number, number, number, number][] = [], a0 = noise(seed) * 1.57;
  for (let k = 0; k < 4; k++) {
    const a = a0 + k * 1.5708 + (noise(seed + k * 3) - 0.5) * 0.4, c = Math.cos(a), s2 = Math.sin(a), e = 1 / Math.hypot(c / rx, s2 / ry);
    planes.push([c, s2, 0, e * (0.8 + 0.3 * noise(seed * 5 + k))]);
    const b = a0 + 0.7854 + k * 1.5708 + (noise(seed + 20 + k) - 0.5) * 0.4, c2 = Math.cos(b), s3 = Math.sin(b);
    planes.push([c2 * 1.05, s3 * 1.05, 1, h + 0.12 * Math.max(rx, ry) * 1.0 + 0.08 * h * noise(seed + 30 + k)]);
  }
  planes.push([0, 0, 1, h], [0, 0, -1, 0.02]);
  return { shape: "hull", planes, role, pos: [x, y, z], rot: [0, 0, noise(seed + 7) * 6.28] };
}

void ({} as Vec3);

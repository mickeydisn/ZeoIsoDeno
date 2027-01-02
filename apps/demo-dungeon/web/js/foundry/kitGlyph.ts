/// <reference lib="dom" />
/**
 * The picture of a kit: its track in its true shape, as the slant view sees it, as a small SVG made from the data each time
 * (nothing is stored). `kitSvg` only writes the string, and needs no page.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import { type Kit, plantFor } from "./kits.ts";
import { sample, STRIDE } from "./shape.ts";
import { groundOf } from "./ground.ts";

const CLIMB = "#6fd3ff", DESCEND = "#ff9a3d", LEVEL = "#ffe27a", EDGE = "#15111d", IN = "#35d873", OUT = "#ff4b3e";
/** Bytes a picture should stay under. */
const MOST = 4000;
// (the angles of the slant view: camera.ts)
const AZ = Math.atan2(TO_CAMERA[1], TO_CAMERA[0]), EL = Math.atan2(TO_CAMERA[2], Math.hypot(TO_CAMERA[0], TO_CAMERA[1]));
const COS = Math.cos(AZ), SIN = Math.sin(AZ), DOWN = Math.sin(EL), TALL = Math.cos(EL);
/** Heights are drawn taller than they are: a way down that goes away from the eye would look level. */
const MORE = 1.5;

type Pt = [number, number];
/** Where a point of the world is on the picture (y going down), and how near to the eye. */
const flat = (x: number, y: number, z: number): [number, number, number] => {
  const toward = x * COS + y * SIN;
  return [y * COS - x * SIN, toward * DOWN - z * TALL * MORE, toward * TALL + z * DOWN];
};
interface Bit { pts: Pt[]; colour: string; depth: number }

/** The points that matter: those off the straight line by more than `tol`. */
function thin(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d > far) far = d, at = i;
  }
  if (far <= tol) return [pts[0], pts[pts.length - 1]];
  return [...thin(pts.slice(0, at + 1), tol).slice(0, -1), ...thin(pts.slice(at), tol)];
}
const num = (v: number): string => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, "$1.");
const join = (a: number, b: number): string => `${num(a)}${num(b).startsWith("-") ? "" : " "}${num(b)}`;
/** A line as a path, in steps from its start (rounded as they go, so that nothing drifts). */
function path(pts: Pt[]): string {
  let [x, y] = pts[0].map((v) => Math.round(v * 10) / 10), steps = "";
  const d = `M${join(x, y)}`;
  for (const p of pts.slice(1)) {
    const [u, v] = p.map((n) => Math.round(n * 10) / 10);
    if (u === x && v === y) continue;
    const s = join(u - x, v - y);
    steps += `${steps && !s.startsWith("-") ? " " : ""}${s}`, x = u, y = v;
  }
  return `${d}l${steps || "0 0"}`;
}
const same = (a: Pt, b: Pt): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.15;
const stroke = (d: string, colour: string, width: number, more = ""): string => d ? `<path d="${d}" stroke="${colour}" stroke-width="${num(width)}"${more}/>` : "";

export function kitSvg(k: Kit, size: { w: number; h: number }, turn = 0): string {
  const p = plantFor(k, turn);
  const bits: (Bit & { raw: Pt[] })[] = [], shadows: Pt[][] = [], legs: [Pt, Pt][] = [], ends: [Pt, Pt][] = [], all: Pt[] = [];
  for (const t of p.tracks) {
    const shadow: Pt[] = [];
    let first: Pt | undefined, last: Pt | undefined;
    t.path.forEach((q, i) => {
      if (q.cell < 0) return;
      const s = sample(p, t, i), floor = groundOf(p, q.cell) * LEVEL_Z, raw: Pt[] = [];
      let depth = 0;
      for (let j = 0; j < s.length; j += STRIDE) {
        const [x, y, near] = flat(s[j], s[j + 1], s[j + 2]), [u, v] = flat(s[j], s[j + 1], floor);
        raw.push([x, y]), depth += near;
        shadow.push([u, v]), all.push([x, y], [u, v]);
      }
      const rise = s[s.length - STRIDE + 2] - s[2];
      bits.push({ raw, pts: raw, colour: rise > 0.1 ? CLIMB : rise < -0.1 ? DESCEND : LEVEL, depth: depth / raw.length });
      first ??= raw[0], last = raw[raw.length - 1];
      // (a leg at every other piece that stands high)
      const j = (s.length / STRIDE >> 1) * STRIDE;
      if (i % 2 === 0 && s[j + 2] - floor > LEVEL_Z * 1.2) {
        const a = flat(s[j], s[j + 1], s[j + 2]), b = flat(s[j], s[j + 1], floor);
        legs.push([[a[0], a[1]], [b[0], b[1]]]);
      }
    });
    if (first) shadows.push(shadow), ends.push([first, last!]);
  }
  const { w, h } = size, dot = Math.max(2, Math.min(w, h) * 0.055), edge = dot * 1.7 + 1;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of all) x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round">`;
  if (!all.length) return `${open}</svg>`;
  // (a short kit is not blown up)
  const scale = Math.min((w - edge * 2) / Math.max(x1 - x0, 0.1), (h - edge * 2) / Math.max(y1 - y0, 0.1), h / 3);
  const ox = w / 2 - (x0 + x1) / 2 * scale, oy = h / 2 - (y0 + y1) / 2 * scale;
  const put = ([x, y]: Pt): Pt => [ox + x * scale, oy + y * scale];
  const wide = Math.max(1.4, Math.min(5, scale * 0.28, Math.min(w, h) / 14));
  bits.sort((a, b) => a.depth - b.depth);

  /** `tol`: how rough; `plain`: too many pieces to pass one over the other, they go colour by colour. */
  const draw = (tol: number, plain: boolean, bare = false): string => {
    const runs: { pts: Pt[]; colour: string }[] = [];
    for (const bit of bits) {
      const pts = thin(bit.raw.map(put), tol), was = runs[runs.length - 1];
      if (was?.colour === bit.colour && same(was.pts[was.pts.length - 1], pts[0])) was.pts.push(...pts.slice(1));
      else if (was?.colour === bit.colour && same(was.pts[0], pts[pts.length - 1])) was.pts.unshift(...pts.slice(0, -1));
      else runs.push({ pts, colour: bit.colour });
    }
    let out = open;
    // (`bare`: a very big one keeps its track alone)
    if (!bare) out += stroke(shadows.map((s) => path(thin(s.map(put), tol))).join(""), "#000", wide * 0.7, ' opacity=".35"');
    if (!bare) out += stroke(legs.map(([a, b]) => path([put(a), put(b)])).join(""), "#8d83ad", Math.max(0.7, wide * 0.3));
    const line = (r: { pts: Pt[] }) => path(thin(r.pts, tol));
    if (plain) {
      if (!bare) out += stroke(runs.map(line).join(""), EDGE, wide + 2);
      for (const c of [LEVEL, CLIMB, DESCEND]) out += stroke(runs.filter((r) => r.colour === c).map(line).join(""), c, wide);
    } else {
      for (const r of runs) {
        const d = line(r);
        // (the dark edge stops short, so that it does not bite into the piece it follows)
        out += stroke(d, EDGE, wide + 2, ' stroke-linecap="butt"') + stroke(d, r.colour, wide);
      }
    }
    const circle = (at: Pt, r: number, more: string) => `<circle cx="${num(at[0])}" cy="${num(at[1])}" r="${num(r)}" ${more}/>`;
    ends.forEach(([a, b]) => out += circle(put(a), dot, `fill="${IN}" stroke="${EDGE}"`) + circle(put(b), dot, `fill="${OUT}" stroke="${EDGE}"`));
    const anchor = ends[k.at.line]?.[k.at.end];
    if (anchor) out += circle(put(anchor), dot + 1.5, 'stroke="#fff" stroke-width="1.4"');
    return `${out}</svg>`;
  };
  let svg = "";
  for (const [tol, plain] of [[0.25, false], [0.5, false], [0.9, false], [0.5, true], [1, true], [1.8, true], [3, true], [5, true]] as const) {
    svg = draw(tol, plain, tol > 1);
    if (svg.length < MOST) break;
  }
  return svg;
}

export function kitGlyph(k: Kit, size: { w: number; h: number }, turn = 0): HTMLElement {
  const el = document.createElement("span");
  el.className = "kglyph", el.style.display = "inline-block", el.style.lineHeight = "0";
  el.innerHTML = kitSvg(k, size, turn);
  return el;
}

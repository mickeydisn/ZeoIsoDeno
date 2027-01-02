/**
 * Styliser: primitives -> EnvMesh. Only `lowpoly` for now (flat facets, a
 * small random light change per face, darker at the foot). `rounded` and
 * `voxel` come later (STORY step 8) and fall back to `lowpoly`.
 */
import { subRng } from "./params.ts";
import { type Face, polyNormal, primFaces } from "./primitives.ts";
import type { EnvMesh, EnvStyle, Primitive, ShadeConf, Vec3 } from "./types.ts";

export const DEFAULT_SHADE: ShadeConf = { faceJitter: 0.06, heightAO: 0.25 };

/** Colour of a role when the palette lacks it: a grey that shows the mistake without breaking. */
export const MISSING_COLOR = "#9a9a9a";

/** "#rrggbb" (or "#rgb") -> r, g, b in 0..1. */
export function hexColor(hex: string): Vec3 {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : 0x9a9a9a;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * A tone suffix on a role: "log^-2" is the colour of "log" two steps darker, "log^2" two steps lighter.
 * Kits add it to shade hollows and light edges (see shadeHollows in kits/drawing/rustique.ts); the palette needs no extra entry.
 */
export const TONE_SEP = "^";

/** "log^-2" -> ["log", -2]; a plain role -> [role, 0]. */
export function splitTone(role: string): [string, number] {
  const i = role.lastIndexOf(TONE_SEP);
  if (i < 0) return [role, 0];
  const t = Number(role.slice(i + 1));
  return Number.isFinite(t) ? [role.slice(0, i), t] : [role, 0];
}

/** A colour `t` tone steps darker (t < 0) or lighter (t > 0). */
export function toneColor(c: Vec3, t: number): Vec3 {
  if (t === 0) return c;
  const k = t < 0 ? Math.max(0.22, 1 + 0.24 * t) : 1 + 0.13 * t, add = t > 0 ? 0.018 * t : 0;
  return [Math.min(1, c[0] * k + add), Math.min(1, c[1] * k + add), Math.min(1, c[2] * k + add * 0.8)];
}

/** A mesh from flat faces: each face fanned into triangles with its own vertices, normal and colour. */
export function facesToMesh(faces: Face[], colorOf: (face: Face, i: number) => Vec3): EnvMesh {
  let nv = 0, nt = 0;
  for (const f of faces) nv += f.pts.length, nt += f.pts.length - 2;
  const positions = new Float32Array(nv * 3), normals = new Float32Array(nv * 3), colors = new Float32Array(nv * 3);
  const index = new Uint32Array(nt * 3);
  let v = 0, t = 0;
  faces.forEach((f, i) => {
    const n = polyNormal(f.pts), c = colorOf(f, i), first = v;
    for (const p of f.pts) {
      positions.set(p, v * 3), normals.set(n, v * 3), colors.set(c, v * 3);
      v++;
    }
    for (let k = 1; k < f.pts.length - 1; k++) index.set([first, first + k, first + k + 1], 3 * t++);
  });
  return { positions, normals, colors, index };
}

/** The faces of a model's primitives, without the ones too small to see. */
export function modelFaces(prims: Primitive[]): Face[] {
  return prims.flatMap((p, solid) => primFaces(p).map((f) => ({ ...f, solid }))).filter((f) => f.pts.length >= 3);
}

/** Primitives -> mesh in style `style`, coloured from `palette` and shaded by `shade`, the jitter drawn from `seed`. */
export function stylize(
  prims: Primitive[],
  palette: Record<string, string>,
  opts: { style?: EnvStyle; shade?: Partial<ShadeConf>; seed?: number } = {},
): EnvMesh {
  const shade = { ...DEFAULT_SHADE, ...opts.shade };
  const faces = modelFaces(prims);
  const rng = subRng(opts.seed ?? 0, "shade");
  let top = 0;
  for (const f of faces) for (const p of f.pts) top = Math.max(top, p[2]);
  const colors = new Map<string, Vec3>();
  const roleColor = (role: string) => {
    let c = colors.get(role);
    if (!c) {
      const [base, tone] = splitTone(role);
      colors.set(role, c = toneColor(hexColor(palette[role] ?? palette[base] ?? MISSING_COLOR), palette[role] ? 0 : tone));
    }
    return c;
  };
  return facesToMesh(faces, (f) => {
    const base = roleColor(f.role);
    const z = f.pts.reduce((s, p) => s + p[2], 0) / f.pts.length;
    const ao = top > 1e-9 ? 1 - shade.heightAO * (1 - Math.max(0, Math.min(1, z / top))) : 1;
    const k = ao * (1 + shade.faceJitter * (rng() * 2 - 1));
    return [base[0] * k, base[1] * k, base[2] * k];
  });
}

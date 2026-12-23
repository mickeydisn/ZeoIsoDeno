/**
 * Software rasteriser: an EnvMesh seen in one of the game's 4 directions ->
 * a 192x224 cell (Raster, transparent background). Pure, so the server's
 * pipeline renders the sheets and the browser's sprite preview calls the same
 * function: same picture.
 *
 * Camera: the game's own projection (`project` of the tile guide,
 * placement.ts): the tile's bottom vertex at (96, 216), 64 / 32 px per tile
 * along x and y, 78 px per level. The model's origin is the tile's centre;
 * a direction turns the model by its quarter turns (DIR_TURNS), as the tile
 * guide turns its forms. The light is the same on screen in every direction.
 */
import { Raster } from "../../raster/raster.ts";
import { ASSET_CELL_H, ASSET_CELL_W } from "../../config/paths.ts";
import { TILE_ISO } from "../tileIso/tileIsoConfig.ts";
import { dot, norm } from "./primitives.ts";
import type { EnvLight, EnvMesh, EnvView, Vec3 } from "./types.ts";

/**
 * The Voxel Rigger's light (web/config/appearance.json): white sky over a
 * grey ground, white sun. Its sun (-4, 8, 6) (left, up, front of the camera)
 * is here in the NE view's frame: left is (-1, 1), front (-1, -1), lowered
 * (height 5, not 8). Set against the old biome assets (NatureTree.png): the
 * left face and the top show 0.95 of the albedo, the right face 0.56 (the
 * old ones: 0.65 of the left).
 */
export const DEFAULT_LIGHT: EnvLight = {
  sky: [1, 1, 1],
  ground: [0x8d / 255, 0x93 / 255, 0xa0 / 255],
  skyIntensity: 0.6,
  sun: [1, 1, 1],
  sunIntensity: 0.6,
  sunDir: [(-4 - 6) / Math.SQRT2, (4 - 6) / Math.SQRT2, 5],
};

export const DEFAULT_VIEW: EnvView = { turns: 0, supersample: 2, light: DEFAULT_LIGHT };

/**
 * Towards the camera: the direction the game's projection flattens
 * (64 (x - y) = 0 and 32 (x + y) + 78 z = 0), pointing up. A point is nearer
 * the more it goes this way.
 */
export const TO_CAMERA: Vec3 = [-1, -1, (2 * TILE_ISO.stepY) / TILE_ISO.levelH];

/** A model point turned by `turns` quarter turns (counter-clockwise seen from above) about its origin. */
export function turn(p: Vec3, turns: number): Vec3 {
  const a = (turns * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

/** Cell px (x, y) and nearness of a model point seen with `turns`. */
export function projectModel(p: Vec3, turns: number): Vec3 {
  const [x, y, z] = turn(p, turns);
  const mx = 0.5 + x, my = 0.5 + y;
  return [
    TILE_ISO.anchorX + TILE_ISO.stepX * (mx - my),
    TILE_ISO.anchorY - TILE_ISO.stepY * (mx + my) - TILE_ISO.levelH * z,
    dot([x, y, z], TO_CAMERA),
  ];
}

/** Colour of a face of albedo `c` and normal `n` (already turned): hemisphere + sun, Lambert, as three.js r128. */
export function shadeFace(c: Vec3, n: Vec3, light: EnvLight): Vec3 {
  const sun = norm(light.sunDir);
  const up = 0.5 + 0.5 * n[2], lam = Math.max(0, dot(n, sun));
  const out: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const hemi = (light.ground[i] + (light.sky[i] - light.ground[i]) * up) * light.skyIntensity;
    out[i] = Math.min(1, c[i] * (hemi + light.sun[i] * light.sunIntensity * lam));
  }
  return out;
}

/** The mesh drawn in one cell (ASSET_CELL_W x ASSET_CELL_H unless given). */
export function renderMesh(
  mesh: EnvMesh,
  view: Partial<EnvView> = {},
  size: { w: number; h: number; dx?: number; dy?: number } = { w: ASSET_CELL_W, h: ASSET_CELL_H },
): Raster {
  const v = { ...DEFAULT_VIEW, ...view };
  const S = Math.max(1, Math.round(v.supersample));
  const W = size.w * S, H = size.h * S;
  const depth = new Float32Array(W * H).fill(-Infinity);
  const color = new Float32Array(W * H * 3);
  const toCam = TO_CAMERA;

  const { positions: P, normals: N, colors: C, index } = mesh;
  const vert = (i: number): Vec3 => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  // `dx`, `dy`: where the cell's origin moves, for a cell larger than the game's
  const place = (i: number): Vec3 => {
    const p = projectModel(vert(i), v.turns);
    return [p[0] + (size.dx ?? 0), p[1] + (size.dy ?? 0), p[2]];
  };
  for (let t = 0; t < index.length; t += 3) {
    const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2];
    const n = turn([N[i0 * 3], N[i0 * 3 + 1], N[i0 * 3 + 2]], v.turns);
    if (dot(n, toCam) <= 1e-9) continue; // back face
    const a = place(i0), b = place(i1), c = place(i2);
    const ax = a[0] * S, ay = a[1] * S, bx = b[0] * S, by = b[1] * S, cx = c[0] * S, cy = c[1] * S;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-12) continue;
    const rgb = shadeFace([C[i0 * 3], C[i0 * 3 + 1], C[i0 * 3 + 2]], n, v.light);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    const inv = 1 / area;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        // Barycentric weights (the sign of `area` cancels out).
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * inv;
        const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * inv;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
        const z = w0 * a[2] + w1 * b[2] + w2 * c[2];
        const k = y * W + x;
        if (z <= depth[k]) continue;
        depth[k] = z;
        color[k * 3] = rgb[0], color[k * 3 + 1] = rgb[1], color[k * 3 + 2] = rgb[2];
      }
    }
  }

  // Average the S x S samples of each pixel: colour of the covered ones, alpha = coverage.
  const out = new Raster(size.w, size.h);
  const px = out.data;
  for (let y = 0; y < size.h; y++) {
    for (let x = 0; x < size.w; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const k = (y * S + j) * W + x * S + i;
          if (depth[k] === -Infinity) continue;
          r += color[k * 3], g += color[k * 3 + 1], b += color[k * 3 + 2], n++;
        }
      }
      if (!n) continue;
      const d = (y * size.w + x) * 4;
      px[d] = Math.round((r / n) * 255), px[d + 1] = Math.round((g / n) * 255), px[d + 2] = Math.round((b / n) * 255);
      px[d + 3] = Math.round((n / (S * S)) * 255);
    }
  }
  return out;
}

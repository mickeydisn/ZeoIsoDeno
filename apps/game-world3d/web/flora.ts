/// <reference lib="dom" />
/**
 * The map's items drawn with the Voxel Environment models
 * (iso-config/asset-voxel-env, the app apps/asset-voxel-env), not cones.
 *
 * An item key of the map config is `<label>_<DIR>#<cFilter>`
 * (iso-config/generator-map/<config>/items.json):
 *
 * - `label` is a row of a Voxel Environment sheet: its model and seed. Each
 *   label is generated with `SEEDS` seeds (seed, seed + 1, ...: the variation
 *   of the model's ranges, as in the app), picked by tile.
 * - `DIR` turns the model by quarter turns (NE 0, NW 1, SW 2, SE 3).
 * - `cFilter` is the biome's colour variation (H hue, S saturation, C, B),
 *   read with the iso game's parser and applied like the game's sprites, in
 *   the shader (instance colour = the filter), so one mesh serves every colour.
 *   Unlike the game, the hue turns only the models' turquoise part (leaves,
 *   grass, rock), not the bark or the petals.
 *
 * A label with no model (an old key) is drawn as the old green cone.
 * Each model also has a proxy of 8 triangles (a diamond in its crown and
 * trunk colours) for the chunks farther away. Configs and lib are only read.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import type { EnvMesh, ModelConf, SheetRow } from "@iso-engine/asset/voxelEnv/types.ts";
import { itemAsset } from "@iso-engine/config/relations.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { canvasFilterStrToValue } from "@iso-game/render/asset/assetUtils.ts";
import { envGeometry } from "../../../libs/web/voxelEnvThree.ts";
import { PALETTE } from "./look/palette.ts";

/** Shapes per label (the model's seed, seed + 1, ...). */
export const SEEDS = 3;
/**
 * Size in the world of each sheet's models (the models are in tiles; seen from
 * the 3D camera trees are thin and flowers vanish at 1). A row's label not
 * listed keeps 1. Tried values: trees ~2 to 4 tiles high, flowers ~0.5.
 */
export const SHEET_SCALE: Record<string, number> = { VoxTree: 2, VoxFlower: 2.5, VoxRock: 1.2 };
/** Labels with their own size (overrides their sheet's): crops are already tall. */
export const LABEL_SCALE: Record<string, number> = {
  vox_crops_bambooStageA: 1.6,
  vox_crops_bambooStageB: 1.6,
  vox_crops_wheatStageA: 1.8,
  vox_crops_wheatStageB: 1.8,
};
/** Every item but the trees is drawn this much smaller (several of them share a tile: see `COPIES_MIN` of chunks.ts). */
export const FLORA_SHRINK = 1 / 6;
/** Under this height in the world (before `FLORA_SHRINK`) an item is small (pebbles): no proxy, drawn only near. */
const SMALL = 0.3;
/** Quarter turns of each direction (the Voxel Environment's DIR_TURNS). */
const TURNS: Record<string, number> = { NE: 0, NW: 1, SW: 2, SE: 3 };
/** The old cone, for an item whose label has no model. */
const CONE_COLOR = PALETTE.tree.cone;

export interface FloraShape {
  geo: THREE.BufferGeometry;
  tris: number;
}

/** A label's look: its shapes (one per seed), its proxy, its size. */
export interface FloraLabel {
  name: string;
  shapes: FloraShape[];
  proxy: FloraShape | null;
  small: boolean;
  /** A tree (sheet VoxTree): its own size, one per tile, in the middle of it. */
  tree: boolean;
  /** Size in the world (SHEET_SCALE, LABEL_SCALE). */
  scale: number;
  /** Mean triangles of its shapes. */
  tris: number;
}

/**
 * Colour variation in the vertex shader, the same steps as the game's
 * `colorVariation` (iso-game/render/asset/assetUtils.ts): hue turned, then
 * saturation × S, then × B, then towards white by C. The instance colour
 * carries (H, S, C * 1000 + B); S = 0: no filter.
 */
const FILTER_GLSL = /* glsl */ `
vec3 cfToHsl(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float l = (mx + mn) * 0.5, d = mx - mn;
  if (d < 1e-5) return vec3(0.0, 0.0, l);
  float s = l > 0.5 ? d / (2.0 - mx - mn) : d / (mx + mn);
  float h = mx == c.r ? (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0) : mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0;
  return vec3(h / 6.0, s, l);
}
float cfHue(float p, float q, float t) {
  t = fract(t);
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}
vec3 cfToRgb(vec3 h) {
  if (h.y <= 0.0) return vec3(h.z);
  float q = h.z < 0.5 ? h.z * (1.0 + h.y) : h.z + h.y - h.z * h.y, p = 2.0 * h.z - q;
  return vec3(cfHue(p, q, h.x + 1.0 / 3.0), cfHue(p, q, h.x), cfHue(p, q, h.x - 1.0 / 3.0));
}
vec3 cfApply(vec3 c, vec3 f) {
  if (f.y <= 0.0) return c;
  if (f.x != 0.0) {
    // only the models' recolourable part turns (turquoise leaves, grass, rock: hues ~110-230 deg);
    // bark and petals keep their colour (the game turns the whole sprite: brown bark became pink)
    vec3 h = cfToHsl(c);
    float w = smoothstep(0.30, 0.36, h.x) * (1.0 - smoothstep(0.58, 0.64, h.x));
    h.x = fract(h.x + w * f.x / 360.0);
    c = clamp(cfToRgb(h), 0.0, 1.0);
  }
  vec3 h = cfToHsl(c); h.y *= f.y / 100.0; c = clamp(cfToRgb(h), 0.0, 1.0);
  float con = floor(f.z / 1000.0), bri = f.z - con * 1000.0;
  if (bri != 100.0) c = clamp(c * bri / 100.0, 0.0, 1.0);
  if (con != 100.0) c = clamp(c * con / 100.0 + 1.0 - con / 100.0, 0.0, 1.0);
  return c;
}
`;

/**
 * Peinture de la végétation, après le filtre de couleur du biome (palette: `PALETTE.tree`) :
 * - le feuillage (teintes vertes à turquoise, ni claires comme la roche) devient un vert sourd,
 *   olive à sauge, varié d'un arbre à l'autre (hash de sa place), plus sombre à la base
 *   et plus chaud au sommet (`aH` = hauteur dans le modèle, 0 au pied, 1 au sommet) ;
 * - le tronc orangé devient brun gris ;
 * - la roche turquoise sans filtre devient grise.
 * Les fleurs, champignons et blés gardent leurs couleurs.
 */
const f = (x: number) => x.toFixed(3);
const T = PALETTE.tree;
const PAINT_GLSL = /* glsl */ `
vec3 fPaint(vec3 c, float h, float ih) {
  vec3 hsl = cfToHsl(c);
  float hue = hsl.x * 360.0, s = hsl.y, l = hsl.z;
  float bark = smoothstep(4.0, 10.0, hue) * (1.0 - smoothstep(24.0, 30.0, hue)) * smoothstep(0.3, 0.5, s);
  vec3 bc = cfToRgb(vec3((${f(T.barkHue)} + (ih - 0.5) * 6.0) / 360.0, ${f(T.barkSat)} + 0.08 * ih, clamp(l * ${f(T.barkLight)}, 0.16, 0.42)));
  float leafHue = smoothstep(80.0, 100.0, hue) * (1.0 - smoothstep(225.0, 245.0, hue)) * smoothstep(0.10, 0.28, s);
  float rock = smoothstep(0.62, 0.74, l);
  float hh = ${f(T.leafHue)} + (hue - 100.0) * 0.18 + (ih - 0.5) * 16.0 - h * ${f(T.topWarm)};
  float ss = mix(0.7, 1.0, clamp(s, 0.0, 1.0)) * ${f(T.leafSat)} * (0.85 + 0.3 * fract(ih * 7.3));
  float ll = clamp(l * ${f(T.leafLight)}, 0.12, 0.5) * mix(${f(T.baseDark)}, ${f(T.topLight)}, h) * (0.92 + 0.16 * fract(ih * 3.7));
  vec3 lc = cfToRgb(vec3(clamp(hh, 55.0, 130.0) / 360.0, ss, clamp(ll, 0.08, 0.6)));
  vec3 stone = vec3(l) * vec3(1.03, 1.0, 0.94);
  c = mix(c, bc, bark);
  c = mix(c, lc, leafHue * (1.0 - rock));
  c = mix(c, stone, leafHue * rock);
  return c;
}
`;

/** The wind: time (s) and strength (0 = still), shared by the items' material. */
export interface WindUniforms {
  uTime: { value: number };
  uWind: { value: number };
}

/**
 * Sway in the wind, in the model's frame before the instance matrix: the
 * higher a vertex, the more it bends (the foot stays put); the phase follows
 * the instance's place, with slow gusts crossing the land.
 */
const WIND_GLSL = /* glsl */ `
#ifdef USE_INSTANCING
  {
    vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
    float gust = 0.55 + 0.45 * sin(uTime * 0.45 + ip.x * 0.021 + ip.y * 0.013);
    float ph = uTime * 1.7 + ip.x * 0.37 + ip.y * 0.29;
    float y = max(transformed.y, 0.0);
    float bend = uWind * gust * (0.05 * y + 0.035 * y * y);
    transformed.x += sin(ph) * bend;
    transformed.z += cos(ph * 0.83 + 1.3) * bend * 0.6;
  }
#endif
`;

/** The material of every item: vertex colours, the instance colour as the colour filter, the wind. */
export function floraMaterial(wind: WindUniforms): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uWind;\nattribute float aH;\n${FILTER_GLSL}${PAINT_GLSL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WIND_GLSL}`)
      .replace(
        "#include <color_vertex>",
        `vColor = vec3(1.0);
#ifdef USE_COLOR
  vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor = cfApply(vColor, instanceColor);
#endif
  {
    float ih = 0.5;
#ifdef USE_INSTANCING
    ih = fract(sin(dot(vec2(instanceMatrix[3][0], instanceMatrix[3][2]), vec2(12.9898, 78.233))) * 43758.5453);
#endif
    vColor = fPaint(vColor, aH, ih);
  }`,
      );
  };
  return mat;
}

/**
 * Ajoute à une forme `aH` (hauteur 0 au pied, 1 au sommet, pour le dégradé du feuillage) ;
 * si `soften`, adoucit ses normales : la normale de la facette est mélangée avec la direction
 * qui part du centre du feuillage, de plus en plus vers le haut (le tronc garde ses facettes).
 * Le nombre de triangles ne change pas.
 */
function shapeGeometry(geo: THREE.BufferGeometry, soften: boolean): void {
  const p = geo.getAttribute("position") as THREE.BufferAttribute, n = geo.getAttribute("normal") as THREE.BufferAttribute;
  let top = 0;
  for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  const cy = top * 0.55, aH = new Float32Array(p.count);
  const k0 = PALETTE.tree.soften;
  for (let i = 0; i < p.count; i++) {
    const h = top > 1e-9 ? Math.max(0, p.getY(i)) / top : 0;
    aH[i] = Math.min(1, h);
    if (!soften || k0 <= 0) continue;
    // 0 under a quarter of the height, 1 from a little over half
    const t = Math.min(1, Math.max(0, (h - 0.25) / 0.3)), k = k0 * t * t * (3 - 2 * t);
    if (k <= 0) continue;
    const dx = p.getX(i), dy = p.getY(i) - cy, dz = p.getZ(i), dl = Math.hypot(dx, dy, dz) || 1;
    const nx = n.getX(i) * (1 - k) + (dx / dl) * k, ny = n.getY(i) * (1 - k) + (dy / dl) * k, nz = n.getZ(i) * (1 - k) + (dz / dl) * k;
    const nl = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(i, nx / nl, ny / nl, nz / nl);
  }
  geo.setAttribute("aH", new THREE.BufferAttribute(aH, 1));
}

/** A cheap stand-in of a mesh: a diamond as wide and tall as it, trunk colour at the foot, crown colour above. */
function proxyOf(mesh: EnvMesh): FloraShape {
  const p = mesh.positions, col = mesh.colors;
  let top = 0, r = 0.05;
  for (let i = 0; i < p.length; i += 3) {
    top = Math.max(top, p[i + 2]);
    r = Math.max(r, Math.hypot(p[i], p[i + 1]));
  }
  // mean colour of the vertices under and over a third of the height
  const low = [0, 0, 0, 0], high = [0, 0, 0, 0];
  for (let i = 0; i < p.length / 3; i++) {
    const a = p[i * 3 + 2] < top / 3 ? low : high;
    for (let k = 0; k < 3; k++) a[k] += col[i * 3 + k];
    a[3]++;
  }
  const mean = (a: number[]) => [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
  const crown = high[3] ? mean(high) : mean(low), foot = low[3] ? mean(low) : crown;
  const mid = top * 0.55, w = r * 0.8;
  // y-up: foot at 0, a ring of 4 at mid, the tip at top; faces counter-clockwise seen from outside
  const ring = [[w, 0], [0, w], [-w, 0], [0, -w]];
  const pos: number[] = [], cols: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    pos.push(0, top, 0, b[0], mid, b[1], a[0], mid, a[1]);
    pos.push(0, 0, 0, a[0], mid, a[1], b[0], mid, b[1]);
    cols.push(...crown, ...crown, ...crown, ...foot, ...crown, ...crown);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  shapeGeometry(g, false);
  return { geo: g, tris: 8 };
}

/** The old cone, standing on its base, with its colour as vertex colour. */
function coneShape(): FloraShape {
  const g = new THREE.ConeGeometry(0.4, 1.4, 5).translate(0, 0.7, 0);
  const c = new THREE.Color(CONE_COLOR), n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  shapeGeometry(g, false);
  return { geo: g, tris: g.getIndex()!.count / 3 };
}

/** The models and sheets of the Voxel Environment, as their files' texts (GET /asset-voxel-env/api/state). */
export interface VoxelEnvFiles {
  models: Record<string, string>;
  sheets: Record<string, string>;
}

export class Flora {
  /** The wind: `uTime` set each frame (`tick`), `uWind` 0 = off. */
  readonly wind: WindUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
  readonly material = floraMaterial(this.wind);
  /** Label 0 is the cone (an item with no model). */
  readonly labels: FloraLabel[];
  /** Per item of the bound map config: its label, quarter turns, filter (H, S, C * 1000 + B). */
  itemLabel = new Int16Array(0);
  itemTurns = new Uint8Array(0);
  itemFilter = new Float32Array(0);
  /** Rows by label, models by name, labels made so far by name. */
  private rows = new Map<string, SheetRow & { sheet: string }>();
  private models = new Map<string, ModelConf>();
  private made = new Map<string, number>();
  /** Problems met (bad files, failed models), for the status line. */
  readonly problems: string[] = [];

  constructor(files: VoxelEnvFiles | null) {
    const cone = coneShape();
    this.labels = [{ name: "cone", shapes: [cone], proxy: cone, small: false, tree: true, scale: 1, tris: cone.tris }];
    if (!files) return;
    for (const [name, text] of Object.entries(files.models)) {
      try {
        const { conf, problems } = checkModel(JSON.parse(text));
        if (!problems.length) this.models.set(name, conf);
        else this.problems.push(`model ${name}: ${problems[0]}`);
      } catch (e) {
        this.problems.push(`model ${name}: ${(e as Error).message}`);
      }
    }
    for (const [name, text] of Object.entries(files.sheets)) {
      try {
        for (const row of checkSheet(JSON.parse(text)).conf.rows) this.rows.set(row.label, { ...row, sheet: name });
      } catch (e) {
        this.problems.push(`planche ${name} : ${(e as Error).message}`);
      }
    }
  }

  /** Each frame: the wind's clock. */
  tick(seconds: number): void {
    this.wind.uTime.value = seconds;
  }

  /** How many labels have a model. */
  get size(): number {
    return this.rows.size;
  }

  /** Reads the items of a map config: label, turns and colour filter of each (labels generated on first use). */
  bind(conf: MapConf): void {
    const items = conf.items.items, n = items.length;
    this.itemLabel = new Int16Array(n);
    this.itemTurns = new Uint8Array(n);
    this.itemFilter = new Float32Array(n * 3);
    items.forEach((it, i) => {
      this.itemLabel[i] = this.label(itemAsset(it.key));
      const dir = /_(NE|NW|SW|SE)(#|$)/.exec(it.key)?.[1];
      this.itemTurns[i] = dir ? TURNS[dir] : 0;
      const cut = it.key.indexOf("#");
      const filter = cut >= 0 ? it.key.slice(cut + 1) : "";
      if (filter) {
        const f = canvasFilterStrToValue(filter);
        this.itemFilter.set([f.hue, f.saturation, f.contrast * 1000 + f.brightness], i * 3);
      }
    });
  }

  /** Index of a label in `labels`, made now if needed; 0 (the cone) when it has no model. */
  private label(name: string): number {
    const known = this.made.get(name);
    if (known !== undefined) return known;
    let index = 0;
    const row = this.rows.get(name), model = row && this.models.get(row.model);
    if (row && model) {
      try {
        const meshes = Array.from({ length: SEEDS }, (_, s) => generateModel(model, row.seed + s, row.overrides));
        // crowns and bushes get softer normals; rocks and small plants keep their facets
        const soft = row.sheet === "VoxTree" || /bush/i.test(name);
        const shapes = meshes.map((m) => {
          const geo = envGeometry(m);
          shapeGeometry(geo, soft);
          geo.computeBoundingSphere();
          return { geo, tris: m.index.length / 3 };
        });
        let top = 0;
        for (let i = 2; i < meshes[0].positions.length; i += 3) top = Math.max(top, meshes[0].positions[i]);
        const scale = LABEL_SCALE[name] ?? SHEET_SCALE[row.sheet] ?? 1;
        const small = top * scale < SMALL;
        index = this.labels.length;
        this.labels.push({
          name,
          shapes,
          proxy: small ? null : proxyOf(meshes[0]),
          small,
          tree: row.sheet === "VoxTree",
          scale: row.sheet === "VoxTree" ? scale : scale * FLORA_SHRINK,
          tris: shapes.reduce((s, x) => s + x.tris, 0) / shapes.length,
        });
      } catch (e) {
        this.problems.push(`${name} : ${(e as Error).message}`);
      }
    }
    this.made.set(name, index);
    return index;
  }
}

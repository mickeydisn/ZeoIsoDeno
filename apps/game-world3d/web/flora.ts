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
 * Each model also has a proxy of 8 or 16 triangles (in its crown and trunk
 * colours) for the chunks farther away. Configs and lib are only read.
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
import { BUMP_GLSL } from "../../../libs/3d-web/look/light.ts";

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
const CONE_COLOR = 0x2f6b34;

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

const LEAF_VARYINGS = /* glsl */ `
varying float vCrown;
varying float vCrownUp;
varying float vLeafSeed;
varying vec3 vLeafPos;
`;

const LEAF_GLSL = /* glsl */ `
float lfHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float lfNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lfHash(i), lfHash(i + vec3(1, 0, 0)), f.x), mix(lfHash(i + vec3(0, 1, 0)), lfHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(lfHash(i + vec3(0, 0, 1)), lfHash(i + vec3(1, 0, 1)), f.x), mix(lfHash(i + vec3(0, 1, 1)), lfHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** Leaves: the nearest of random points, each one long and lying its own way (its distance, its own number). */
vec2 lfCells(vec3 p) {
  // the 8 cells round the point are enough (27 would cost three times more)
  vec3 i = floor(p - 0.5), f = p - i;
  float d = 9.0, id = 0.0;
  for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) for (int z = 0; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)), c = i + g;
    float h = lfHash(c);
    vec3 o = 0.2 + 0.6 * vec3(h, fract(h * 57.31), fract(h * 113.7));
    float id2 = fract(h * 29.17), a = id2 * 6.28;
    vec3 r = g + o - f;
    // a leaf: narrow across, long along its own direction
    vec3 dir = normalize(vec3(cos(a), 0.7 * sin(a * 3.0) - 0.35, sin(a)));
    float al = dot(r, dir), e = length(vec2(al * 0.62, length(r - al * dir) * 1.45));
    if (e < d) { d = e; id = id2; }
  }
  return vec2(d, id);
}
`;

/**
 * Trees from near: the crown is a mass of leaves (each its own green, dark
 * hollows between the clumps, a ragged outline where leaves are cut out), the
 * trunk has furrowed bark. `vCrown`: 1 leaves, 0.5 bark, 0 anything else.
 */
const LEAF_FRAGMENT = /* glsl */ `
  float leafH = 0.0;
  if (vCrown > 0.75) {
    float px = length(fwidth(vLeafPos));
    float fine = 1.0 - smoothstep(0.02, 0.07, px);
    vec3 q = vLeafPos + vLeafSeed * 17.0;
    float clump = lfNoise(q * 5.5) * 0.65 + lfNoise(q * 12.0) * 0.35;
    // from far the clumps are smaller than a pixel: their mean
    clump = mix(clump, 0.5, smoothstep(0.08, 0.3, px));
    diffuseColor.rgb *= 0.45 + 1.05 * clump;
    // darker inside and below, where the light does not reach
    diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(-0.6, 0.7, vCrownUp);
    diffuseColor.rgb *= 0.88 + 0.24 * vLeafSeed;
    leafH = clump * 0.16 * (1.0 - smoothstep(0.05, 0.2, px));
    if (fine > 0.0) {
      vec2 leaf = lfCells(q * 19.0);
      float body = 1.0 - smoothstep(0.12, 0.62, leaf.x);
      diffuseColor.rgb *= mix(1.0, (0.42 + 0.8 * body) * (0.62 + 0.76 * leaf.y), fine);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.2, 0.7), step(0.8, leaf.y) * 0.5 * fine);
      leafH += (body * 0.022 + leaf.y * 0.012) * fine;
      // the outline: seen from the side, only the leaves stay
      float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
      if (leaf.x > mix(9.0, 0.34, smoothstep(0.42, 0.8, rim) * fine)) discard;
    }
  } else if (vCrown > 0.25) {
    float px = length(fwidth(vLeafPos));
    float fine = 1.0 - smoothstep(0.012, 0.045, px);
    float a = atan(vLeafPos.z, vLeafPos.x);
    float furrow = lfNoise(vec3(a * 6.0 + lfNoise(vLeafPos * 9.0) * 1.6, vLeafPos.y * 5.0, vLeafSeed * 9.0));
    float grain = lfNoise(vec3(a * 19.0, vLeafPos.y * 22.0, 3.0));
    diffuseColor.rgb *= mix(1.0, 0.5 + 0.75 * furrow + 0.25 * grain, fine);
    // moss at the foot
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.32, 0.14), (1.0 - smoothstep(0.0, 0.4, vLeafPos.y)) * smoothstep(0.45, 0.7, lfNoise(vLeafPos * 8.0)) * 0.55);
    leafH = (furrow * 0.03 + grain * 0.006) * fine;
  }
`;

/**
 * Marks the vertices of a tree (`aCrown`: 1 leaves, 0.5 bark) and rounds the
 * light on its crown: a corner shared by several leaf faces takes their mean normal.
 */
function markTree(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute("position"), col = g.getAttribute("color"), nor = g.getAttribute("normal"), n = pos.count;
  const crown = new Float32Array(n), sums = new Map<string, [number, number, number]>();
  const key = (i: number) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
  for (let i = 0; i < n; i++) {
    // the models' leaves are turquoise or green (recoloured later), their bark is red-brown or pale
    const leaf = col.getY(i) > col.getX(i) * 1.12;
    crown[i] = leaf ? 1 : 0.5;
    if (!leaf) continue;
    const s = sums.get(key(i)) ?? [0, 0, 0];
    s[0] += nor.getX(i), s[1] += nor.getY(i), s[2] += nor.getZ(i);
    sums.set(key(i), s);
  }
  for (let i = 0; i < n; i++) {
    const s = crown[i] === 1 ? sums.get(key(i)) : undefined;
    const l = s ? Math.hypot(...s) : 0;
    if (s && l > 1e-6) nor.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  }
  g.setAttribute("aCrown", new THREE.BufferAttribute(crown, 1));
}

/** The models that are trees (a trunk and a crown), not tufts nor cacti. */
const TREE_KINDS = new Set(["broadleaf", "pine", "cone"]);

/** The material of every item: vertex colours, the instance colour as the colour filter, the wind. */
export function floraMaterial(wind: WindUniforms): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: 0x050505 });
  // a shape with no `aCrown` (grass, flowers, stones) reads 0
  (mat as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues = { aCrown: [0] };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uWind;\nattribute float aCrown;\n${LEAF_VARYINGS}\n${FILTER_GLSL}`)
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
  vCrown = aCrown;
  vCrownUp = normal.y;
  vLeafPos = position;
#ifdef USE_INSTANCING
  vLeafPos *= length(instanceMatrix[1].xyz);
  vLeafSeed = fract(instanceMatrix[3][0] * 0.137 + instanceMatrix[3][2] * 0.219);
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${LEAF_VARYINGS}\n${BUMP_GLSL}\n${LEAF_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${LEAF_FRAGMENT}`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = bumpNormal(-vViewPosition, normal, leafH);");
  };
  return mat;
}

/** A cheap stand-in of a mesh, as wide and tall as it, trunk colour at the foot, crown colour above. */
function proxyOf(mesh: EnvMesh, tree: boolean): FloraShape {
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
  // y-up: an egg of 16 triangles for a tree (its light rounded, so it reads as a crown and not as a crystal),
  // a diamond of 8 for the rest
  const pos: number[] = [], cols: number[] = [], nor: number[] = [], marks: number[] = [];
  const levels = tree ? [[0, 0.12], [0.62, 0.42], [0.85, 0.72], [0, 1]] : [[0, 0], [0.8, 0.55], [0, 1]];
  const at = (k: number, i: number): number[] => {
    const a = ((i % 4) + (k % 2) * 0.5) * (Math.PI / 2), w = levels[k][0] * r;
    return [w * Math.cos(a), levels[k][1] * top, -w * Math.sin(a)];
  };
  const put = (k: number, i: number) => {
    const p = at(k, i), y = (levels[k][1] - 0.55) / 0.45, c = levels[k][1] < 0.2 ? foot : crown;
    const n = [p[0] / r, y * 0.8, p[2] / r], l = Math.hypot(...n) || 1;
    pos.push(...p), cols.push(...c), nor.push(n[0] / l, n[1] / l, n[2] / l), marks.push(1);
  };
  const last = levels.length - 1;
  for (let i = 0; i < 4; i++) {
    put(1, i), put(0, i), put(1, i + 1);
    put(last - 1, i), put(last - 1, i + 1), put(last, i);
    for (let k = 1; k < last - 1; k++) {
      put(k, i), put(k, i + 1), put(k + 1, i);
      put(k, i + 1), put(k + 1, i + 1), put(k + 1, i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  if (tree) {
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aCrown", new THREE.Float32BufferAttribute(marks, 1));
  } else g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geo: g, tris: pos.length / 9 };
}

/** The old cone, standing on its base, with its colour as vertex colour. */
function coneShape(): FloraShape {
  const g = new THREE.ConeGeometry(0.4, 1.4, 5).translate(0, 0.7, 0);
  const c = new THREE.Color(CONE_COLOR), n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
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
        const shapes = meshes.map((m) => {
          const geo = envGeometry(m);
          if (TREE_KINDS.has(model.archetype)) markTree(geo);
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
          proxy: small ? null : proxyOf(meshes[0], TREE_KINDS.has(model.archetype)),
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

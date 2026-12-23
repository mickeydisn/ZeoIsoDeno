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
 * Each model also has a proxy for the chunks farther away: an egg or a diamond of 8 or 22 triangles (in
 * its crown and trunk colours), a spiky plant as its own triangles thinned. Configs and lib are only read.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { SEASON } from "../../libs/3d/look/season.ts";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import type { EnvMesh, ModelConf, SheetRow } from "@iso-engine/asset/voxelEnv/types.ts";
import { itemAsset } from "@iso-engine/asset/assetLabel.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { canvasFilterStrToValue } from "@iso-engine/asset/assetFilter.ts";
import { oreMaterial } from "./oreFx.ts";
import { envGeometry } from "../../libs/3d/voxelEnvThree.ts";
import { LEAF_DEFAULTS, LEAF_UV, leafyTree, PLAIN_UV, sprigDepth, sprigSheet } from "../../libs/3d/look/leaves.ts";
import { thinned } from "../../libs/3d/look/thinned.ts";
import { BUMP_GLSL } from "../../libs/3d/look/light.ts";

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
/** The earth under an ore field, by ore (0 to 1). */
export const oreGround = (label: string): [number, number, number] =>
  label.includes("clay") ? [0.45, 0.3, 0.2] : label.includes("stone") ? [0.39, 0.35, 0.29] : label.includes("coal") ? [0.29, 0.235, 0.185] : label.includes("copper") ? [0.38, 0.29, 0.21] : [0.37, 0.325, 0.28];
/** Labels that cover their whole tile, lying on the slope: the ores (sheet VoxRock). */
export const isOre = (label: string): boolean => label.startsWith("vox_ore_");
/** Every item but the trees is drawn this much smaller (several of them share a tile: see `COPIES_MIN` of chunks.ts). */
export const FLORA_SHRINK = 1 / 6;
/** Under this height in the world (before `FLORA_SHRINK`) an item is small (pebbles): no proxy, drawn only near. */
const SMALL = 0.3;
/** The far trees' crowns are this much lighter: they have no sprigs to catch the sun. */
const FAR_LIGHT = 1.5;
/** Lighter than this (triangles), a plant keeps its own shape at a middling distance. */
const MID_TRIS = 120;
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
  /** The Voxel Environment sheet of the label ("" for the cone). */
  sheet: string;
  shapes: FloraShape[];
  proxy: FloraShape | null;
  /** Seen from a middling distance: a tree with fewer and bigger sprigs, else its first shape when it is light. */
  mid: FloraShape | null;
  small: boolean;
  /** A tree (sheet VoxTree): its own size, one per tile, in the middle of it. */
  tree: boolean;
  /** A layer on the ground that covers its tile (an ore): one per tile, laid on the slope. */
  flat: boolean;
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
// The forest's own tones: leaves dull and dark, towards olive, bark brown: what is built must stand out
vec3 cfForest(vec3 c, float bark) {
  vec3 h = cfToHsl(c);
  if (bark > 0.0) return vec3(0.40, 0.31, 0.22) * (0.45 + 1.1 * h.z);
  // pale stones: weathered, not chalk
  if (h.y < 0.25 && h.z > 0.45) return c * vec3(0.62, 0.585, 0.52);
  if (h.x < 0.16 || h.x > 0.5) return c;
  return cfToRgb(vec3(mix(h.x, 0.235, 0.5), h.y * 0.58, h.z * 0.74));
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
 * The points that the leaves must not hide (the player, the building in hand): place, and radius
 * of the opening in tiles (0 = none).
 */
export const SEE_POINTS = 2;

/** The wind: time (s) and strength (0 = still), shared by the items' material. */
export interface WindUniforms {
  uTime: { value: number };
  uWind: { value: number };
  uSee: { value: THREE.Vector4[] };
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
    // each sprig flutters on its own, more in the gusts
    float fl = uTime * 3.4 + aLeaf.x;
    transformed += vec3(sin(fl), 0.7 * sin(fl * 1.31 + 1.0), cos(fl * 0.87)) * aLeaf.y * uWind * (0.006 + 0.016 * gust * gust);
  }
#endif
`;

const LEAF_VARYINGS = /* glsl */ `
varying float vCrown;
varying vec2 vLeafUv;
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
`;

/**
 * Trees: the sprigs are cut out by their sheet (`libs/3d/look/leaves.ts`),
 * light shines through them; the trunk has furrowed bark. `vCrown`: 1 leaves,
 * 0.5 bark, 0 anything else.
 */
const LEAF_FRAGMENT = /* glsl */ `
  float leafH = 0.0;
  if (vCrown > 0.75) {
    // the leaves between the camera and a point to see open, with a soft edge; the tree stands
    vec3 at = -vViewPosition;
    for (int i = 0; i < SEE_POINTS; i++) {
      if (uSee[i].w <= 0.0) continue;
      vec3 see = (viewMatrix * vec4(uSee[i].xyz, 1.0)).xyz;
      if (at.z < see.z + 0.5) continue; // behind it, or beside it
      float open = 1.0 - smoothstep(uSee[i].w * 0.45, uSee[i].w, length(at.xy * (see.z / at.z) - see.xy));
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (grain < open * 0.88) discard;
    }
    vec4 sprig = texture2D(uSprigs, vLeafUv);
    // from far the small holes close: the crown keeps its mass
    vec2 texel = fwidth(vLeafUv) * vec2(1024.0, 256.0);
    float far = max(texel.x, texel.y);
    if (sprig.a * (1.0 + 0.22 * max(0.0, far - 1.0)) < 0.45) discard;
    diffuseColor.rgb *= sprig.rgb * (0.85 + 0.3 * vLeafSeed) * uSeasonLeaf;
  } else if (vCrown > 0.25) {
    float px = length(fwidth(vLeafPos));
    float fine = 1.0 - smoothstep(0.012, 0.045, px);
    if (fine > 0.0) {
      float a = atan(vLeafPos.z, vLeafPos.x);
      float furrow = lfNoise(vec3(a * 6.0 + lfNoise(vLeafPos * 9.0) * 1.6, vLeafPos.y * 5.0, vLeafSeed * 9.0));
      float grain = lfNoise(vec3(a * 19.0, vLeafPos.y * 22.0, 3.0));
      diffuseColor.rgb *= mix(1.0, 0.5 + 0.75 * furrow + 0.25 * grain, fine);
      // moss at the foot
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.32, 0.14), (1.0 - smoothstep(0.0, 0.4, vLeafPos.y)) * smoothstep(0.45, 0.7, lfNoise(vLeafPos * 8.0)) * 0.55);
      leafH = (furrow * 0.03 + grain * 0.006) * fine;
    }
  }
`;

/** The models that are trees (a trunk and a crown), not tufts nor cacti. */
const TREE_KINDS = new Set(["broadleaf", "pine", "cone"]);
/** The kinds whose far shape is their own triangles, thinned (spiky.ts). */
const SPIKY_KINDS = new Set(["tuft", "palm"]);

/** The material of every item: vertex colours, the instance colour as the colour filter, the wind. */
export function floraMaterial(wind: WindUniforms): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 8, specular: 0x050505, side: THREE.DoubleSide });
  // grass, flowers and stones have no sprigs
  (mat as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues = LEAF_DEFAULTS;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.uniforms.uSee = wind.uSee;
    shader.uniforms.uSprigs = { value: sprigSheet() };
    shader.uniforms.uSeasonLeaf = SEASON.leaf;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uWind;\nattribute float aCrown;\nattribute vec2 aLeaf;\n${LEAF_VARYINGS}\n${FILTER_GLSL}`)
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
  vColor = cfForest(vColor, step(0.25, aCrown) * (1.0 - step(0.75, aCrown)));
  vCrown = aCrown;
  vLeafUv = uv;
  vLeafPos = position;
#ifdef USE_INSTANCING
  vLeafPos *= length(instanceMatrix[1].xyz);
  vLeafSeed = fract(instanceMatrix[3][0] * 0.137 + instanceMatrix[3][2] * 0.219);
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n#define SEE_POINTS ${SEE_POINTS}\nuniform vec4 uSee[SEE_POINTS];\nuniform sampler2D uSprigs;\nuniform vec3 uSeasonLeaf;\n${LEAF_VARYINGS}\n${BUMP_GLSL}\n${LEAF_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${LEAF_FRAGMENT}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  // a sprig is lit as the crown it sits on, whichever side is seen
  if (vCrown > 0.75) normal = normalize(vNormal);
  else normal = bumpNormal(-vViewPosition, normal, leafH);`);
  };
  return mat;
}

/** A cheap stand-in of a mesh, as wide and tall as it, trunk colour at the foot, crown colour above. */
function proxyOf(mesh: EnvMesh, kind: string, big: boolean): FloraShape {
  // a spiky plant keeps its own triangles, fewer: an egg or a diamond (a green pyramid) would not look like it
  if (SPIKY_KINDS.has(kind)) {
    const geo = thinned(envGeometry(mesh), big ? 70 : 24);
    return { geo, tris: geo.getAttribute("position").count / 3 };
  }
  const tree = TREE_KINDS.has(kind), pine = kind === "pine";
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
  const crown = (high[3] ? mean(high) : mean(low)).map((x) => Math.min(1, x * (tree ? FAR_LIGHT : 1))), foot = low[3] ? mean(low) : crown;
  // y-up: an egg of 16 triangles on a trunk of 6 for a tree (its light rounded: a crown, not a crystal),
  // a diamond of 8 for the rest
  const pos: number[] = [], cols: number[] = [], nor: number[] = [], marks: number[] = [], uvs: number[] = [];
  const low3 = pine ? 0.14 : 0.3;
  const levels = tree ? (pine ? [[0, 0.1], [0.95, 0.2], [0.55, 0.55], [0, 1]] : [[0, 0.26], [0.86, 0.46], [0.8, 0.8], [0, 1]]) : [[0, 0], [0.8, 0.55], [0, 1]];
  const at = (k: number, i: number): number[] => {
    const a = ((i % 4) + (k % 2) * 0.5) * (Math.PI / 2), w = levels[k][0] * r;
    return [w * Math.cos(a), levels[k][1] * top, -w * Math.sin(a)];
  };
  const put = (k: number, i: number) => {
    const p = at(k, i), y = (levels[k][1] - 0.55) / 0.45, c = levels[k][1] < 0.2 ? foot : crown;
    const n = [p[0] / r, y * 0.8, p[2] / r], l = Math.hypot(...n) || 1;
    pos.push(...p), cols.push(...(tree ? crown : c)), nor.push(n[0] / l, n[1] / l, n[2] / l), marks.push(1);
    // the sprig sheet wrapped round the egg: a leafy skin, holes along its edge
    const turn = (uvs.length / 2 % 3) * (Math.PI * 2 / 3) + Math.floor(uvs.length / 6);
    uvs.push(LEAF_UV.u + LEAF_UV.du * 0.93 * Math.cos(turn), LEAF_UV.v + LEAF_UV.dv * 0.93 * Math.sin(turn));
  };
  // a trunk of three sides
  if (tree) {
    for (let i = 0; i < 3; i++) {
      const q = (j: number, y: number) => {
        const a = (j % 3) * (Math.PI * 2 / 3), w = r * 0.13;
        pos.push(w * Math.cos(a), y * top, -w * Math.sin(a)), cols.push(...foot), nor.push(Math.cos(a), 0, -Math.sin(a)), marks.push(0.5), uvs.push(...PLAIN_UV);
      };
      q(i, 0), q(i + 1, 0), q(i, low3 + 0.12), q(i + 1, 0), q(i + 1, low3 + 0.12), q(i, low3 + 0.12);
    }
  }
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
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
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
  readonly wind: WindUniforms = { uTime: { value: 0 }, uWind: { value: 1 }, uSee: { value: Array.from({ length: SEE_POINTS }, () => new THREE.Vector4()) } };
  readonly material = floraMaterial(this.wind);
  /** The ores' own look: grain, cracks and flecks that shine. */
  readonly oreMaterial = oreMaterial();
  /** The shadows of the trees, cut out like their leaves. */
  readonly depth = sprigDepth();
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
    this.labels = [{ name: "cone", sheet: "", shapes: [cone], proxy: cone, mid: null, small: false, tree: true, flat: false, scale: 1, tris: cone.tris }];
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

  /** The shape of a tree of the forest and its size in the world, for a street; null when it has no model. */
  treeOf(name: string, seed: number): { geo: THREE.BufferGeometry; scale: number } | null {
    const label = this.labels[this.label(name)];
    return label?.tree && label.sheet ? { geo: label.shapes[seed % label.shapes.length].geo, scale: label.scale } : null;
  }

  /** Index of a label in `labels`, made now if needed; 0 (the cone) when it has no model, -1 (nothing drawn) when it is switched off. */
  private label(name: string): number {
    const known = this.made.get(name);
    if (known !== undefined) return known;
    let index = 0;
    if (this.rows.get(name)?.off) index = -1;
    const row = index < 0 ? undefined : this.rows.get(name), model = row && this.models.get(row.model);
    if (row && model) {
      try {
        const meshes = Array.from({ length: SEEDS }, (_, s) => generateModel(model, row.seed + s, row.overrides));
        const pine = model.archetype === "pine", leafy = TREE_KINDS.has(model.archetype);
        const sprigs = pine ? { needles: true, size: 0.26, area: 0.021 } : { needles: false, size: 0.2, area: 0.0135 };
        const dress = (geo: THREE.BufferGeometry, bigger = 1): FloraShape => {
          const o = { ...sprigs, size: sprigs.size * bigger, area: sprigs.area * bigger * bigger * 1.15 ** (bigger - 1) };
          const g = leafyTree(geo, row.seed + geo.getAttribute("position").count, o);
          return { geo: g, tris: g.getAttribute("position").count / 3 };
        };
        const shapes = meshes.map((m) => {
          const geo = envGeometry(m);
          return leafy ? dress(geo) : { geo, tris: m.index.length / 3 };
        });
        let top = 0;
        for (let i = 2; i < meshes[0].positions.length; i += 3) top = Math.max(top, meshes[0].positions[i]);
        const scale = LABEL_SCALE[name] ?? SHEET_SCALE[row.sheet] ?? 1;
        const small = !isOre(name) && top * scale < SMALL;
        // from afar, a few bigger lumps
        const rough = isOre(name) ? envGeometry(generateModel(model, row.seed, { count: 7, size: [0.15, 0.22], flat: 0.4, sink: 0.6 })) : null;
        const roughShape = rough && { geo: rough, tris: (rough.index?.count ?? rough.getAttribute("position").count) / 3 };
        index = this.labels.length;
        this.labels.push({
          name,
          sheet: row.sheet,
          shapes,
          proxy: roughShape ?? (small ? null : proxyOf(meshes[0], model.archetype, row.sheet === "VoxTree")),
          mid: roughShape ? shapes[0] : leafy ? dress(envGeometry(meshes[0]), 1.9) : shapes[0].tris < MID_TRIS ? shapes[0] : null,
          small,
          tree: row.sheet === "VoxTree",
          flat: isOre(name),
          scale: isOre(name) ? 1 : row.sheet === "VoxTree" ? scale : scale * FLORA_SHRINK,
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

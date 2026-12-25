/**
 * Checks and writes the files of the building layers: graphs, 2D kits and buildings (types.ts).
 * `check*`: any JSON -> the config and its problems (none: valid). `format*`: the stable text. Pure.
 */
import { checkLook } from "../../voxelBuilding/conf.ts";
import { compactJson } from "../../../core/compactJson.ts";
import { isObject } from "../../../core/json.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../voxelBuilding/conf.ts";
import type { BuildingConfig, Phase, TileAsset, TileVariant } from "../types.ts";
import { pieceInfo, PIECES } from "./pieces.ts";
import {
  ASSEMBLE_VERSION,
  type BuildingGraph,
  type BuildingGrowth,
  type BuildingKit,
  type BuildingLayer,
  type BuildingRecipe,
  type BuildingTile,
  type GraphTile,
  KIT_ROLES,
  type KitPiece,
  type KitRole,
} from "./types.ts";

type Obj = Record<string, unknown>;
export interface Checked<T> {
  conf: T;
  problems: string[];
}

const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
const TINT_RE = /^#[A-Za-z0-9_.-]{1,64}$/;

/** Reads fields one by one, and notes what is wrong. */
class Reader {
  problems: string[] = [];
  obj(v: unknown, p: string): Obj {
    if (isObject(v)) return v;
    if (v !== undefined) this.problems.push(`${p}: must be an object`);
    return {};
  }
  text(v: unknown, p: string): string {
    if (v === undefined || typeof v === "string") return v ?? "";
    this.problems.push(`${p}: must be text`);
    return "";
  }
  name(v: unknown, p: string): string {
    if (typeof v === "string" && NAME_RE.test(v)) return v;
    this.problems.push(`${p}: a name (letters, digits, _ and -)`);
    return "";
  }
  num(v: unknown, p: string, min = 0, fallback = 0): number {
    if (typeof v === "number" && Number.isFinite(v) && v >= min) return v;
    this.problems.push(`${p}: a number, ${min} or more`);
    return fallback;
  }
  version(v: unknown): void {
    if (v !== ASSEMBLE_VERSION) this.problems.push(`version: expected ${ASSEMBLE_VERSION}`);
  }
  rgb(v: unknown, p: string): [number, number, number] | undefined {
    if (v === undefined) return undefined;
    if (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number")) return [v[0], v[1], v[2]];
    this.problems.push(`${p}: three numbers`);
    return undefined;
  }
}

// ---------- graphs ----------

const TILE_KEYS = ["name", "layer", "face", "weight", "allowMove", "isFrise", "empty", "functions"] as const;

/** The graph part of a building config: what the graph editor saves. */
export function graphOf(cfg: BuildingConfig): BuildingGraph {
  const tile = (t: BuildingConfig["listFaceKey"][number]) =>
    Object.fromEntries(TILE_KEYS.filter((k) => t[k] !== undefined).map((k) => [k, t[k]])) as unknown as GraphTile;
  const g: BuildingGraph = {
    version: ASSEMBLE_VERSION,
    name: cfg.name ?? "",
    description: cfg.description ?? "",
    layerColor: cfg.layerColor,
    edgeColor: cfg.edgeColor,
    edgeFactor: cfg.edgeFactor,
    phases: cfg.phases,
    startTileOptions: cfg.startTileOptions.map(tile),
    listFaceKey: cfg.listFaceKey.map(tile),
    faceLinks: cfg.faceLinks,
  };
  if (cfg.disabledFaceLinks?.length) g.disabledFaceLinks = cfg.disabledFaceLinks;
  if (cfg.retryUnresolved !== undefined) g.retryUnresolved = cfg.retryUnresolved;
  if (cfg.blockUnits !== undefined) g.blockUnits = cfg.blockUnits;
  if (cfg.blockGap !== undefined) g.blockGap = cfg.blockGap;
  if (cfg.yardStart) g.yardStart = true;
  return structuredClone(g);
}

function checkPhases(r: Reader, v: unknown, p: string): Phase[] {
  if (!Array.isArray(v) || !v.every((x) => isObject(x) && (x.kind === "grow" || x.kind === "close"))) {
    r.problems.push(`${p}: a list of grow and close phases`);
    return [];
  }
  return v as Phase[];
}

export function checkGraph(raw: unknown): Checked<BuildingGraph> {
  const r = new Reader(), src = r.obj(raw ?? null, "graph");
  r.version(src.version);
  const names = new Set<string>();
  const tiles = (key: "startTileOptions" | "listFaceKey"): GraphTile[] => {
    const list = src[key];
    if (!Array.isArray(list)) return r.problems.push(`${key}: must be a list`), [];
    return list.map((t, i) => {
      const o = r.obj(t, `${key}[${i}]`), name = r.text(o.name, `${key}[${i}].name`);
      if (!Array.isArray(o.face) || o.face.length !== 4) r.problems.push(`${key}[${i}].face: 4 edges`);
      if (name && names.has(name)) r.problems.push(`${key}[${i}]: name "${name}" used twice`);
      names.add(name);
      return Object.fromEntries(TILE_KEYS.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])) as unknown as GraphTile;
    });
  };
  const links = (v: unknown, p: string): [string, string][] => {
    if (Array.isArray(v) && v.every((l) => Array.isArray(l) && l.length === 2)) return v as [string, string][];
    r.problems.push(`${p}: a list of pairs`);
    return [];
  };
  const conf: BuildingGraph = {
    version: ASSEMBLE_VERSION,
    name: r.text(src.name, "name"),
    description: r.text(src.description, "description"),
    layerColor: r.obj(src.layerColor, "layerColor") as Record<string, string>,
    edgeColor: r.obj(src.edgeColor, "edgeColor") as Record<string, string>,
    edgeFactor: r.obj(src.edgeFactor, "edgeFactor") as Record<string, number>,
    phases: checkPhases(r, src.phases, "phases"),
    startTileOptions: tiles("startTileOptions"),
    listFaceKey: tiles("listFaceKey"),
    faceLinks: links(src.faceLinks, "faceLinks"),
  };
  if (src.disabledFaceLinks !== undefined) conf.disabledFaceLinks = links(src.disabledFaceLinks, "disabledFaceLinks");
  if (src.retryUnresolved !== undefined) conf.retryUnresolved = r.num(src.retryUnresolved, "retryUnresolved");
  if (src.blockUnits !== undefined) conf.blockUnits = r.num(src.blockUnits, "blockUnits", 1);
  if (src.blockGap !== undefined) conf.blockGap = r.num(src.blockGap, "blockGap", 2);
  if (src.yardStart === true) conf.yardStart = true;
  return { conf, problems: r.problems };
}

export const formatGraph = (g: BuildingGraph): string => compactJson(g);

// ---------- 2D kits ----------

function checkPiece(r: Reader, raw: unknown, p: string): KitPiece {
  const src = r.obj(raw, p), out: KitPiece = { variants: [] };
  if (src.pick === "building") out.pick = "building";
  else if (src.pick !== undefined && src.pick !== "cell") r.problems.push(`${p}.pick: "cell" or "building"`);
  if (!Array.isArray(src.variants)) r.problems.push(`${p}.variants: must be a list`);
  out.variants = (Array.isArray(src.variants) ? src.variants : []).map((v, i): TileVariant => {
    const o = r.obj(v, `${p}.variants[${i}]`);
    const variant: TileVariant = { weight: r.num(o.weight, `${p}.variants[${i}].weight`, 0, 1), assets: [] };
    if (o.name) variant.name = r.text(o.name, `${p}.variants[${i}].name`);
    if (!Array.isArray(o.assets)) r.problems.push(`${p}.variants[${i}].assets: must be a list`);
    variant.assets = (Array.isArray(o.assets) ? o.assets : []).map((a, j): TileAsset => {
      const q = `${p}.variants[${i}].assets[${j}]`, x = r.obj(a, q);
      const key = r.text(x.key, `${q}.key`);
      if (!key) r.problems.push(`${q}.key: an asset label`);
      const asset: TileAsset = { key, keyR: x.keyR === undefined ? 0 : r.num(x.keyR, `${q}.keyR`) % 4, h: x.h === undefined ? 0 : r.num(x.h, `${q}.h`, -8) };
      if (x.sufix) asset.sufix = r.text(x.sufix, `${q}.sufix`);
      if (x.off !== undefined) {
        const off = r.obj(x.off, `${q}.off`);
        asset.off = { x: r.num(off.x, `${q}.off.x`, -4), y: r.num(off.y, `${q}.off.y`, -4) };
      }
      return asset;
    });
    return variant;
  });
  const rgb = r.rgb(src.rgb, `${p}.rgb`), rgbT = r.rgb(src.rgbT, `${p}.rgbT`);
  if (rgb) out.rgb = rgb;
  if (rgbT) out.rgbT = rgbT;
  return out;
}

export const defaultKit2d = (role: KitRole = "house"): BuildingKit => ({ version: ASSEMBLE_VERSION, role, description: "", pieces: {} });

export function checkKit2d(raw: unknown): Checked<BuildingKit> {
  const r = new Reader(), src = r.obj(raw ?? null, "kit");
  r.version(src.version);
  if (!KIT_ROLES.includes(src.role as KitRole)) r.problems.push(`role: one of ${KIT_ROLES.join(", ")}`);
  const conf: BuildingKit = { version: ASSEMBLE_VERSION, role: src.role as KitRole, description: r.text(src.description, "description"), pieces: {} };
  if (src.from !== undefined) {
    const f = r.obj(src.from, "from");
    conf.from = { kit: r.name(f.kit, "from.kit") };
    if (f.colors !== undefined) conf.from.colors = r.name(f.colors, "from.colors");
  }
  if (src.levels === 2) conf.levels = 2;
  else if (src.levels !== undefined) r.problems.push("levels: 2, or nothing");
  const pieces = r.obj(src.pieces, "pieces");
  for (const id of Object.keys(pieces)) if (!pieceInfo(id)) r.problems.push(`pieces: no piece "${id}"`);
  for (const { id } of PIECES) if (pieces[id] !== undefined) conf.pieces[id] = checkPiece(r, pieces[id], `pieces.${id}`);
  return { conf, problems: r.problems };
}

export const formatKit2d = (k: BuildingKit): string => compactJson(k);

// ---------- buildings ----------

export const defaultBuilding = (graph: string, phases: Phase[] = []): BuildingRecipe => ({
  version: ASSEMBLE_VERSION, name: "", description: "", graph, growth: { phases: structuredClone(phases) }, layers: {},
});

export function checkBuilding(raw: unknown): Checked<BuildingRecipe> {
  const r = new Reader(), src = r.obj(raw ?? null, "building");
  r.version(src.version);
  const g = r.obj(src.growth, "growth");
  const growth: BuildingGrowth = { phases: checkPhases(r, g.phases, "growth.phases") };
  if (g.sizes !== undefined) {
    if (!Array.isArray(g.sizes)) r.problems.push("growth.sizes: must be a list");
    else growth.sizes = g.sizes.map((s, i) => ({ name: r.text(r.obj(s, `growth.sizes[${i}]`).name, `growth.sizes[${i}].name`), grow: r.num(r.obj(s, "").grow, `growth.sizes[${i}].grow`) }));
  }
  if (g.weights !== undefined) growth.weights = Object.fromEntries(Object.entries(r.obj(g.weights, "growth.weights")).map(([k, v]) => [k, r.num(v, `growth.weights.${k}`)]));
  const conf: BuildingRecipe = { version: ASSEMBLE_VERSION, name: r.text(src.name, "name"), description: r.text(src.description, "description"), graph: r.name(src.graph, "graph"), growth, layers: {} };
  if (src.game === true) conf.game = true;
  if (src.variantOf !== undefined) conf.variantOf = r.name(src.variantOf, "variantOf");
  if (src.seed3d !== undefined) conf.seed3d = r.num(src.seed3d, "seed3d", -Infinity, 1);

  // the 3D side has the fields of a look: the same check reads it
  const layers = r.obj(src.layers, "layers"), tiles = r.obj(src.tiles, "tiles");
  const looks: Obj = {}, tileLooks: Obj = {};
  for (const [k, l] of Object.entries(layers)) if (isObject(l) && l.kit3d !== undefined) looks[k] = l.kit3d;
  for (const [k, t] of Object.entries(tiles)) if (isObject(t) && t.look3d !== undefined) tileLooks[k] = t.look3d;
  const look = checkLook({ version: VOXEL_BUILDING_CONF_VERSION, building: "x", layers: looks, tiles: tileLooks });
  r.problems.push(...look.problems.map((p) => `3D ${p}`));

  for (const [k, l] of Object.entries(layers)) {
    const o = r.obj(l, `layers.${k}`), out: BuildingLayer = {};
    if (o.kit !== undefined) out.kit = r.name(o.kit, `layers.${k}.kit`);
    if (o.tint !== undefined) {
      if (typeof o.tint === "string" && TINT_RE.test(o.tint)) out.tint = o.tint;
      else r.problems.push(`layers.${k}.tint: a colour change, like #H20_S10_C0_B0`);
    }
    if (look.conf.layers[k]) {
      const { kit, storeys } = look.conf.layers[k], k3 = o.kit3d as Obj;
      out.kit3d = { kit, ...(k3.colors === undefined ? {} : { colors: r.name(k3.colors, `layers.${k}.kit3d.colors`) }), ...(typeof storeys === "number" ? { storeys } : {}) };
      for (const f of Object.keys(k3)) if (!["kit", "colors", "storeys"].includes(f) || k3[f] === "auto") r.problems.push(`layers.${k}.kit3d.${f}: belongs to the 3D kit`);
      if (out.kit || out.tint) r.problems.push(`layers.${k}: a 3D kit brings its own pictures: no "kit", no "tint"`);
      delete out.kit, delete out.tint;
    }
    if (o.ground !== undefined) {
      const g = r.obj(o.ground, `layers.${k}.ground`), rgb = r.rgb(g.rgb, `layers.${k}.ground.rgb`), rgbT = r.rgb(g.rgbT, `layers.${k}.ground.rgbT`);
      out.ground = { ...(rgb ? { rgb } : {}), ...(rgbT ? { rgbT } : {}) };
    }
    conf.layers[k] = out;
  }
  const own: Record<string, BuildingTile> = {};
  for (const [k, t] of Object.entries(tiles)) {
    const o = r.obj(t, `tiles.${k}`), out: BuildingTile = {};
    if (o.draw !== undefined) out.draw = checkPiece(r, o.draw, `tiles.${k}.draw`);
    if (look.conf.tiles[k]) out.look3d = look.conf.tiles[k];
    if (Object.keys(out).length) own[k] = out;
  }
  if (Object.keys(own).length) conf.tiles = own;
  return { conf, problems: r.problems };
}

export const formatBuilding = (b: BuildingRecipe): string => {
  const { version, name, description, game, variantOf, graph, layers, tiles, growth, seed3d, ...rest } = b;
  return compactJson({ version, name, description, game, variantOf, graph, layers, tiles, growth, seed3d, ...rest });
};

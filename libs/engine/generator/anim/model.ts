/**
 * Variant model: defaults (tuned on the reference sheets of
 * IsoGameAddon/generator-annimation/image-reference), reading of a stored or
 * edited variant (every value checked and clamped), writing, and the
 * signature of what the part masks depend on.
 * Pure (no DOM).
 */
import { ANIM_CONF_VERSION, ANIM_EXPORT_DIR, ASSET_CONF_NAME, ASSET_DIRS_ANIM } from "../../../../../IsoConf/Constant.ts";
import { clampNum, type NumRange } from "../../core/num.ts";
import { normHex } from "./color.ts";
import type { Anchor, AnimDir, Group, Part, PartLook, PartRule, Style, Variant } from "./types.ts";

// ---------------------------------------------------------------- ranges

export const RANGES = {
  tol: { min: 1, max: 60 },
  band: { min: -2, max: 3 },
  maxArea: { min: 1, max: 4000, integer: true },
  hue: { min: -180, max: 180, integer: true },
  pct: { min: -100, max: 100, integer: true },
  shade: { min: 0, max: 300, integer: true },
  scale: { min: 0.2, max: 4 },
  shift: { min: -200, max: 200, integer: true },
  outline: { min: 0, max: 4, integer: true },
  pixelate: { min: 1, max: 8, integer: true },
  posterize: { min: 0, max: 32, integer: true },
  smooth: { min: 0, max: 4, integer: true },
  crisp: { min: 0, max: 60, integer: true },
  denoise: { min: 0, max: 30, integer: true },
  colours: { min: 0, max: 64, integer: true },
  speckle: { min: 0, max: 200, integer: true },
  gaps: { min: 0, max: 2000, integer: true },
  alphaMin: { min: 1, max: 255, integer: true },
  bridge: { min: 0, max: 4, integer: true },
  islands: { min: 0, max: 40, integer: true },
  stray: { min: 0, max: 40, integer: true },
} satisfies Record<string, NumRange>;

export const ANCHORS: readonly Anchor[] = ["top", "center", "bottom"];
export const PART_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
export const MAX_PARTS = 40;
export const MAX_SEEDS = 24;
export const DEFAULT_VARIANT = "default";

// ---------------------------------------------------------------- defaults

export const defaultLook = (): PartLook => ({ hide: false, fill: false, color: null, hue: 0, sat: 0, light: 0, shade: 100 });

export const defaultRule = (): PartRule => ({ seeds: [], tol: 12, band: [0, 1], dirs: [], inside: null, maxArea: 60, inBox: true });

export const defaultGroup = (id: string, name = id, anchor: Anchor = "center"): Group =>
  ({ id, name, scaleX: 1, scaleY: 1, dx: 0, dy: 0, anchor });

export const defaultStyle = (): Style => ({
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  dx: 0,
  dy: 0,
  hue: 0,
  sat: 0,
  light: 0,
  outline: 0,
  outlineColor: "#1b1d24",
  pixelate: 1,
  posterize: 0,
  filter: "nearest",
  crisp: 10,
  denoise: 5,
  colours: 0,
  smooth: 1,
  speckle: 12,
  gaps: 60,
  alphaMin: 24,
  bridge: 2,
  islands: 4,
  stray: 10,
});

/** Style keys of the denoise: the source, the part masks, and after the modifier (the rest is the look of the character). */
export const DENOISE_KEYS = ["crisp", "denoise", "colours", "smooth", "speckle", "gaps", "alphaMin", "bridge", "islands", "stray"] as const;
export type DenoiseKey = typeof DENOISE_KEYS[number];

/** The style with the `reset` keys back to their defaults. */
export function resetStyleKeys(s: Style, reset: readonly (keyof Style)[]): Style {
  const d = defaultStyle();
  const out = { ...s } as Record<string, unknown>;
  for (const k of reset) out[k] = d[k];
  return out as unknown as Style;
}

function part(id: string, name: string, group: string, rule: Partial<PartRule>): Part {
  return { id, name, group, rule: { ...defaultRule(), ...rule }, look: defaultLook() };
}

/** Navy of the gloves and the boots (from light to dark). */
const DARK = ["#404551", "#4b505c", "#363a45", "#2a2f39", "#20252d", "#5b5e69"];
/** Light greys and whites of the shirt, the shoulder pads and the backpack. */
const LIGHT = ["#cacfd3", "#f0f4f3", "#dee2e1", "#b6bcc4", "#a4a9b2"];

/**
 * The parts of the reference character (back to front), found by k-means on
 * the reference sheets: the colour clusters and where they lie in the body.
 */
export function defaultParts(): Part[] {
  return [
    part("backpack", "Backpack", "torso", { seeds: [...LIGHT], band: [0.3, 0.72], dirs: ["N", "NE", "NW"] }),
    part("pants", "Pants", "legs", { seeds: ["#81858f", "#9396a0", "#6e727e", "#5b5e69", "#a4a9b2"], band: [0.56, 0.9] }),
    part("boots", "Boots", "legs", { seeds: [...DARK], band: [0.74, 1.2] }),
    part("shirt", "Shirt", "torso", { seeds: [...LIGHT], band: [0.3, 0.72] }),
    part("jacket", "Jacket", "torso", { seeds: ["#ef9730", "#c47223", "#e8902d", "#a85a1e", "#8c4a1a"], band: [0.25, 0.78] }),
    part("gloves", "Gloves", "hands", { seeds: [...DARK], band: [0.28, 0.74] }),
    part("skin", "Skin", "head", { seeds: ["#f6e4c9", "#f7c8a7", "#f1ad88", "#d29c7f"], band: [-0.05, 0.5] }),
    part("hair", "Hair", "head", { seeds: ["#fa936c", "#f88b64", "#d87251", "#a05d3d"], band: [-0.05, 0.45] }),
    part("eyes", "Eyes & mouth", "head", {
      seeds: ["#b04530", "#bd4b34", "#cc7152", "#d07455"],
      tol: 12,
      band: [0.05, 0.45],
      inside: "skin",
      maxArea: 70,
    }),
    part("weapon", "Weapon", "weapon", {
      seeds: ["#b8875a", "#a57548", "#94643f", "#87623f", "#664428"],
      tol: 9,
      band: [-1.5, 2],
      inBox: false,
    }),
    part("effect", "Effect", "effect", {
      seeds: ["#b4cddd", "#d6e8f2", "#9fbfd3", "#e8f3f8"],
      tol: 8,
      band: [-1.5, 2],
      inBox: false,
    }),
  ];
}

export function defaultGroups(): Group[] {
  return [
    defaultGroup("head", "Head", "bottom"),
    defaultGroup("torso", "Torso", "center"),
    defaultGroup("hands", "Hands", "center"),
    defaultGroup("legs", "Legs", "top"),
    defaultGroup("weapon", "Weapon", "center"),
    defaultGroup("effect", "Effect", "center"),
  ];
}

export function defaultVariant(name = DEFAULT_VARIANT): Variant {
  return {
    version: ANIM_CONF_VERSION,
    name,
    note: "",
    parts: defaultParts(),
    groups: defaultGroups(),
    style: defaultStyle(),
    exportDir: ANIM_EXPORT_DIR,
  };
}

// ---------------------------------------------------------------- reading

type Raw = Record<string, unknown>;

const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? v as Raw : {});
const str = (v: unknown, fallback: string, max = 80): string =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === "boolean" ? v : fallback);
const isDir = (v: unknown): v is AnimDir => ASSET_DIRS_ANIM.some((d) => d === v);

/** An id made of `text`: lower case, [a-z0-9-]. */
export function slugId(text: string, fallback = "part"): string {
  const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
  return PART_ID.test(id) ? id : fallback;
}

/** `base`, or base-2, base-3... the first one not in `taken`. */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let i = 2;; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
}

export function normalizeRule(raw: unknown): PartRule {
  const r = obj(raw);
  const d = defaultRule();
  const seeds = Array.isArray(r.seeds) ? r.seeds.map(normHex).filter((s): s is string => !!s) : [];
  const band = Array.isArray(r.band) ? r.band : [];
  let top = clampNum(band[0], RANGES.band, d.band[0]);
  let bottom = clampNum(band[1], RANGES.band, d.band[1]);
  if (top > bottom) [top, bottom] = [bottom, top];
  const dirs = Array.isArray(r.dirs) ? ASSET_DIRS_ANIM.filter((dir) => (r.dirs as unknown[]).includes(dir)) : [];
  return {
    seeds: [...new Set(seeds)].slice(0, MAX_SEEDS),
    tol: clampNum(r.tol, RANGES.tol, d.tol),
    band: [top, bottom],
    // Every direction listed is the same as none.
    dirs: dirs.length === ASSET_DIRS_ANIM.length ? [] : dirs.filter(isDir),
    inside: typeof r.inside === "string" && PART_ID.test(r.inside) ? r.inside : null,
    maxArea: clampNum(r.maxArea, RANGES.maxArea, d.maxArea),
    inBox: bool(r.inBox, d.inBox),
  };
}

export function normalizeLook(raw: unknown): PartLook {
  const l = obj(raw);
  const d = defaultLook();
  return {
    hide: bool(l.hide, d.hide),
    fill: bool(l.fill, d.fill),
    color: normHex(l.color),
    hue: clampNum(l.hue, RANGES.hue, d.hue),
    sat: clampNum(l.sat, RANGES.pct, d.sat),
    light: clampNum(l.light, RANGES.pct, d.light),
    shade: clampNum(l.shade, RANGES.shade, d.shade),
  };
}

export function normalizeGroup(raw: unknown, fallbackId: string): Group {
  const g = obj(raw);
  const id = typeof g.id === "string" && PART_ID.test(g.id) ? g.id : fallbackId;
  const anchor = ANCHORS.find((a) => a === g.anchor) ?? "center";
  return {
    id,
    name: str(g.name, id),
    scaleX: clampNum(g.scaleX, RANGES.scale, 1),
    scaleY: clampNum(g.scaleY, RANGES.scale, 1),
    dx: clampNum(g.dx, RANGES.shift, 0),
    dy: clampNum(g.dy, RANGES.shift, 0),
    anchor,
  };
}

export function normalizeStyle(raw: unknown): Style {
  const s = obj(raw);
  const d = defaultStyle();
  return {
    scale: clampNum(s.scale, RANGES.scale, d.scale),
    scaleX: clampNum(s.scaleX, RANGES.scale, d.scaleX),
    scaleY: clampNum(s.scaleY, RANGES.scale, d.scaleY),
    dx: clampNum(s.dx, RANGES.shift, d.dx),
    dy: clampNum(s.dy, RANGES.shift, d.dy),
    hue: clampNum(s.hue, RANGES.hue, d.hue),
    sat: clampNum(s.sat, RANGES.pct, d.sat),
    light: clampNum(s.light, RANGES.pct, d.light),
    outline: clampNum(s.outline, RANGES.outline, d.outline),
    outlineColor: normHex(s.outlineColor) ?? d.outlineColor,
    pixelate: clampNum(s.pixelate, RANGES.pixelate, d.pixelate),
    posterize: clampNum(s.posterize, RANGES.posterize, d.posterize),
    filter: s.filter === "linear" ? "linear" : "nearest",
    crisp: clampNum(s.crisp, RANGES.crisp, d.crisp),
    denoise: clampNum(s.denoise, RANGES.denoise, d.denoise),
    // 1 colour would flatten the whole character.
    colours: clampNum(s.colours, RANGES.colours, d.colours) === 1 ? 2 : clampNum(s.colours, RANGES.colours, d.colours),
    smooth: clampNum(s.smooth, RANGES.smooth, d.smooth),
    speckle: clampNum(s.speckle, RANGES.speckle, d.speckle),
    gaps: clampNum(s.gaps, RANGES.gaps, d.gaps),
    alphaMin: clampNum(s.alphaMin, RANGES.alphaMin, d.alphaMin),
    bridge: clampNum(s.bridge, RANGES.bridge, d.bridge),
    islands: clampNum(s.islands, RANGES.islands, d.islands),
    stray: clampNum(s.stray, RANGES.stray, d.stray),
  };
}

/**
 * A complete, valid variant from a stored or edited one: unknown keys
 * dropped, numbers clamped, ids made unique, every part in an existing
 * group (missing groups are created), `inside` pointing to another part.
 */
export function normalizeVariant(raw: unknown, name = DEFAULT_VARIANT): Variant {
  const v = obj(raw);
  const groups: Group[] = [];
  for (const [i, g] of (Array.isArray(v.groups) ? v.groups : []).entries()) {
    const group = normalizeGroup(g, `group-${i + 1}`);
    group.id = uniqueId(group.id, groups.map((x) => x.id));
    groups.push(group);
  }
  const parts: Part[] = [];
  for (const [i, p] of (Array.isArray(v.parts) ? v.parts : []).slice(0, MAX_PARTS).entries()) {
    const o = obj(p);
    const fallback = slugId(str(o.name, ""), `part-${i + 1}`);
    const id = uniqueId(typeof o.id === "string" && PART_ID.test(o.id) ? o.id : fallback, parts.map((x) => x.id));
    const group = typeof o.group === "string" && PART_ID.test(o.group) ? o.group : "body";
    if (!groups.some((g) => g.id === group)) groups.push(defaultGroup(group));
    parts.push({ id, name: str(o.name, id), group, rule: normalizeRule(o.rule), look: normalizeLook(o.look) });
  }
  for (const p of parts) {
    if (p.rule.inside === p.id || !parts.some((q) => q.id === p.rule.inside)) p.rule.inside = null;
  }
  const exportDir = typeof v.exportDir === "string" && ASSET_CONF_NAME.test(v.exportDir) ? v.exportDir : ANIM_EXPORT_DIR;
  return {
    version: ANIM_CONF_VERSION,
    name: typeof v.name === "string" && ASSET_CONF_NAME.test(v.name) ? v.name : name,
    note: typeof v.note === "string" ? v.note.slice(0, 500) : "",
    parts,
    groups,
    style: normalizeStyle(v.style),
    exportDir,
  };
}

/** Errors of a variant to save (empty: it can be saved, normalized). */
export function validateVariant(name: string, raw: unknown): string[] {
  const errors: string[] = [];
  if (!ASSET_CONF_NAME.test(name)) errors.push(`name "${name}": letters, digits, _ and - only (64 at most)`);
  const v = obj(raw);
  if (!Array.isArray(v.parts)) errors.push("parts: a list is expected");
  else if (v.parts.length > MAX_PARTS) errors.push(`parts: ${MAX_PARTS} at most`);
  if (v.groups !== undefined && !Array.isArray(v.groups)) errors.push("groups: a list is expected");
  if (v.exportDir !== undefined && (typeof v.exportDir !== "string" || !ASSET_CONF_NAME.test(v.exportDir))) {
    errors.push("exportDir: letters, digits, _ and - only");
  }
  return errors;
}

/** The stored form: 2-space JSON, seed and band lists on one line. */
export function formatVariant(v: Variant): string {
  const text = JSON.stringify(v, null, 2);
  return text.replace(/\[\n\s+([^\[\]{}]*?)\n\s+\]/g, (_, inner: string) => `[${inner.split(/,\n\s+/).join(", ")}]`) + "\n";
}

export const cloneVariant = (v: Variant): Variant => structuredClone(v);

/** Everything the part masks depend on: when it is unchanged, the masks can be reused. */
export function segmentKey(v: Variant): string {
  const s = v.style;
  return JSON.stringify([v.parts.map((p) => [p.id, p.rule]), s.crisp, s.denoise, s.colours, s.smooth, s.speckle, s.gaps, s.alphaMin]);
}

// ---------------------------------------------------------------- sheet names

/** "<variant>-<source without .png and _fixed>.png": the exported sheet of a source. */
export function exportName(variant: string, source: string): string {
  const base = source.replace(/\.png$/i, "").replace(/_fixed$/i, "").replace(/[^A-Za-z0-9_-]+/g, "-");
  return `${variant}-${base}.png`;
}

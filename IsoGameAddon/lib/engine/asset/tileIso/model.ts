/**
 * Tile iso conf of a row: defaults, normalization and the file format (one
 * flat object, only the keys that differ from a plain form). Pure (no DOM).
 */
import { clampNum } from "../../core/num.ts";
import {
  DEFAULT_PRESET,
  FORM_KINDS,
  type FormKind,
  isSloped,
  LEGACY_KINDS,
  LEGACY_PRESETS,
  MASK_MODES,
  type MaskMode,
  presetById,
  TILE_ISO_RANGE as R,
  type TileIsoConf,
  type TileIsoForm,
  WALL_T,
} from "./tileIsoConfig.ts";

export type { TileIsoConf, TileIsoForm } from "./tileIsoConfig.ts";

type Loose = Record<string, unknown>;
const asRecord = (raw: unknown): Loose => (raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Loose : {});

const isKind = (v: unknown): v is FormKind => FORM_KINDS.some(([k]) => k === v);
const isMask = (v: unknown): v is MaskMode => MASK_MODES.some(([k]) => k === v);

/** The tile iso of a row with none set: a cube, or `preset` (e.g. "perso" for animation rows). */
export function defaultTileIso(preset: string = DEFAULT_PRESET): TileIsoConf {
  const p = presetById(preset) ?? presetById(DEFAULT_PRESET)!;
  return { form: { ...p.form }, mask: "off", margin: 0 };
}

/**
 * A conf from a stored value (flat: { form: "box", w, d, h, ... }) or an
 * in-memory one ({ form: { kind, ... } }); missing keys come from `fallback`.
 */
export function normalizeTileIso(raw: unknown, fallback: TileIsoConf = defaultTileIso()): TileIsoConf {
  const r = asRecord(raw);
  const nested = asRecord(r.form);
  const f = typeof r.form === "string" ? { ...r, kind: r.form } : nested;
  const fb = fallback.form;
  const kind = isKind(f.kind) ? f.kind : LEGACY_KINDS[String(f.kind)] ?? fb.kind;
  let form: TileIsoForm = {
    kind,
    w: clampNum(f.w, R.size, fb.w),
    d: clampNum(f.d, R.size, fb.d),
    h: clampNum(f.h, R.height, fb.h),
    x: clampNum(f.x, R.offset, fb.x),
    y: clampNum(f.y, R.offset, fb.y),
    z: clampNum(f.z, R.lift, fb.z),
    // Only a wall corner has a thickness: the other forms keep the default one.
    t: kind === "corner" ? clampNum(f.t, R.thick, fb.kind === "corner" ? fb.t : WALL_T) : WALL_T,
    // Only a sloped form has a start height.
    b: isSloped(kind) ? clampNum(f.b, R.height, isSloped(fb.kind) ? fb.b : 0) : 0,
    rot: clampNum(f.rot, R.rot, fb.rot),
    turn: typeof f.turn === "boolean" ? f.turn : fb.turn,
  };
  const key = JSON.stringify(form);
  const legacy = LEGACY_PRESETS.find((l) => JSON.stringify(l.form) === key);
  if (legacy) form = { ...presetById(legacy.to)!.form };
  return {
    form,
    mask: isMask(r.mask) ? r.mask : fallback.mask,
    margin: clampNum(r.margin, R.margin, fallback.margin),
  };
}

export const sameTileIso = (a: TileIsoConf, b: TileIsoConf): boolean =>
  JSON.stringify(normalizeTileIso(a)) === JSON.stringify(normalizeTileIso(b));

/** The conf on disk: { form, w, d, h } then only what is set (x, y, z, t of a wall corner, b of a sloped form, rot, turn, mask, margin). */
export function tileIsoToFile(c: TileIsoConf): Record<string, string | number | boolean> {
  const n = normalizeTileIso(c);
  const f = n.form;
  const out: Record<string, string | number | boolean> = { form: f.kind, w: f.w, d: f.d, h: f.h };
  if (f.x) out.x = f.x;
  if (f.y) out.y = f.y;
  if (f.z) out.z = f.z;
  if (f.kind === "corner") out.t = f.t;
  if (f.b) out.b = f.b;
  if (f.rot) out.rot = f.rot;
  if (!f.turn) out.turn = false;
  if (n.mask !== "off") out.mask = n.mask;
  if (n.margin) out.margin = n.margin;
  return out;
}

/** True when the conf changes the exported pixels (its mask is on). */
export const tileIsoMasks = (c: TileIsoConf | undefined): boolean => !!c && c.mask !== "off";

/** What of a conf changes the export: null when nothing (mask off). */
export const tileIsoExportKey = (c: TileIsoConf | undefined): TileIsoConf | null => tileIsoMasks(c) ? normalizeTileIso(c) : null;

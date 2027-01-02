/** The iso-config/asset-sheet-editor/<dir>.json format: read, check and write a config. Pure. */
import { SHEET_EDITOR_CONF_VERSION } from "../../config/paths.ts";
import type { DirConfig, Layer, Mods, SheetMods } from "./types.ts";
import { defaultTileIso, normalizeTileIso, sameTileIso, type TileIsoConf, tileIsoToFile } from "../tileIso/model.ts";
import { DERIVE_KINDS, type DeriveKind, deriveKindsOf, isDeriveKind } from "../tileIso/derive.ts";
import { asRecord } from "../../core/json.ts";
import { defaultMods, emptySheetMods, isDefaultMods, normalizeMods } from "./mods.ts";
import { byNumber, isOwn } from "./cells.ts";
import { sheetModsEmpty } from "./model.ts";

/** Modifiers on disk: only the keys that differ from the defaults, in a fixed order. */
export function modsToFile(m: Mods): Record<string, number | boolean | string> {
  const d = defaultMods();
  const out: Record<string, number | boolean | string> = {};
  if (m.offsetX !== d.offsetX) out.offset_x = m.offsetX;
  if (m.offsetY !== d.offsetY) out.offset_y = m.offsetY;
  if (m.scale !== d.scale) out.scale = m.scale;
  if (m.scaleX !== d.scaleX) out.scale_x = m.scaleX;
  if (m.scaleY !== d.scaleY) out.scale_y = m.scaleY;
  if (m.flipH) out.flip_h = true;
  if (m.mirror) out.mirror = m.mirror === 1 ? "left" : "right";
  if (m.hue) out.hue = m.hue;
  if (m.sat) out.sat = m.sat;
  if (m.con) out.con = m.con;
  if (m.bri) out.bri = m.bri;
  return out;
}

const ROW_KEY = /^\d{1,4}$/;
const CELL_KEY = /^\d{1,4}:\d{1,2}$/;
const PNG_NAME = /^[^/\\]+\.png$/i;
const FIXED_NAME = /_fixed\.png$/i;

/** Normalized modifiers of a sheet; default rows and cells and bad keys dropped. */
export function normalizeSheetMods(raw: unknown): SheetMods {
  const r = asRecord(raw);
  const pick = (map: unknown, key: RegExp) => {
    const out: Record<string, Mods> = {};
    for (const [k, v] of Object.entries(asRecord(map)).sort(([a], [b]) => byNumber(a, b))) {
      const m = normalizeMods(v);
      if (key.test(k) && !isDefaultMods(m)) out[k] = m;
    }
    return out;
  };
  const layers: Record<string, Layer[]> = {};
  for (const [k, v] of Object.entries(asRecord(r.layers)).sort(([a], [b]) => byNumber(a, b))) {
    if (!CELL_KEY.test(k) || !Array.isArray(v)) continue;
    const list = v.map(asRecord).filter((l) => typeof l.from === "string" && CELL_KEY.test(l.from))
      .map((l) => ({ from: l.from as string, mods: normalizeMods(l.mods ?? l) }));
    if (!isOwn(list, k)) layers[k] = list;
  }
  const tiles: Record<string, TileIsoConf> = {};
  for (const [k, v] of Object.entries(asRecord(r.tiles)).sort(([a], [b]) => byNumber(a, b))) {
    const t = normalizeTileIso(v);
    if (ROW_KEY.test(k) && !sameTileIso(t, defaultTileIso())) tiles[k] = t;
  }
  // Derived rows: only the kinds of the row's form (a slope's, a wall's).
  const derive: Record<string, DeriveKind[]> = {};
  for (const [k, v] of Object.entries(asRecord(r.derive)).sort(([a], [b]) => byNumber(a, b))) {
    const own = tiles[k] ? deriveKindsOf(tiles[k].form) : [];
    const kinds = DERIVE_KINDS.map(([d]) => d).filter((d) => Array.isArray(v) && v.includes(d) && own.includes(d));
    if (ROW_KEY.test(k) && kinds.length) derive[k] = kinds;
  }
  return { sheet: normalizeMods(r.sheet), rows: pick(r.rows, ROW_KEY), cells: pick(r.cells, CELL_KEY), layers, tiles, derive };
}

/**
 * A config from its file (or null): normalized. Every source sheet of the
 * folder has an entry, modified or not (syncSheets); _fixed names are dropped.
 */
export function parseConfig(raw: unknown, dir: string): DirConfig {
  const r = asRecord(raw);
  const sheets: Record<string, SheetMods> = {};
  for (const [name, value] of Object.entries(asRecord(r.sheets)).sort(([a], [b]) => a.localeCompare(b))) {
    if (PNG_NAME.test(name) && !FIXED_NAME.test(name)) sheets[name] = normalizeSheetMods(value);
  }
  return { version: SHEET_EDITOR_CONF_VERSION, dir, sheets };
}

/** Problems that keep a config from being saved ([] when it is fine). */
export function validateConfig(dir: string, raw: unknown): string[] {
  const r = asRecord(raw);
  const errors: string[] = [];
  if (r.dir !== dir) errors.push(`"dir" must be "${dir}"`);
  if (r.sheets !== undefined && (typeof r.sheets !== "object" || Array.isArray(r.sheets))) {
    errors.push(`"sheets" must be an object`);
  }
  for (const [name, value] of Object.entries(asRecord(r.sheets))) {
    if (!PNG_NAME.test(name)) errors.push(`${name}: not a PNG name`);
    else if (FIXED_NAME.test(name)) errors.push(`${name}: a _fixed sheet is an output, not a source`);
    const s = asRecord(value);
    for (const k of Object.keys(asRecord(s.rows))) if (!ROW_KEY.test(k)) errors.push(`${name}: bad row "${k}"`);
    for (const k of Object.keys(asRecord(s.cells))) if (!CELL_KEY.test(k)) errors.push(`${name}: bad cell "${k}"`);
    for (const [k, v] of Object.entries(asRecord(s.layers))) {
      if (!CELL_KEY.test(k)) errors.push(`${name}: bad layer cell "${k}"`);
      else if (!Array.isArray(v)) errors.push(`${name}: layers of "${k}" must be a list`);
      else if (v.some((l) => !CELL_KEY.test(String(asRecord(l).from)))) errors.push(`${name}: a layer of "${k}" has a bad "from"`);
    }
    for (const k of Object.keys(asRecord(s.tiles))) if (!ROW_KEY.test(k)) errors.push(`${name}: bad tile row "${k}"`);
    for (const [k, v] of Object.entries(asRecord(s.derive))) {
      if (!ROW_KEY.test(k)) errors.push(`${name}: bad derive row "${k}"`);
      else if (!Array.isArray(v) || !v.every(isDeriveKind)) errors.push(`${name}: derive of "${k}" must be a list of ${DERIVE_KINDS.map(([d]) => d).join(", ")}`);
    }
  }
  return errors;
}

const inline = (m: Mods): string => {
  const entries = Object.entries(modsToFile(m));
  return entries.length ? `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }` : "{}";
};

/** A layer on one line: { "from": "r:c", then its modifiers }. */
const inlineLayer = (l: Layer): string => {
  const entries: [string, unknown][] = [["from", l.from], ...Object.entries(modsToFile(l.mods))];
  return `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
};

function formatLayers(map: Record<string, Layer[]>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: [${map[k].map(inlineLayer).join(", ")}]`).join(",\n")}\n${pad}}`;
}

function formatTiles(map: Record<string, TileIsoConf>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  const line = (t: TileIsoConf) => `{ ${Object.entries(tileIsoToFile(t)).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${line(map[k])}`).join(",\n")}\n${pad}}`;
}

function formatDerive(map: Record<string, DeriveKind[]>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${JSON.stringify(map[k]).replaceAll(",", ", ")}`).join(",\n")}\n${pad}}`;
}

function formatMap(map: Record<string, Mods>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  if (!keys.length) return "{}";
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${inline(map[k])}`).join(",\n")}\n${pad}}`;
}

/**
 * The config as written on disk: fixed key order, one modifier per line,
 * sheets by name, rows and cells by number. Formatting an unchanged config
 * gives the same bytes.
 */
export function formatConfig(config: DirConfig): string {
  const c = parseConfig(config, config.dir);
  const sheets = Object.entries(c.sheets).map(([name, s]) => {
    const extra = [
      ...(Object.keys(s.layers).length ? [`      "layers": ${formatLayers(s.layers, "      ")}`] : []),
      ...(Object.keys(s.tiles).length ? [`      "tiles": ${formatTiles(s.tiles, "      ")}`] : []),
      ...(Object.keys(s.derive).length ? [`      "derive": ${formatDerive(s.derive, "      ")}`] : []),
    ];
    return [
      `    ${JSON.stringify(name)}: {`,
      `      "sheet": ${inline(s.sheet)},`,
      `      "rows": ${formatMap(s.rows, "      ")},`,
      `      "cells": ${formatMap(s.cells, "      ")}` + (extra.length ? "," : ""),
      extra.join(",\n"),
      `    }`,
    ].filter((l) => l !== "").join("\n");
  });
  return [
    "{",
    `  "version": ${c.version},`,
    `  "dir": ${JSON.stringify(c.dir)},`,
    sheets.length ? `  "sheets": {\n${sheets.join(",\n")}\n  }` : `  "sheets": {}`,
    "}",
    "",
  ].join("\n");
}

/**
 * Adds an empty entry to `config` for each of `files` it does not have yet.
 * Returns the names added, and the names of the config with no file (kept:
 * their modifiers are not lost when a PNG is moved away for a while).
 */
export function syncSheets(config: DirConfig, files: string[]): { added: string[]; missing: string[] } {
  const added = files.filter((f) => !config.sheets[f]);
  for (const f of added) config.sheets[f] = emptySheetMods();
  const names = new Set(files);
  const missing = Object.keys(config.sheets).filter((n) => !names.has(n));
  config.sheets = Object.fromEntries(Object.entries(config.sheets).sort(([a], [b]) => a.localeCompare(b)));
  return { added, missing };
}

/** What a sheet's modifiers are, as compared to know whether it changed. */
export const sheetSignature = (s: SheetMods | undefined): string =>
  sheetModsEmpty(s) && !Object.keys(s?.tiles ?? {}).length
    ? ""
    : formatConfig({ version: SHEET_EDITOR_CONF_VERSION, dir: "", sheets: { "a.png": s! } });

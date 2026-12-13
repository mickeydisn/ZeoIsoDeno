/// <reference lib="dom" />
/**
 * Right column: one tab per config file (one step of the terrain), every
 * value of the step editable. Controls carry their path in the config
 * (data-path) and how to read them (data-kind); app.ts handles every edit
 * with one listener. Rendered when a tab opens or a button changes the
 * structure; typing updates only the marks, so focus and cursor stay.
 */
import { esc } from "../../../lib/web/dom.ts";
import {
  BIOME_FIELDS,
  CURVE_FIELDS,
  type MapField,
  NOISE_INFO,
  PEAK_FIELDS,
  RELIEF_FIELDS,
  SPECIAL_INFO,
  WORLD_FIELDS,
} from "../../../lib/engine/generator/map/conf.ts";
import { defaultAt, getIn, isDefaultAt, type Path } from "../../../lib/engine/generator/map/model.ts";
import {
  BREAK_KEYS,
  FOLDS,
  MAP_FILES,
  type MapConf,
  type MapFileKey,
  NOISE_KEYS,
  SEGMENT_KEYS,
  SPECIAL_BIOMES,
} from "../types.ts";
import type { InspectorTab } from "../types.ts";
import { classColor, cssRgb } from "./paint.ts";

export interface InspectorView {
  conf: MapConf;
  name: string;
  tab: InspectorTab;
  problems: string[];
  /** Open sections (data-open keys). */
  open: Set<string>;
  dirty: MapFileKey[];
  /** Tiles of the preview per item index. */
  itemCounts: Map<number, number> | null;
  /** Biome id shown in the Items tab, "" = all. */
  itemFilter: string;
  jsonFile: MapFileKey;
}

// ---------- numbers ----------

/** Short text of a value: "1/140" for the game's frequencies (tooltips, period column). */
export function formatNum(v: number, frac = false): string {
  if (Number.isInteger(v)) return String(v);
  if (frac && v > 0 && v < 1) {
    const p = 1 / v, q = Math.round(p * 4) / 4;
    if (Math.abs(p - q) < 1e-9 && 1 / q === v) return `1/${q}`;
  }
  return String(Number(v.toPrecision(6)));
}

// ---------- controls ----------

const pathAttr = (path: Path) => `data-path="${esc(JSON.stringify(path))}"`;
const changedCls = (conf: MapConf, path: Path) => (isDefaultAt(conf, path) ? "" : " is-changed");

interface NumOpts {
  min?: number;
  max?: number;
  int?: boolean;
  frac?: boolean;
  title?: string;
  cls?: string;
}

/** Denominator shown for a fraction value: 1/140 -> 140, 0 -> 0. */
export function denomOf(v: number): number {
  return v === 0 ? 0 : Number((1 / v).toPrecision(12));
}

function num(conf: MapConf, path: Path, o: NumOpts = {}): string {
  const v = getIn(conf, path) as number;
  // A fraction (frac) is edited by its denominator: the input holds d, the value is 1 / d.
  const shown = o.frac ? denomOf(v) : v;
  const title = [o.title, o.frac ? `= ${v}` : ""].filter(Boolean).join(" ");
  const range = o.frac
    ? `${o.max ? ` min="${1 / o.max}"` : ""}${o.min ? ` max="${1 / o.min}"` : ""}`
    : `${o.min !== undefined ? ` min="${o.min}"` : ""}${o.max !== undefined ? ` max="${o.max}"` : ""}`;
  const data = `${o.min !== undefined ? ` data-min="${o.min}"` : ""}${o.max !== undefined ? ` data-max="${o.max}"` : ""}`;
  const input = `<input type="number" step="${o.int ? "1" : "any"}"${range}${data} class="fv num${o.cls ? " " + o.cls : ""}${changedCls(conf, path)}" ${pathAttr(path)}
    data-kind="${o.frac ? "inv" : o.int ? "int" : "num"}" value="${esc(String(shown))}"${title ? ` title="${esc(title)}"` : ""} autocomplete="off">`;
  return o.frac ? `<span class="frac" title="1 / denominator">1/${input}</span>` : input;
}

function text(conf: MapConf, path: Path, kind: "text" | "expr" | "ids" = "text", cls = "", title = ""): string {
  const v = getIn(conf, path);
  const shown = kind === "ids" ? (v as string[]).join(", ") : String(v ?? "");
  return `<input type="text" class="fv ${cls}${changedCls(conf, path)}" ${pathAttr(path)} data-kind="${kind}" value="${esc(shown)}"
    spellcheck="false" autocomplete="off"${title ? ` title="${esc(title)}"` : ""}>`;
}

function select(conf: MapConf, path: Path, options: { value: string; label?: string }[], cls = "", style = ""): string {
  const v = String(getIn(conf, path));
  return `<select class="fv ${cls}${changedCls(conf, path)}" ${pathAttr(path)} data-kind="select"${style ? ` style="${style}"` : ""}>${
    options.map((o) => `<option value="${esc(o.value)}"${o.value === v ? " selected" : ""}>${esc(o.label ?? o.value)}</option>`).join("")
  }</select>`;
}

const resetBtn = (path: Path, what = "this value") =>
  `<button type="button" class="reset ico-btn" data-act="reset" ${pathAttr(path)} title="Back to the game's value of ${esc(what)}">↺</button>`;

/** A spec field: label, control, reset, hint. */
function fieldRow(conf: MapConf, base: Path, f: MapField): string {
  const path = [...base, f.key];
  const ctl = f.kind === "text"
    ? text(conf, path)
    : num(conf, path, { min: f.min, max: f.max, int: f.kind === "int", frac: f.key === "noiseBase" || f.key === "waterGap" });
  return `<div class="frow${changedCls(conf, path)}" ${pathAttr(path)}>
    <label title="${esc(f.hint)}">${esc(f.label)}</label>
    <div class="fctl">${ctl}${resetBtn(path, f.label)}</div>
    <p class="fhint">${esc(f.hint)}</p>
  </div>`;
}

const fieldGrid = (conf: MapConf, base: Path, specs: MapField[]) =>
  `<div class="fields">${specs.map((f) => fieldRow(conf, base, f)).join("")}</div>`;

function section(v: InspectorView, key: string, title: string, body: string, opts: { hint?: string; changed?: boolean; openDefault?: boolean } = {}): string {
  const open = v.open.has(key) || (opts.openDefault && !v.open.has(`!${key}`));
  return `<details class="insp-sec disclose" data-open="${esc(key)}"${open ? " open" : ""}>
    <summary><h2>${esc(title)}</h2>${opts.changed ? `<span class="badge partial" title="Differs from the game's values">edited</span>` : ""}${
    opts.hint ? `<span class="hint">${esc(opts.hint)}</span>` : ""
  }</summary>
    <div class="inspector-body">${body}</div>
  </details>`;
}

const edited = (conf: MapConf, path: Path) => !isDefaultAt(conf, path);

// ---------- tabs ----------

const TAB_LABEL: Record<InspectorTab, string> = {
  world: "World",
  noise: "Noise",
  relief: "Relief",
  biomes: "Biomes",
  items: "Items",
  json: "JSON",
};

const TAB_HINT: Record<MapFileKey, string> = {
  world: "Seed, global scale, water and mountain levels, chunks and smoothing (World, FactoryTileRawGenerator, ChunkGen).",
  noise: "The fractal noise layers of each tile: octaves, a big slow noise, a fold (FactoryTileRawGenerator).",
  relief: "Peaks, the level curve and the level scale of each relief type (FactoryTileGenerator.genTilePeak, genLvl, genLvlScale).",
  biomes: "Climate matrix, special biomes, biome colours and relief types (data/biomes.ts, genRawBiome, genColor).",
  items: "Flora items: in which biomes, at which level byte, for which flora values (data/items.ts, FactoryBiomes).",
};

function worldTab(v: InspectorView): string {
  const c = v.conf;
  return `<div class="inspector-body insp-head">
      <label class="field">Description
        <textarea class="fv" data-path="${esc(JSON.stringify(["world", "description"]))}" data-kind="text" rows="2"
          placeholder="What this map style is for">${esc(c.world.description)}</textarea>
      </label>
    </div>
    ${section(v, "world-noise", "Seed and scale", fieldGrid(c, ["world"], WORLD_FIELDS.slice(0, 5)), { openDefault: true })}
    ${section(v, "world-levels", "Levels", fieldGrid(c, ["world"], WORLD_FIELDS.slice(5, 7)), { openDefault: true })}
    ${section(v, "world-chunks", "Chunks and smoothing", fieldGrid(c, ["world"], WORLD_FIELDS.slice(7)), { openDefault: true })}`;
}

function noiseTab(v: InspectorView): string {
  const c = v.conf;
  return NOISE_KEYS.map((k) => {
    const base = ["noise", "layers", k];
    const l = c.noise.layers[k];
    const info = NOISE_INFO[k];
    const sum = l.octaves.reduce((s, o) => s + o.a, 0);
    const rows = l.octaves.map((o, i) => {
      const p = [...base, "octaves", i];
      return `<tr>
        <td class="mono muted">${i + 1}</td>
        <td>${num(c, [...p, "a"], { min: -1e6, max: 1e6, title: "Amplitude" })}</td>
        <td>${num(c, [...p, "f"], { min: 0, max: 1e6, frac: true, title: "Frequency (× frequency scale) = 1 / period in tiles; 0 = flat." })}</td>
        <td>${num(c, [...p, "t"], { min: -1e9, max: 1e9, title: "Offset added to x and y" })}</td>
        <td class="mono muted" title="Share of the layer">${sum ? Math.round((o.a / sum) * 100) : 0}%</td>
        <td><button type="button" class="ico-btn danger" data-act="oct-del" data-layer="${k}" data-i="${i}" title="Remove this octave" ${
        l.octaves.length < 2 ? "disabled" : ""
      }>×</button></td>
      </tr>`;
    }).join("");
    const bigPath = [...base, "big"];
    const big = l.big
      ? `<div class="big-row">
          <label title="Period of the big noise (frequency = frequency scale / period)">period ${num(c, [...bigPath, "period"], { min: 0.0001, max: 1e9 })}</label>
          <label title="Amplitude: (noise × 2 − 1) × a is added">a ${num(c, [...bigPath, "a"], { min: -100, max: 100 })}</label>
          <label title="Offset added to x and y">t ${num(c, [...bigPath, "t"], { min: -1e9, max: 1e9 })}</label>
        </div>`
      : "";
    const body = `<p class="hint">${esc(info.hint)} Field <code>${info.field}</code>.</p>
      <table class="octaves">
        <thead><tr><th></th><th>a</th><th title="Frequency = 1 / period">f</th><th>t</th><th>share</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="btn-row">
        <button type="button" data-act="oct-add" data-layer="${k}">+ Octave</button>
        <label class="check" title="A large, slow noise added after the octaves">
          <input type="checkbox" class="fv" ${pathAttr(bigPath)} data-kind="big" ${l.big ? "checked" : ""}> Big noise</label>
        <label class="inline-sel" title="After the octaves: abs = |(v − .5) × 2| (ridges), up = values under .5 mirrored">Fold
          ${select(c, [...base, "fold"], FOLDS.map((f) => ({ value: f })))}</label>
      </div>
      ${big}
      <div class="btn-row"><button type="button" data-act="reset" ${pathAttr(base)}>Reset ${esc(info.label)} to the game's</button></div>`;
    return section(v, `noise-${k}`, info.label, body, { hint: info.field, changed: edited(c, base) });
  }).join("");
}

function reliefTab(v: InspectorView): string {
  const c = v.conf;
  const breakOpts = BREAK_KEYS.map((b) => ({ value: b }));
  const breaks = `<p class="hint">Bands of the level byte (fLvl): a tile in the band [break A, break B) gets the level of its relief
      type's segment, scaled from breaks to levels. W2 and M1 are exact levels.</p>
    <table class="breaks">
      <thead><tr><th></th>${BREAK_KEYS.map((b) => `<th>${b}</th>`).join("")}</tr></thead>
      <tbody>
        <tr><th title="Raw level byte where the band starts (LvlX)">break</th>${
    BREAK_KEYS.map((b) => `<td>${num(c, ["relief", "breaks", b], { min: -1e5, max: 1e5 })}</td>`).join("")
  }</tr>
        <tr><th title="Tile level at the break (Lvl2)">level</th>${
    BREAK_KEYS.map((b) => `<td>${num(c, ["relief", "levels", b], { min: -1e5, max: 1e5 })}</td>`).join("")
  }</tr>
      </tbody>
    </table>
    <div class="btn-row"><button type="button" data-act="reset" ${pathAttr(["relief", "breaks"])}>Reset breaks</button>
      <button type="button" data-act="reset" ${pathAttr(["relief", "levels"])}>Reset levels</button></div>`;
  const users = (t: string) => c.biomes.biomes.filter((b) => b.lvlType === t).map((b) => b.name);
  const types = Object.keys(c.relief.types).map((t) => {
    const base = ["relief", "types", t];
    const rows = SEGMENT_KEYS.map((s) => {
      const p = [...base, s];
      return `<tr class="${changedCls(c, p).trim()}">
        <th class="mono">${s.replace("_", "–")}</th>
        <td>${select(c, [...p, "from", 0], breakOpts, "sel-s")}${select(c, [...p, "from", 1], breakOpts, "sel-s")}</td>
        <td>${select(c, [...p, "to", 0], breakOpts, "sel-s")}${select(c, [...p, "to", 1], breakOpts, "sel-s")}</td>
        <td>${num(c, [...p, "add"], { min: -1e5, max: 1e5 })}</td>
      </tr>`;
    }).join("");
    const used = users(t);
    return section(
      v,
      `type-${t}`,
      t,
      `<p class="hint">${used.length ? `Used by ${esc(used.join(", "))}.` : "Used by no biome."}</p>
      <table class="segments"><thead><tr><th>band</th><th>from breaks</th><th>to levels</th><th>add</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="btn-row">
        <button type="button" data-act="reset" ${pathAttr(base)} ${defaultAt(base) === undefined ? "disabled title=\"Not a type of the game\"" : ""}>Reset ${esc(t)}</button>
        <button type="button" class="danger" data-act="type-del" data-type="${esc(t)}" ${used.length || Object.keys(c.relief.types).length < 2 ? "disabled" : ""}
          title="${used.length ? "Used by a biome" : "Delete this relief type"}">Delete</button>
      </div>`,
      { hint: `${used.length} biome${used.length === 1 ? "" : "s"}`, changed: edited(c, base) },
    );
  }).join("");
  return `
    ${section(v, "peak", "Peaks", `<p class="hint">Local peak = (1 − erosion) × peak. River, talus or hill; the value is added to the level.</p>
      ${fieldGrid(c, ["relief", "peak"], PEAK_FIELDS)}`, { changed: edited(c, ["relief", "peak"]), openDefault: true })}
    ${section(v, "curve", "Level curve", `<p class="hint">genLvl: the first level of a tile (kept by the game as genLvl).</p>
      ${fieldGrid(c, ["relief", "curve"], CURVE_FIELDS)}`, { changed: edited(c, ["relief", "curve"]) })}
    ${section(v, "breaks", "Level scale", breaks, { changed: edited(c, ["relief", "breaks"]) || edited(c, ["relief", "levels"]), openDefault: true })}
    ${section(v, "ridge", "Ridge and gain", `<p class="hint">Detail noise folded (0 on its mean, .5 at its ends), added to the scaled level, then × gain.</p>
      ${fieldGrid(c, ["relief"], RELIEF_FIELDS)}`, { changed: RELIEF_FIELDS.some((f) => edited(c, ["relief", f.key])) })}
    <div class="sub-h"><h3>Relief types</h3><span class="hint">genLvlScale, one per biome lvlType</span>
      <button type="button" data-act="type-add" class="ico-btn" title="New relief type (a copy of Coli)">+ Type</button></div>
    ${types}`;
}

function biomeOptions(c: MapConf): { value: string; label: string }[] {
  return c.biomes.biomes.map((b) => ({ value: b.id, label: `${b.id} · ${b.name}` }));
}

function biomesTab(v: InspectorView): string {
  const c = v.conf;
  const opts = biomeOptions(c);
  const index = new Map(c.biomes.biomes.map((b, i) => [b.id, i]));
  const swatch = (id: string) => cssRgb(classColor(index.get(id) ?? 0));
  const matrix = `<p class="hint">Climate biome of a tile: row = temperature byte / 32, column = humidity byte / 32.
      Colours as on the Biome layer.</p>
    <div class="matrix">
      <span></span>${Array.from({ length: 8 }, (_, h) => `<span class="mx-h" title="Humidity ${h * 32}–${h * 32 + 31}">H${h}</span>`).join("")}
      ${
    c.biomes.matrix.map((row, t) =>
      `<span class="mx-h" title="Temperature ${t * 32}–${t * 32 + 31}">T${t}</span>${
        row.map((id, h) => select(c, ["biomes", "matrix", t, h], opts, "mx-cell", `background:${swatch(id)}`)).join("")
      }`
    ).join("")
  }
    </div>
    <div class="btn-row"><button type="button" data-act="reset" ${pathAttr(["biomes", "matrix"])}>Reset the matrix</button></div>`;
  const special = `<div class="fields">${
    SPECIAL_BIOMES.map((k) => {
      const p = ["biomes", "special", k];
      return `<div class="frow${changedCls(c, p)}" ${pathAttr(p)}><label title="${esc(SPECIAL_INFO[k])}">${k}</label>
        <div class="fctl"><span class="swatch" style="background:${swatch(c.biomes.special[k])}"></span>${select(c, p, opts)}${resetBtn(p)}</div>
        <p class="fhint">${esc(SPECIAL_INFO[k])}</p></div>`;
    }).join("")
  }</div>`;
  const types = Object.keys(c.relief.types).map((t) => ({ value: t }));
  const list = c.biomes.biomes.map((b, i) => {
    const p = ["biomes", "biomes", i];
    const used = c.items.items.filter((it) => it.b.includes(b.id)).length;
    const inMatrix = c.biomes.matrix.some((r) => r.includes(b.id)) || Object.values(c.biomes.special).includes(b.id);
    return `<div class="biome${changedCls(c, p)}">
      <div class="biome-l1">
        <span class="swatch" style="background:${cssRgb(classColor(i))}" title="Colour on the Biome layer"></span>
        <span class="mono biome-id" title="Biome id (items and the matrix use it)">${esc(b.id)}</span>
        ${text(c, [...p, "name"], "text", "biome-name", "Name")}
        ${select(c, [...p, "lvlType"], types, "", "")}
        <span class="badge${inMatrix ? "" : " unused"}" title="Items in this biome">${used} it.</span>
        <button type="button" class="ico-btn danger" data-act="biome-del" data-i="${i}" ${inMatrix || used ? "disabled" : ""}
          title="${inMatrix || used ? "Used by the matrix, a special biome or items" : "Delete this biome"}">×</button>
      </div>
      <div class="biome-rgb">
        ${["R", "G", "B"].map((ch, k) => `<label title="${ch} = (expression of lvl, the level byte, and flore) & 0xFF">${ch} ${
      text(c, [...p, "rgb", k], "expr", "expr")
    }</label>`).join("")}
        <span class="ramp" style="background:${biomeRamp(b.rgb)}" title="Colour from level byte 0 to 255"></span>
      </div>
    </div>`;
  }).join("");
  return `
    ${section(v, "colour", "Tile colour", fieldGrid(c, ["biomes"], BIOME_FIELDS), { changed: BIOME_FIELDS.some((f) => edited(c, ["biomes", f.key])), openDefault: true })}
    ${section(v, "matrix", "Climate matrix", matrix, { changed: edited(c, ["biomes", "matrix"]), openDefault: true })}
    ${section(v, "special", "Special biomes", special, { changed: edited(c, ["biomes", "special"]) })}
    ${
    section(
      v,
      "biome-list",
      "Biomes",
      `<p class="hint">Colour expressions use <code>lvl</code> (level byte 0–255) and <code>flore</code>; the result is &amp; 0xFF.</p>
      <div class="biomes">${list}</div>
      <div class="btn-row"><button type="button" data-act="biome-add">+ Biome</button>
        <button type="button" data-act="reset" ${pathAttr(["biomes", "biomes"])}>Reset the list</button></div>`,
      { hint: `${c.biomes.biomes.length}`, changed: edited(c, ["biomes", "biomes"]), openDefault: true },
    )
  }`;
}

/** CSS gradient of a biome's colour over the level byte (shown next to its expressions). */
function biomeRamp(rgb: readonly string[]): string {
  try {
    const fn = new Function("lvl", "flore", `return [(${rgb[0]}) & 0xFF, (${rgb[1]}) & 0xFF, (${rgb[2]}) & 0xFF];`) as (l: number, f: number) => number[];
    return `linear-gradient(90deg, ${[0, 64, 128, 192, 255].map((l) => `${cssRgb(fn(l, 0))} ${Math.round(l / 2.55)}%`).join(", ")})`;
  } catch {
    return "var(--danger)";
  }
}

function itemsTab(v: InspectorView): string {
  const c = v.conf;
  const filter = v.itemFilter;
  const byBiome = new Map<string, number>();
  for (const it of c.items.items) for (const b of it.b) byBiome.set(b, (byBiome.get(b) ?? 0) + 1);
  const shown = c.items.items.map((it, i) => ({ it, i })).filter(({ it }) => !filter || it.b.includes(filter));
  const rows = shown.map(({ i }) => {
    const p = ["items", "items", i];
    const n = v.itemCounts?.get(i) ?? 0;
    return `<div class="item${changedCls(c, p)}">
      <div class="item-l1">
        <span class="mono muted">${i + 1}</span>
        ${text(c, [...p, "key"], "text", "item-key", "Item key (asset)")}
        <span class="badge item-count${n ? " used" : " unused"}" data-item="${i}" title="Tiles of the preview with this item">${n}</span>
        <button type="button" class="ico-btn danger" data-act="item-del" data-i="${i}" title="Remove this item">×</button>
      </div>
      <div class="item-l2">
        <label title="Biome ids, comma separated">b ${text(c, [...p, "b"], "ids", "ids")}</label>
        <label title="Level byte from (included)">lvl ${num(c, [...p, "l", 0], { min: -1e6, max: 1e6 })}</label>
        <label title="Level byte to (excluded)">– ${num(c, [...p, "l", 1], { min: -1e6, max: 1e6 })}</label>
        <label title="(flore × 1024 | 0) % mod == eq">mod ${num(c, [...p, "flore", "mod"], { min: 1, max: 1e6, int: true })}</label>
        <label title="(flore × 1024 | 0) % mod == eq">eq ${num(c, [...p, "flore", "eq"], { min: 0, max: 1e6, int: true })}</label>
        <label title="flore = rFlore × 255, from (included)">fl ${num(c, [...p, "flore", "min"], { min: -1e6, max: 1e6 })}</label>
        <label title="flore to (excluded)">– ${num(c, [...p, "flore", "max"], { min: -1e6, max: 1e6 })}</label>
        <label title="Colour filter of the sprite (not used by the generator)">filter ${text(c, [...p, "cFilter"], "text", "cfilter")}</label>
      </div>
    </div>`;
  }).join("");
  const options = [`<option value="">All biomes (${c.items.items.length})</option>`, ...c.biomes.biomes.map((b) =>
    `<option value="${esc(b.id)}"${b.id === filter ? " selected" : ""}>${esc(b.id)} · ${esc(b.name)} (${byBiome.get(b.id) ?? 0})</option>`
  )].join("");
  return `<div class="inspector-body items-tools">
      <p class="hint">A tile gets the first item of its biome whose rule matches, the items listed last first (like the game's FactoryBiomes).</p>
      <div class="field-row">
        <label class="field">Show <select id="itemFilter">${options}</select></label>
        <div class="btn-row"><button type="button" data-act="item-add" title="New item${filter ? " in this biome" : ""}">+ Item</button>
          <button type="button" data-act="reset" ${pathAttr(["items", "items"])}>Reset all</button></div>
      </div>
    </div>
    <div class="items">${rows || `<p class="hint pad">No item.</p>`}</div>`;
}

function jsonTab(v: InspectorView): string {
  return `<div class="inspector-body insp-head">
    <div class="field-row">
      <label class="field">File <select id="jsonFile">${
    MAP_FILES.map((k) => `<option value="${k}"${k === v.jsonFile ? " selected" : ""}>${k}.json${v.dirty.includes(k) ? " •" : ""}</option>`).join("")
  }</select></label>
      <div class="btn-row"><button type="button" data-act="copy-json">Copy</button><button type="button" data-act="download-json">Download</button></div>
    </div>
    <pre id="jsonView" class="json"></pre>
  </div>`;
}

export function renderInspector(root: HTMLElement, v: InspectorView): void {
  const tabs = (Object.keys(TAB_LABEL) as InspectorTab[]).map((t) =>
    `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === v.tab}">${TAB_LABEL[t]}${
      t !== "json" && v.dirty.includes(t as MapFileKey) ? `<span class="dirty-dot" title="Unsaved changes"></span>` : ""
    }</button>`
  ).join("");
  const problems = v.problems.length
    ? `<div class="problems"><b>Fixed when read</b> (save to keep):<ul>${v.problems.slice(0, 30).map((p) => `<li>${esc(p)}</li>`).join("")}${
      v.problems.length > 30 ? `<li>… ${v.problems.length - 30} more</li>` : ""
    }</ul></div>`
    : "";
  let body = "";
  if (v.tab === "json") body = jsonTab(v);
  else {
    const file = v.tab as MapFileKey;
    const head = `<div class="panel-h"><h2>${file}.json</h2><p class="hint">IsoConf/generator-map/${esc(v.name)}/</p></div>
      <div class="inspector-body tab-head">
        <p class="hint">${esc(TAB_HINT[file])}</p>
        <div class="btn-row">
          <button type="button" data-act="reset-file" data-file="${file}" ${isDefaultAt(v.conf, [file]) ? "disabled" : ""}>Reset ${file} to the game's values</button>
        </div>
      </div>`;
    const render = { world: worldTab, noise: noiseTab, relief: reliefTab, biomes: biomesTab, items: itemsTab }[file];
    body = head + render(v);
  }
  root.innerHTML = `<div class="tabs" role="tablist">${tabs}</div>${problems ? `<div class="inspector-body insp-head">${problems}</div>` : ""}${body}`;
}

/** After an edit by typing: the changed marks of every control and row, the tab dots. */
export function refreshMarks(root: HTMLElement, conf: MapConf, dirty: MapFileKey[]): void {
  root.querySelectorAll<HTMLElement>("[data-path]").forEach((el) => {
    if (el.classList.contains("reset") || el.tagName === "BUTTON") return;
    const path = JSON.parse(el.dataset.path!) as Path;
    el.classList.toggle("is-changed", !isDefaultAt(conf, path));
  });
  root.querySelectorAll<HTMLElement>(".tabs [data-tab]").forEach((b) => {
    const t = b.dataset.tab as MapFileKey;
    const has = b.querySelector(".dirty-dot");
    if (dirty.includes(t) && !has) b.insertAdjacentHTML("beforeend", `<span class="dirty-dot" title="Unsaved changes"></span>`);
    else if (!dirty.includes(t)) has?.remove();
  });
}

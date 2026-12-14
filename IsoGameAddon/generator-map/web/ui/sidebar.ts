/// <reference lib="dom" />
/**
 * Left column: the config folders, the preview area (centre, map size,
 * pixel size), the tile under the pointer through every step, the legend of
 * the shown layer, and the stats of the loaded blocks.
 */
import { esc } from "../../../lib/web/dom.ts";
import { countClasses, fieldRange, type LayerDef } from "../../../lib/engine/generator/map/layers.ts";
import { isDirty, type LoadedMap } from "../../../lib/engine/generator/map/model.ts";
import { type MapConf, type MapRegion, PEAK_TYPES, type PreviewArea, pixelStep } from "../types.ts";
import { classColor, cssRamp, cssRgb, itemColor, LAND_CSS, levelRange, peakColor, SEA_CSS } from "./paint.ts";

export function renderConfigList(root: HTMLElement, configs: Map<string, LoadedMap>, current: string): void {
  root.innerHTML = [...configs.entries()].map(([name, c]) => {
    const dirty = isDirty(c);
    return `<button type="button" class="menu-item${name === current ? " is-active" : ""}" data-name="${esc(name)}"
        title="${esc(c.conf.world.description || name)}">
      <span class="name">${esc(name)}</span>
      ${c.problems.length ? `<span class="badge partial" title="${esc(c.problems.slice(0, 20).join("\n"))}">fixed</span>` : ""}
      ${dirty ? `<span class="dirty-dot" title="Unsaved changes"></span>` : ""}
    </button>`;
  }).join("") || `<p class="hint">No config.</p>`;
}

/** "Map size": samples per side of the area loaded around the centre of the screen. */
export const PREVIEW_SIZES = [256, 384, 512, 768, 1024];
/** Pixel sizes the wheel and the − / + buttons go through. */
export const PIXEL_STEPS = [-64, -32, -16, -8, -4, -2, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32];

export function renderPreview(root: HTMLElement, area: PreviewArea): void {
  root.innerHTML = `
    <div class="field-row">
      <label class="field" title="World tile at the centre of the map">x <input type="number" id="p-x" data-p="x" step="1"></label>
      <label class="field" title="World tile at the centre of the map">y <input type="number" id="p-y" data-p="y" step="1"></label>
    </div>
    <div class="field-row">
      <label class="field" title="Samples per side of the area loaded around the centre of the screen (block by block, nearest first)">Map size <select id="p-size" data-p="size">${
    PREVIEW_SIZES.map((s) => `<option value="${s}"${s === area.size ? " selected" : ""}>${s}</option>`).join("")
  }</select></label>
    </div>
    <div class="field-row">
      <label class="field" title="n &gt; 0: one tile is n pixels. n &lt; 0: one pixel is |n| tiles (one sample every |n| tiles: overview, levels not smoothed). The wheel changes it.">Pixel size
        <input type="number" id="p-pixel" data-p="pixel" step="1" min="-256" max="64"></label>
    </div>
    <div class="btn-row move-row">
      <div class="move-pad" title="Move by half the loaded area">
        <button type="button" data-act="move" data-dx="-1" data-dy="0">←</button>
        <button type="button" data-act="move" data-dx="0" data-dy="-1">↑</button>
        <button type="button" data-act="move" data-dx="0" data-dy="1">↓</button>
        <button type="button" data-act="move" data-dx="1" data-dy="0">→</button>
      </div>
      <button type="button" data-act="centre" title="Centre the map on world tile (0, 0)">Centre 0, 0</button>
    </div>
    <p class="hint" id="p-hint"></p>`;
  syncPreview(root, area);
}

/** Puts the area in the fields (not the one being typed in) and the hint. */
export function syncPreview(root: HTMLElement, area: PreviewArea): void {
  const set = (id: string, v: number) => {
    const el = root.querySelector<HTMLInputElement>(`#${id}`);
    if (el && document.activeElement !== el) el.value = String(v);
  };
  set("p-x", Math.round(area.x));
  set("p-y", Math.round(area.y));
  set("p-pixel", area.pixel);
  const step = pixelStep(area.pixel);
  const span = area.size * step;
  const hint = root.querySelector("#p-hint");
  if (hint) {
    hint.textContent = `${area.pixel >= 1 ? `1 tile = ${Math.max(1, area.pixel)} px` : `1 px = ${step} tiles`}. ` +
      `Loads ${span} × ${span} tiles around the centre.` +
      (step > 1 ? ` Overview: one sample every ${step} tiles, levels not smoothed.` : " Click a tile to pin it.");
  }
}

const n3 = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(3));
const n1 = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** Every value of a sample, by step. */
export function renderTile(root: HTMLElement, r: MapRegion | null, conf: MapConf | null, at: { x: number; y: number } | null, pinned: boolean): void {
  if (!r || !conf || !at) {
    root.innerHTML = `<p class="hint">Point at the map to see a tile through every step; click to pin it.</p>`;
    return;
  }
  const i = at.y * r.size + at.x;
  const f = r.fields;
  const wx = r.x + at.x * r.step, wy = r.y + at.y * r.step;
  const cs = conf.world.chunkSize;
  const b = conf.biomes.biomes;
  const swatch = (c: readonly number[]) => `<span class="swatch sm" style="background:${cssRgb(c)}"></span>`;
  const rgbAt = (a: Uint8Array) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  const it = r.item[i];
  const t = f.fTemp[i] >> 5, h = f.fHydro[i] >> 5;
  const row = (k: string, v: string, title = "") => `<dt${title ? ` title="${esc(title)}"` : ""}>${k}</dt><dd>${v}</dd>`;
  root.innerHTML = `
    <div class="tile-h"><b class="mono">(${wx}, ${wy})</b><span class="hint">chunk ${Math.floor(wx / cs)}, ${Math.floor(wy / cs)}${pinned ? " · pinned" : ""}</span>
      ${pinned ? `<button type="button" class="ico-btn" data-act="unpin" title="Follow the pointer again">×</button>` : ""}</div>
    <p class="sec">Noise</p>
    <dl class="stats">
      ${row("height", n3(f.rLvl[i]), "rLvl")}${row("detail", n3(f.rLvl2[i]), "rLvl2")}${row("peak", n3(f.rPeak[i]), "rPeak")}
      ${row("erosion", n3(f.rErosion[i]), "rErosion")}${row("temp.", n3(f.rTemp[i]), "rTemp")}${row("humidity", n3(f.rHydro[i]), "rHydro")}
      ${row("flora", n3(f.rFlore[i]), "rFlore")}${row("density", n3(f.rDensity[i]), "rDensity")}
    </dl>
    <p class="sec">Relief</p>
    <dl class="stats">
      ${row("level byte", `${f.fLvl[i]}${f.fLvl[i] < conf.world.waterLvl ? " · sea" : f.fLvl[i] > conf.world.mountLvl ? " · mountain" : ""}`, "fLvl")}
      ${row("local peak", n3(f.peakLocal[i]))}
      ${row("peak", r.peakType[i] ? `${PEAK_TYPES[r.peakType[i]]} ${n1(f.peakValue[i])}` : "—", "peakType, peakValue")}
      ${row("curve", n1(f.genLvl[i]), "genLvl")}${row("scaled", n1(f.genLvl2[i]), "genLvl2")}
      ${row("level", `<b>${n1(f.lvl[i])}</b>${r.step > 1 ? " (not smoothed)" : ""}`, "tile.lvl")}
    </dl>
    <p class="sec">Biome</p>
    <dl class="stats">
      ${row("climate", `T${t} H${h} · ${esc(b[r.climate[i]]?.name ?? "?")}`, `temperature ${f.fTemp[i]}, humidity ${f.fHydro[i]}`)}
      ${row("biome", `${swatch(classColor(r.biome[i]))}${esc(b[r.biome[i]]?.name ?? "?")} <span class="muted">${esc(b[r.biome[i]]?.lvlType ?? "")}</span>`)}
      ${row("colour", `${swatch(rgbAt(r.biomeRgb))}${swatch(rgbAt(r.rgb))} <span class="muted">${rgbAt(r.rgb).join(", ")}</span>`, "biome colour, tile colour")}
      ${row("item", it < 0 ? "—" : `${swatch(itemColor(conf.items.items[it].key))}<span class="mono">${esc(conf.items.items[it].key)}</span> #${it + 1}`)}
    </dl>`;
}

/** Legend of the shown layer, with the share of each class in the region. */
export function renderLegend(root: HTMLElement, r: MapRegion | null, conf: MapConf | null, layer: LayerDef): void {
  if (!r || !conf) {
    root.innerHTML = `<p class="hint">…</p>`;
    return;
  }
  const total = r.item.length;
  const pct = (n: number) => `${((n / total) * 100).toFixed(n / total < 0.1 ? 1 : 0)}%`;
  const bar = (css: string, lo: string, hi: string) =>
    `<div class="lg-bar" style="background:${css}"></div><div class="lg-ends mono"><span>${lo}</span><span>${hi}</span></div>`;
  const classes = (entries: { color: readonly number[]; label: string; n: number }[], limit = 14) => {
    const sorted = entries.filter((e) => e.n > 0).sort((a, b) => b.n - a.n);
    return `<ul class="lg-list">${
      sorted.slice(0, limit).map((e) =>
        `<li><span class="swatch sm" style="background:${cssRgb(e.color)}"></span><span class="name">${esc(e.label)}</span><span class="mono muted">${
          pct(e.n)
        }</span></li>`
      ).join("")
    }${sorted.length > limit ? `<li class="muted">… ${sorted.length - limit} more</li>` : ""}</ul>`;
  };
  const biomeClasses = (values: Uint8Array) => {
    const counts = countClasses(values);
    return classes(conf.biomes.biomes.map((b, i) => ({ color: classColor(i), label: `${b.name} (${b.id})`, n: counts.get(i) ?? 0 })));
  };
  let html = `<p class="hint">${esc(layer.hint)}</p>`;
  switch (layer.kind) {
    case "unit": {
      const [lo, hi] = fieldRange(r, layer.field!);
      html += bar(cssRamp(), "0", "1") + `<p class="hint mono">here ${lo.toFixed(3)} … ${hi.toFixed(3)}</p>`;
      break;
    }
    case "byte":
      html += bar(cssRamp(), "0", "255");
      break;
    case "bands": {
      const w = conf.world.waterLvl, m = conf.world.mountLvl;
      let sea = 0, mount = 0;
      for (const v of r.fields.fLvl) v < w ? sea++ : v > m ? mount++ : 0;
      html += bar(SEA_CSS, "0", String(w)) + bar(LAND_CSS, String(w), "255") +
        `<p class="hint">White lines: water level ${w}, mountain level ${m}. Sea ${pct(sea)}, mountain ${pct(mount)}.</p>`;
      break;
    }
    case "level": {
      const lr = levelRange(r, conf, layer.field as "genLvl" | "genLvl2" | "lvl");
      html += `<p class="sec">Sea</p>${bar(SEA_CSS, n1(lr.sea[0]), n1(lr.sea[1]))}<p class="sec">Land</p>${bar(LAND_CSS, n1(lr.land[0]), n1(lr.land[1]))}`;
      break;
    }
    case "signed": {
      const [lo, hi] = fieldRange(r, layer.field!);
      html += bar("linear-gradient(90deg, rgb(80,160,255), rgb(40,40,44) 50%, rgb(255,180,70))", n1(lo), n1(hi));
      break;
    }
    case "peak": {
      const counts = countClasses(r.peakType);
      html += classes(PEAK_TYPES.map((t, i) => ({ color: peakColor(i), label: t || "none", n: counts.get(i) ?? 0 })));
      break;
    }
    case "biome":
      html += biomeClasses(layer.key === "climate" ? r.climate : r.biome);
      break;
    case "item": {
      const counts = countClasses(r.item, 0);
      const byKey = new Map<string, number>();
      for (const [ii, n] of counts) if (ii >= 0) byKey.set(conf.items.items[ii].key, (byKey.get(conf.items.items[ii].key) ?? 0) + n);
      html += `<p class="hint">${pct(total - (counts.get(-1) ?? 0))} of the tiles have an item.</p>` +
        classes([...byKey].map(([k, n]) => ({ color: itemColor(k), label: k, n })));
      break;
    }
    default:
      html += biomeClasses(r.biome);
  }
  root.innerHTML = html;
}

/** Where the loading is: blocks shown and still to load, time per block. */
export interface LoadInfo {
  blocks: number;
  loading: number;
  /** Mean generation time of a block. */
  ms: number;
}

/** Stats of the loaded blocks (r: every loaded block put together). */
export function renderStats(root: HTMLElement, r: MapRegion | null, conf: MapConf | null, error: string, info?: LoadInfo): void {
  const loading = info?.loading ? `<p class="hint">Loading ${info.loading} block${info.loading === 1 ? "" : "s"}…</p>` : "";
  if (error) {
    root.innerHTML = `<p class="warn-line">${esc(error)}</p>${loading}`;
    return;
  }
  if (!r || !conf || !r.item.length) {
    root.innerHTML = loading || `<p class="hint">Generating…</p>`;
    return;
  }
  const total = r.item.length;
  let sea = 0, items = 0;
  for (let i = 0; i < total; i++) {
    if (r.fields.fLvl[i] < conf.world.waterLvl) sea++;
    if (r.item[i] >= 0) items++;
  }
  const [lo, hi] = fieldRange(r, "lvl");
  const biomes = new Set(r.biome).size;
  root.innerHTML = `<dl class="stats">
    <dt>Blocks</dt><dd>${info?.blocks ?? 1} <span class="muted">(${r.size} × ${r.size} samples)</span></dd>
    <dt>Samples</dt><dd>${total}${r.step > 1 ? ` · 1 per ${r.step} tiles` : ""}</dd>
    <dt>Sea</dt><dd>${((sea / total) * 100).toFixed(1)}%</dd>
    <dt>Biomes</dt><dd>${biomes}</dd>
    <dt>Items</dt><dd>${items} (${((items / total) * 100).toFixed(1)}%)</dd>
    <dt>Levels</dt><dd>${lo.toFixed(1)} … ${hi.toFixed(1)}</dd>
    <dt>Time</dt><dd>${(info?.ms ?? r.ms).toFixed(0)} ms / block</dd>
  </dl>${loading}`;
}

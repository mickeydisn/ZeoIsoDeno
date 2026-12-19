/// <reference lib="dom" />
/**
 * Right column: one tab per config file (one step of the terrain), every
 * value of the step editable. Controls carry their path in the config
 * (data-path) and how to read them (data-kind); app.ts handles every edit
 * with one listener. Rendered when a tab opens or a button changes the
 * structure; typing updates only the marks, so focus and cursor stay.
 */
import { esc } from "../../../../libs/web/dom.ts";
import {
  BIOME_FIELDS,
  CURVE_FIELDS,
  type MapField,
  NOISE_INFO,
  PEAK_FIELDS,
  RELIEF_FIELDS,
  SPECIAL_INFO,
  WORLD_FIELDS,
} from "@iso-engine/generator/map/conf.ts";
import {
  defaultAt,
  getIn,
  isDefaultAt,
  type Path,
} from "@iso-engine/generator/map/model.ts";
import {
  FOLDS,
  MAP_FILES,
  type MapConf,
  type MapFileKey,
  NOISE_KEYS,
  SPECIAL_BIOMES,
} from "../types.ts";
import type { InspectorTab } from "../types.ts";
import { classColor, cssRgb } from "@iso-engine/generator/map/paint.ts";
import {
  reliefGraphSvg,
  type ReliefGraphView,
  typeColor,
} from "./reliefGraph.ts";
import {
  FIELD_PATH,
  groupItems,
  groupValue,
  type ItemField,
  type ItemGroup,
} from "./itemGroups.ts";
import {
  type AssetCell,
  isItemMod,
  ITEM_MODS,
  type ItemRule,
  itemRule,
  type LvlZone,
  overlaps,
  rulesOverlap,
} from "@iso-engine/generator/map/items.ts";
import { itemColor, itemGraphSvg } from "./itemGraph.ts";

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
  /** Biome id shown in the Items tab, "" = none chosen (no item shown). */
  itemFilter: string;
  /** Items tab: the selected row (items.items index of its first entry, -1 = none). */
  itemSel: number;
  /** Items tab: level zone shown by the placement graph. */
  itemZone: LvlZone;
  /** Asset Manager assets with an NE picture, by label. */
  assets: Map<string, AssetCell>;
  /** The asset tree of the selected item is open; its search text. */
  assetPick: boolean;
  assetQuery: string;
  /** Biome id edited in the Biomes tab (the first one when unknown). */
  biome: string;
  jsonFile: MapFileKey;
  /** Relief tab: the graph's selected type and point, the map's byte counts, the pinned tile. */
  relief: Omit<ReliefGraphView, "conf">;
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
const changedCls = (
  conf: MapConf,
  path: Path,
) => (isDefaultAt(conf, path) ? "" : " is-changed");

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
    ? `${o.max ? ` min="${1 / o.max}"` : ""}${
      o.min ? ` max="${1 / o.min}"` : ""
    }`
    : `${o.min !== undefined ? ` min="${o.min}"` : ""}${
      o.max !== undefined ? ` max="${o.max}"` : ""
    }`;
  const data = `${o.min !== undefined ? ` data-min="${o.min}"` : ""}${
    o.max !== undefined ? ` data-max="${o.max}"` : ""
  }`;
  const input = `<input type="number" step="${
    o.int ? "1" : "any"
  }"${range}${data} class="fv num${o.cls ? " " + o.cls : ""}${
    changedCls(conf, path)
  }" ${pathAttr(path)}
    data-kind="${o.frac ? "inv" : o.int ? "int" : "num"}" value="${
    esc(String(shown))
  }"${title ? ` title="${esc(title)}"` : ""} autocomplete="off">`;
  return o.frac
    ? `<span class="frac" title="1 / denominator">1/${input}</span>`
    : input;
}

function text(
  conf: MapConf,
  path: Path,
  kind: "text" | "expr" | "ids" = "text",
  cls = "",
  title = "",
): string {
  const v = getIn(conf, path);
  const shown = kind === "ids" ? (v as string[]).join(", ") : String(v ?? "");
  return `<input type="text" class="fv ${cls}${changedCls(conf, path)}" ${
    pathAttr(path)
  } data-kind="${kind}" value="${esc(shown)}"
    spellcheck="false" autocomplete="off"${
    title ? ` title="${esc(title)}"` : ""
  }>`;
}

function select(
  conf: MapConf,
  path: Path,
  options: { value: string; label?: string }[],
  cls = "",
  style = "",
): string {
  const v = String(getIn(conf, path));
  return `<select class="fv ${cls}${changedCls(conf, path)}" ${
    pathAttr(path)
  } data-kind="select"${style ? ` style="${style}"` : ""}>${
    options.map((o) =>
      `<option value="${esc(o.value)}"${o.value === v ? " selected" : ""}>${
        esc(o.label ?? o.value)
      }</option>`
    ).join("")
  }</select>`;
}

const resetBtn = (path: Path, what = "this value") =>
  `<button type="button" class="reset ico-btn" data-act="reset" ${
    pathAttr(path)
  } title="Back to the game's value of ${esc(what)}">↺</button>`;

/** A spec field: label, control, reset, hint. */
function fieldRow(conf: MapConf, base: Path, f: MapField): string {
  const path = [...base, f.key];
  const ctl = f.kind === "text" ? text(conf, path) : num(conf, path, {
    min: f.min,
    max: f.max,
    int: f.kind === "int",
    frac: f.key === "noiseBase" || f.key === "waterGap",
  });
  return `<div class="frow${changedCls(conf, path)}" ${pathAttr(path)}>
    <label title="${esc(f.hint)}">${esc(f.label)}</label>
    <div class="fctl">${ctl}${resetBtn(path, f.label)}</div>
    <p class="help fhint">${esc(f.hint)}</p>
  </div>`;
}

const fieldGrid = (conf: MapConf, base: Path, specs: MapField[]) =>
  `<div class="fields">${
    specs.map((f) => fieldRow(conf, base, f)).join("")
  }</div>`;

function section(
  v: InspectorView,
  key: string,
  title: string,
  body: string,
  opts: { hint?: string; changed?: boolean; openDefault?: boolean } = {},
): string {
  const open = v.open.has(key) || (opts.openDefault && !v.open.has(`!${key}`));
  return `<details class="insp-sec disclose" data-open="${esc(key)}"${
    open ? " open" : ""
  }>
    <summary><h2>${esc(title)}</h2>${
    opts.changed
      ? `<span class="badge partial" title="Differs from the game's values">edited</span>`
      : ""
  }${opts.hint ? `<span class="hint">${esc(opts.hint)}</span>` : ""}</summary>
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
  world:
    "Seed, global scale, water and mountain levels, chunks and smoothing (the game's seed, noise scale and chunk smoothing).",
  noise:
    "The fractal noise layers of each tile: octaves, a big slow noise, a fold (the game's noise).",
  relief:
    "The level scale of each relief type (level byte → level), ridge and gain, peaks (the game's peaks, level curve and level scale).",
  biomes:
    "Climate matrix, special biomes, biome colours and relief types (data/biomes.ts, genRawBiome, genColor).",
  items:
    "Flora items: in which biomes, at which level byte, for which flora values (data/items.ts).",
};

function worldTab(v: InspectorView): string {
  const c = v.conf;
  return `<div class="inspector-body insp-head">
      <label class="field">Description
        <textarea class="fv" data-path="${
    esc(JSON.stringify(["world", "description"]))
  }" data-kind="text" rows="2"
          placeholder="What this map style is for">${
    esc(c.world.description)
  }</textarea>
      </label>
    </div>
    ${
    section(
      v,
      "world-noise",
      "Seed and scale",
      fieldGrid(c, ["world"], WORLD_FIELDS.slice(0, 5)),
      { openDefault: true },
    )
  }
    ${
    section(
      v,
      "world-levels",
      "Levels",
      fieldGrid(c, ["world"], WORLD_FIELDS.slice(5, 7)),
      { openDefault: true },
    )
  }
    ${
    section(
      v,
      "world-chunks",
      "Chunks and smoothing",
      fieldGrid(c, ["world"], WORLD_FIELDS.slice(7)),
      { openDefault: true },
    )
  }`;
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
        <td>${
        num(c, [...p, "a"], { min: -1e6, max: 1e6, title: "Amplitude" })
      }</td>
        <td>${
        num(c, [...p, "f"], {
          min: 0,
          max: 1e6,
          frac: true,
          title:
            "Frequency (× frequency scale) = 1 / period in tiles; 0 = flat.",
        })
      }</td>
        <td>${
        num(c, [...p, "t"], {
          min: -1e9,
          max: 1e9,
          title: "Offset added to x and y",
        })
      }</td>
        <td class="mono muted" title="Share of the layer">${
        sum ? Math.round((o.a / sum) * 100) : 0
      }%</td>
        <td><button type="button" class="ico-btn danger" data-act="oct-del" data-layer="${k}" data-i="${i}" title="Remove this octave (none left: a flat layer, 0.5)">×</button></td>
      </tr>`;
    }).join("");
    const bigPath = [...base, "big"];
    const big = l.big
      ? `<div class="big-row">
          <label title="Period of the big noise (frequency = frequency scale / period)">period ${
        num(c, [...bigPath, "period"], { min: 0.0001, max: 1e9 })
      }</label>
          <label title="Amplitude: (noise × 2 − 1) × a is added">a ${
        num(c, [...bigPath, "a"], { min: -100, max: 100 })
      }</label>
          <label title="Offset added to x and y">t ${
        num(c, [...bigPath, "t"], { min: -1e9, max: 1e9 })
      }</label>
        </div>`
      : "";
    const body = `<p class="hint">${
      esc(info.hint)
    } Field <code>${info.field}</code>.</p>
      <table class="octaves">
        <thead><tr><th></th><th>a</th><th title="Frequency = 1 / period">f</th><th>t</th><th>share</th><th></th></tr></thead>
        <tbody>${
      rows ||
      `<tr><td colspan="6" class="muted">No octave: flat, 0.5 (byte 128) everywhere.</td></tr>`
    }</tbody>
      </table>
      <div class="btn-row">
        <button type="button" data-act="oct-add" data-layer="${k}">+ Octave</button>
        <label class="check" title="A large, slow noise added after the octaves">
          <input type="checkbox" class="fv" ${
      pathAttr(bigPath)
    } data-kind="big" ${l.big ? "checked" : ""}> Big noise</label>
        <label class="inline-sel" title="After the octaves: abs = |(v − .5) × 2| (ridges), up = values under .5 mirrored">Fold
          ${
      select(c, [...base, "fold"], FOLDS.map((f) => ({ value: f })))
    }</label>
      </div>
      ${big}
      <div class="btn-row"><button type="button" data-act="reset" ${
      pathAttr(base)
    }>Reset ${esc(info.label)} to the game's</button></div>`;
    return section(v, `noise-${k}`, info.label, body, {
      hint: info.field,
      changed: edited(c, base),
    });
  }).join("");
}

const READ_HINT = "Point at the graph: the level at that byte.";

function reliefTab(v: InspectorView): string {
  const c = v.conf;
  const types = Object.keys(c.relief.types);
  const t = v.relief.type;
  const users = (name: string) =>
    c.biomes.biomes.filter((b) => b.lvlType === name).map((b) => b.name);
  const chips = types.map((name) => {
    const n = users(name).length;
    return `<button type="button" class="rg-chip${name === t ? " is-sel" : ""}${
      edited(c, ["relief", "types", name]) ? " is-changed" : ""
    }"
      data-act="type-sel" data-type="${esc(name)}" title="${
      esc(n ? `Used by ${users(name).join(", ")}` : "Used by no biome")
    }">
      <i style="background:${typeColor(c, name)}"></i>${
      esc(name)
    }<span class="muted">${n}</span></button>`;
  }).join("");

  const base = ["relief", "types", t];
  const pts = c.relief.types[t] ?? [];
  const distinct = new Set(pts.map((p) => p.byte)).size;
  const rows = pts.map((p, i) => {
    const pp = [...base, i];
    const last = distinct <= 2 &&
      pts.filter((q) => q.byte === p.byte).length === 1;
    return `<tr class="${i === v.relief.point ? "is-sel" : ""}" data-pt="${i}">
      <td class="mono muted">${i + 1}</td>
      <td>${
      num(c, [...pp, "byte"], {
        min: -1e4,
        max: 1e4,
        title: "Level byte (fLvl). Over 255: only shapes the end of the line.",
      })
    }</td>
      <td>${
      num(c, [...pp, "lvl"], {
        min: -1e6,
        max: 1e6,
        title: "Tile level at this byte",
      })
    }</td>
      <td><label class="check" title="Pinned: the tiles of this very byte get this exact level (not the line)">
        <input type="checkbox" class="fv" ${
      pathAttr([...pp, "pin"])
    } data-kind="bool" ${p.pin ? "checked" : ""}> pin</label></td>
      <td><button type="button" class="ico-btn danger" data-act="pt-del" data-i="${i}" ${
      last ? "disabled" : ""
    } title="Delete this point">×</button></td>
    </tr>`;
  }).join("");
  const used = users(t);

  const scale =
    `<p class="hint">Each relief type turns the level byte of a tile (0–255, from the level noise) into its real level.
      A biome uses the type set in the Biomes tab. Ridge and gain come after.</p>
    <div class="rg-chips">${chips}
      <button type="button" data-act="type-add" class="ico-btn" title="New relief type (a copy of the selected one)">+ Type</button>
      <label class="check rg-land" title="Show only the land bytes, from the water level to the mountain level (World tab). Off: 0–255.">
        <input type="checkbox" id="reliefLand" ${
      v.relief.land ? "checked" : ""
    }> Land only</label></div>
    <div class="rg-box" id="reliefGraph">${
      reliefGraphSvg({ conf: c, ...v.relief })
    }</div>
    <div class="rg-read" data-hint="${esc(READ_HINT)}">${esc(READ_HINT)}</div>
    <p class="hint rg-help"><b>Drag</b> a point · <b>double-click</b> to add one, or on a point to pin it ·
      <b>right-click</b> a point to delete it. Squares are pinned points.</p>
    <div class="sub-h rg-type-h"><h3 style="color:${typeColor(c, t)}">${
      esc(t)
    }</h3>
      <span class="hint">${
      used.length ? `Used by ${esc(used.join(", "))}` : "Used by no biome"
    }</span></div>
    <table class="points">
      <thead><tr><th></th><th>byte</th><th>level</th><th></th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="btn-row">
      <button type="button" data-act="pt-add" title="A point in the middle of the longest line">+ Point</button>
      <button type="button" data-act="reset" ${pathAttr(base)} ${
      defaultAt(base) === undefined
        ? 'disabled title="Not a type of the game"'
        : ""
    }>Reset ${esc(t)}</button>
      <button type="button" class="danger" data-act="type-del" data-type="${
      esc(t)
    }" ${used.length || types.length < 2 ? "disabled" : ""}
        title="${
      used.length ? "Used by a biome" : "Delete this relief type"
    }">Delete ${esc(t)}</button>
    </div>`;

  return `
    ${
    section(v, "scale", "Level scale", scale, {
      changed: edited(c, ["relief", "types"]),
      openDefault: true,
      hint: "genLvlScale",
    })
  }
    ${
    section(
      v,
      "ridge",
      "Ridge and gain",
      `<p class="hint">Detail noise folded (0 on its mean, .5 at its ends), added to the scaled level, then × gain.</p>
      ${fieldGrid(c, ["relief"], RELIEF_FIELDS)}`,
      { changed: RELIEF_FIELDS.some((f) => edited(c, ["relief", f.key])) },
    )
  }
    ${
    section(
      v,
      "peak",
      "Peaks",
      `<p class="hint">Local peak = (1 − erosion) × peak. River, talus or hill; the value is added to genLvl (and makes river biomes).</p>
      ${fieldGrid(c, ["relief", "peak"], PEAK_FIELDS)}`,
      { changed: edited(c, ["relief", "peak"]) },
    )
  }
    ${
    section(
      v,
      "curve",
      "Level curve (genLvl)",
      `<p class="hint">genLvl: a first level kept by the game (water and peaks), not the map's level.</p>
      ${fieldGrid(c, ["relief", "curve"], CURVE_FIELDS)}`,
      { changed: edited(c, ["relief", "curve"]) },
    )
  }`;
}

function biomeOptions(c: MapConf): { value: string; label: string }[] {
  return c.biomes.biomes.map((b) => ({
    value: b.id,
    label: `${b.id} · ${b.name}`,
  }));
}

function biomesTab(v: InspectorView): string {
  const c = v.conf;
  const opts = biomeOptions(c);
  const index = new Map(c.biomes.biomes.map((b, i) => [b.id, i]));
  const swatch = (id: string) => cssRgb(classColor(index.get(id) ?? 0));
  const matrix =
    `<p class="hint">Climate biome of a tile: row = temperature byte / 32, column = humidity byte / 32.
      Colours as on the Biome layer.</p>
    <div class="matrix">
      <span></span>${
      Array.from({ length: 8 }, (_, h) =>
        `<span class="mx-h" title="Humidity ${h * 32}–${
          h * 32 + 31
        }">H${h}</span>`).join("")
    }
      ${
      c.biomes.matrix.map((row, t) =>
        `<span class="mx-h" title="Temperature ${t * 32}–${
          t * 32 + 31
        }">T${t}</span>${
          row.map((id, h) =>
            select(
              c,
              ["biomes", "matrix", t, h],
              opts,
              "mx-cell",
              `background:${swatch(id)}`,
            )
          ).join("")
        }`
      ).join("")
    }
    </div>
    <div class="btn-row"><button type="button" data-act="reset" ${
      pathAttr(["biomes", "matrix"])
    }>Reset the matrix</button></div>`;
  const special = `<div class="fields">${
    SPECIAL_BIOMES.map((k) => {
      const p = ["biomes", "special", k];
      return `<div class="frow${changedCls(c, p)}" ${
        pathAttr(p)
      }><label title="${esc(SPECIAL_INFO[k])}">${k}</label>
        <div class="fctl"><span class="swatch" style="background:${
        swatch(c.biomes.special[k])
      }"></span>${select(c, p, opts)}${resetBtn(p)}</div>
        <p class="help fhint">${esc(SPECIAL_INFO[k])}</p></div>`;
    }).join("")
  }</div>`;
  return `
    ${
    section(
      v,
      "colour",
      "Tile colour",
      fieldGrid(c, ["biomes"], BIOME_FIELDS),
      {
        changed: BIOME_FIELDS.some((f) => edited(c, ["biomes", f.key])),
        openDefault: true,
      },
    )
  }
    ${
    section(v, "matrix", "Climate matrix", matrix, {
      changed: edited(c, ["biomes", "matrix"]),
      openDefault: true,
    })
  }
    ${
    section(v, "special", "Special biomes", special, {
      changed: edited(c, ["biomes", "special"]),
    })
  }
    ${
    section(v, "biome-list", "Biomes", biomeEditor(v), {
      hint: `${c.biomes.biomes.length}`,
      changed: edited(c, ["biomes", "biomes"]),
      openDefault: true,
    })
  }`;
}

/** Index of the biome shown in the Biomes section: the chosen id, else the first. */
export function biomeIndex(c: MapConf, id: string): number {
  return Math.max(0, c.biomes.biomes.findIndex((b) => b.id === id));
}

/** Biomes section: a selector of every biome, then the fields of the chosen one. */
function biomeEditor(v: InspectorView): string {
  const c = v.conf, list = c.biomes.biomes;
  const tools = `<div class="btn-row">
      <button type="button" data-act="biome-add">+ Biome</button>
      <button type="button" data-act="reset" ${
    pathAttr(["biomes", "biomes"])
  } ${edited(c, ["biomes", "biomes"]) ? "" : "disabled"}>Reset the list</button>
    </div>`;
  if (!list.length) return `<p class="hint">No biome.</p>${tools}`;
  const i = biomeIndex(c, v.biome), b = list[i], p = ["biomes", "biomes", i];
  const options = list.map((x, j) =>
    `<option value="${esc(x.id)}"${j === i ? " selected" : ""}>${esc(x.id)} · ${
      esc(x.name)
    }${isDefaultAt(c, ["biomes", "biomes", j]) ? "" : " •"}</option>`
  ).join("");
  const picker = `<div class="bm-pick">
      <span class="swatch" style="background:${
    cssRgb(classColor(i))
  }" title="Colour on the Biome layer"></span>
      <select id="biomeSel" title="Biome to edit (• = differs from the game's)">${options}</select>
      <button type="button" class="ico-btn" data-act="biome-step" data-d="-1" ${
    i ? "" : "disabled"
  } title="Previous biome">‹</button>
      <button type="button" class="ico-btn" data-act="biome-step" data-d="1" ${
    i < list.length - 1 ? "" : "disabled"
  } title="Next biome">›</button>
      <span class="count">${i + 1} / ${list.length}</span>
    </div>`;

  // Where the biome is used: the delete button needs none of these.
  const cells = c.biomes.matrix.flat().filter((id) => id === b.id).length;
  const roles = SPECIAL_BIOMES.filter((k) => c.biomes.special[k] === b.id);
  const items = groupItems(c.items.items, b.id).length;
  const usedBy = [
    cells && `${cells} matrix cell${cells > 1 ? "s" : ""}`,
    roles.length && `special ${roles.join(", ")}`,
  ].filter(Boolean).join(" · ");
  const busy = cells > 0 || roles.length > 0 || items > 0;

  const row = (label: string, hint: string, path: Path, ctl: string) =>
    `<div class="frow${changedCls(c, path)}" ${pathAttr(path)}><label title="${
      esc(hint)
    }">${label}</label>
      <div class="fctl">${ctl}${resetBtn(path, label)}</div><p class="help fhint">${
      esc(hint)
    }</p></div>`;
  const types = Object.keys(c.relief.types).map((t) => ({ value: t }));
  const exprHint = (ch: string) =>
    `${ch} = (expression of lvl, the level byte 0–255, and flore) & 0xFF`;
  const game =
    (defaultAt(["biomes", "biomes", i]) as { id?: string } | undefined)?.id ===
      b.id;

  const fields = `<div class="fields bm-fields">
      <div class="frow"><label title="Biome id: the matrix, special biomes and items use it. Fixed once made.">Id</label>
        <div class="fctl"><span class="mono">${esc(b.id)}</span></div></div>
      ${
    row(
      "Name",
      "Shown in the menus and the tile info.",
      [...p, "name"],
      text(c, [...p, "name"]),
    )
  }
      ${
    row(
      "Relief type",
      "How the level byte becomes the tile level (Relief tab).",
      [...p, "lvlType"],
      `${
        select(c, [...p, "lvlType"], types)
      }<button type="button" class="ico-btn" data-act="type-sel" data-type="${
        esc(b.lvlType)
      }" data-goto="relief" title="Open ${
        esc(b.lvlType)
      } in the Relief tab">→</button>`,
    )
  }
      ${
    ["Red", "Green", "Blue"].map((ch, k) =>
      row(
        ch,
        exprHint(ch),
        [...p, "rgb", k],
        text(c, [...p, "rgb", k], "expr", "expr"),
      )
    ).join("")
  }
    </div>
    <div class="bm-ramp">
      <span class="ramp" style="background:${
    biomeRamp(b.rgb)
  }" title="Colour from level byte 0 to 255 (flore 0)"></span>
      <div class="lg-ends"><span>lvl 0</span><span>128</span><span>255</span></div>
    </div>
    <p class="hint">Expressions use <code>lvl</code> (level byte 0–255) and <code>flore</code>; the result is &amp; 0xFF.</p>`;

  const use = `<dl class="stats bm-use">
      <dt>Climate</dt><dd>${
    usedBy
      ? esc(usedBy)
      : `<span class="muted">not in the matrix nor special</span>`
  }</dd>
      <dt>Items</dt><dd>${items} <button type="button" class="ico-btn" data-act="biome-items" data-id="${
    esc(b.id)
  }" title="Show its items in the Items tab">Items →</button></dd>
    </dl>`;

  const actions = `<div class="btn-row">
      <button type="button" data-act="reset" ${pathAttr(p)} ${
    game && edited(c, p) ? "" : "disabled"
  }
        title="${
    game ? "Back to the game's values of this biome" : "Not a biome of the game"
  }">Reset ${esc(b.name)}</button>
      <button type="button" class="danger" data-act="biome-del" data-i="${i}" ${
    busy ? "disabled" : ""
  }
        title="${
    busy ? "Used by the matrix, a special biome or items" : "Delete this biome"
  }">Delete</button>
    </div>`;

  return `${picker}${fields}${use}${actions}<div class="bm-sep"></div>${tools}`;
}

/** CSS gradient of a biome's colour over the level byte (shown next to its expressions). */
function biomeRamp(rgb: readonly string[]): string {
  try {
    const fn = new Function(
      "lvl",
      "flore",
      `return [(${rgb[0]}) & 0xFF, (${rgb[1]}) & 0xFF, (${rgb[2]}) & 0xFF];`,
    ) as (l: number, f: number) => number[];
    return `linear-gradient(90deg, ${
      [0, 64, 128, 192, 255].map((l) =>
        `${cssRgb(fn(l, 0))} ${Math.round(l / 2.55)}%`
      ).join(", ")
    })`;
  } catch {
    return "var(--danger)";
  }
}

/** An input of an item row: edits the field on every entry of the row (data-g, data-f). */
function itemInput(
  c: MapConf,
  g: ItemGroup,
  f: ItemField,
  o: NumOpts & { text?: boolean } = {},
): string {
  const items = c.items.items;
  const paths = Array.from(
    { length: g.size },
    (_, d) => ["items", "items", g.start + d, ...FIELD_PATH[f]],
  );
  const changed = paths.some((p) => !isDefaultAt(c, p)) ? " is-changed" : "";
  const v = groupValue(items, g, f);
  const common = `data-g="${g.start}" data-f="${f}" data-gpaths="${
    esc(JSON.stringify(paths))
  }"${o.title ? ` title="${esc(o.title)}"` : ""} autocomplete="off"`;
  if (o.text) {
    return `<input type="text" class="gv ${
      o.cls ?? ""
    }${changed}" data-kind="text" value="${
      esc(String(v))
    }" spellcheck="false" ${common}>`;
  }
  return `<input type="number" step="${
    o.int ? "1" : "any"
  }" class="gv num${changed}" data-kind="${o.int ? "int" : "num"}" value="${
    esc(String(v))
  }"${o.min !== undefined ? ` min="${o.min}" data-min="${o.min}"` : ""}${
    o.max !== undefined ? ` max="${o.max}" data-max="${o.max}"` : ""
  } ${common}>`;
}

/** Rows of the chosen biome, with their rule and the rows each one overlaps. */
export function biomeItems(c: MapConf, biome: string) {
  const items = c.items.items;
  const groups = biome ? groupItems(items, biome) : [];
  const rules = groups.map((g) => itemRule(items, g.start, g.size));
  return { groups, rules, clash: overlaps(rules) };
}

const pic = (asset: string, filter: string, w: number, h: number, cls = "") =>
  `<canvas class="pic ${cls}" width="${w}" height="${h}" data-asset="${
    esc(asset)
  }" data-filter="${esc(filter)}"></canvas>`;

function itemsTab(v: InspectorView): string {
  const c = v.conf, items = c.items.items;
  const biome = c.biomes.biomes.some((b) => b.id === v.itemFilter)
    ? v.itemFilter
    : "";
  const options = [
    `<option value=""${biome ? "" : " selected"}>Choose a biome…</option>`,
    ...c.biomes.biomes.map((b) =>
      `<option value="${esc(b.id)}"${b.id === biome ? " selected" : ""}>${
        esc(b.id)
      } · ${esc(b.name)} (${groupItems(items, b.id).length})</option>`
    ),
  ].join("");
  const { groups, rules, clash } = biomeItems(c, biome);
  const sel = groups.findIndex((g) => g.start === v.itemSel);

  const problems = (n: number): string[] => {
    const g = groups[n], out: string[] = [];
    if (!v.assets.has(g.asset)) {
      out.push(`No asset "${g.asset}" in the Asset Manager`);
    }
    if (!isItemMod(g.mod)) {
      out.push(`mod ${g.mod} is not a power of 2 up to 256`);
    }
    if (clash[n].length) {
      out.push(
        `Same places as ${clash[n].map((j) => groups[j].asset).join(", ")}`,
      );
    }
    return out;
  };

  const tiles = groups.map((g, n) => {
    const idx = Array.from({ length: g.size }, (_, d) => g.start + d);
    const tiles = idx.reduce((s, i) => s + (v.itemCounts?.get(i) ?? 0), 0);
    const warn = problems(n);
    const filter = items[g.start].cFilter;
    return `<button type="button" class="it-tile${n === sel ? " is-sel" : ""}${
      warn.length ? " is-warn" : ""
    }" data-act="item-sel" data-g="${g.start}"
        title="${
      esc(
        [
          `${g.asset}${filter ? " #" + filter : ""}`,
          `lvl ${items[g.start].l.join("–")} · mod ${g.mod} eq ${g.eq}`,
          ...warn,
        ].join("\n"),
      )
    }">
      <i class="it-dot" style="background:${itemColor(n)}"></i>
      ${pic(g.asset, filter, 64, 75)}
      <span class="it-name">${esc(g.asset)}</span>
      <span class="badge item-count${
      tiles ? " used" : " unused"
    }" data-items="${
      idx.join(",")
    }" title="Tiles of the preview with this item">${tiles}</span>
      ${
      warn.length ? `<span class="it-warn" aria-label="warning">!</span>` : ""
    }
    </button>`;
  }).join("");

  const head = `<div class="inspector-body items-tools">
      <p class="hint">A tile gets the first item of its biome whose rule matches, the items added last first (like the game). Each item is one asset in its 4 directions.</p>
      <div class="field-row">
        <label class="field">Biome <select id="itemFilter">${options}</select></label>
        <div class="btn-row"><button type="button" data-act="item-add" title="New item in this biome"${
    biome ? "" : " disabled"
  }>+ Item</button>
          <button type="button" data-act="reset" ${
    pathAttr(["items", "items"])
  }>Reset all</button></div>
      </div>
    </div>`;
  if (!biome) {
    return head + `<p class="hint pad">Choose a biome to see its items.</p>`;
  }

  const nWarn = groups.filter((_, n) => problems(n).length).length;
  const grid = groups.length
    ? `<div class="it-grid">${tiles}</div>`
    : `<p class="hint">No item in this biome.</p>`;
  return head +
    section(v, "item-grid", "Items", grid, {
      hint: `${groups.length}${nWarn ? ` · ${nWarn} to check` : ""}`,
      openDefault: true,
    }) +
    (sel >= 0
      ? section(
        v,
        "item-edit",
        "Item",
        itemEditor(v, groups, rules, sel, problems(sel)),
        { openDefault: true },
      )
      : "") +
    section(v, "item-graph", "Placement", placement(v, groups, clash), {
      openDefault: true,
      hint: "lvl × flore hash",
    });
}

function itemEditor(
  v: InspectorView,
  groups: ItemGroup[],
  rules: ItemRule[],
  sel: number,
  warn: string[],
): string {
  const c = v.conf, items = c.items.items, g = groups[sel], it = items[g.start];
  const cell = v.assets.get(g.asset);
  const others = it.b.filter((b) => b !== v.itemFilter);
  const eqTitle = g.size === 4
    ? "(flore × 1024 | 0) % (mod × 4) == eq × 4 + direction"
    : "(flore × 1024 | 0) % mod == eq";

  // eq: the values an item with this mod and ranges can take without meeting another one.
  const mod = isItemMod(g.mod) ? g.mod : 1;
  const k = g.size === 4 ? 4 : 1;
  const eqOpts = Array.from({ length: mod }, (_, e) => {
    const r: ItemRule = {
      ...rules[sel],
      mod: mod * k,
      eqs: Array.from({ length: k }, (_, d) => e * k + d),
    };
    const hit = rules.findIndex((o, j) => j !== sel && rulesOverlap(r, o));
    return `<option value="${e}"${e === g.eq ? " selected" : ""}>${e}${
      hit >= 0 ? ` · ${esc(groups[hit].asset)}` : ""
    }</option>`;
  }).join("");
  const modOpts = (isItemMod(g.mod) ? ITEM_MODS : [g.mod, ...ITEM_MODS]).map((
    m,
  ) =>
    `<option value="${m}"${m === g.mod ? " selected" : ""}>${m}${
      isItemMod(m) ? "" : " (not allowed)"
    }</option>`
  ).join("");
  const sel2 = (f: ItemField, opts: string, title: string) => {
    const paths = Array.from(
      { length: g.size },
      (_, d) => ["items", "items", g.start + d, ...FIELD_PATH[f]],
    );
    const changed = paths.some((p) => !isDefaultAt(c, p)) ? " is-changed" : "";
    return `<select class="gv${changed}" data-kind="int" data-g="${g.start}" data-f="${f}" data-gpaths="${
      esc(JSON.stringify(paths))
    }" title="${esc(title)}">${opts}</select>`;
  };

  const picker = v.assetPick ? assetTree(v, g.asset) : "";
  return `<div class="it-head">
      ${pic(g.asset, it.cFilter, 96, 112, "it-big")}
      <div class="it-id">
        <b class="mono">${esc(g.asset)}</b>
        <span class="hint">${
    cell
      ? `${esc(cell.mgroup)} / ${esc(cell.group)}`
      : `<span class="danger-t">not in the Asset Manager</span>`
  }</span>
        ${
    others.length
      ? `<span class="badge partial" title="Also in biomes ${
        esc(others.join(", "))
      }: an edit changes it there too">+${others.length} biomes</span>`
      : ""
  }
        <div class="btn-row">
          <button type="button" data-act="asset-pick-toggle" aria-pressed="${v.assetPick}">${
    v.assetPick ? "Close the assets" : "Change asset…"
  }</button>
        </div>
      </div>
    </div>
    ${
    warn.length
      ? `<ul class="it-warns">${
        warn.map((w) => `<li>${esc(w)}</li>`).join("")
      }</ul>`
      : ""
  }
    ${picker}
    <div class="fields it-fields">
      <div class="frow"><label title="Colour filter: H hue, C contrast, S saturation, B brightness (e.g. H15_C120_S120). Also the key's # suffix.">Filter</label>
        <div class="fctl">${
    itemInput(c, g, "filter", {
      text: true,
      cls: "cfilter",
      title: "e.g. H15_C120_S120; empty = the asset as drawn",
    })
  }</div></div>
      <div class="frow"><label title="Level byte (fLvl) range: from (included) to (excluded)">Level</label>
        <div class="fctl">${itemInput(c, g, "l0", { min: -1e6, max: 1e6 })} – ${
    itemInput(c, g, "l1", { min: -1e6, max: 1e6 })
  }</div></div>
      <div class="frow"><label title="${esc(eqTitle)}">mod · eq</label>
        <div class="fctl">${
    sel2(
      "mod",
      modOpts,
      "A power of 2, 1 to 256: the item takes 1 flore hash in mod",
    )
  }
          ${
    sel2("eq", eqOpts, "Which hash; a name = that item already takes it")
  }</div></div>
      <div class="frow"><label title="flore = rFlore × 255: from (included) to (excluded)">Flore</label>
        <div class="fctl">${
    itemInput(c, g, "fmin", { min: -1e6, max: 1e6 })
  } – ${itemInput(c, g, "fmax", { min: -1e6, max: 1e6 })}</div></div>
    </div>
    <div class="btn-row"><button type="button" class="danger" data-act="item-del" data-i="${g.start}" data-n="${g.size}">Delete this item</button></div>`;
}

/** The Asset Manager's assets by menu group and group, to pick the item's asset. */
function assetTree(v: InspectorView, current: string): string {
  const tree = new Map<string, Map<string, AssetCell[]>>();
  for (const a of v.assets.values()) {
    const m = tree.get(a.mgroup) ??
      tree.set(a.mgroup, new Map()).get(a.mgroup)!;
    (m.get(a.group) ?? m.set(a.group, []).get(a.group)!).push(a);
  }
  const cur = v.assets.get(current);
  const folders = [...tree].map(([mg, groups]) =>
    `<details class="folder" data-folder="${esc(mg)}"${
      cur?.mgroup === mg ? " open" : ""
    }>
      <summary>${esc(mg || "—")}<span class="count">${
      [...groups.values()].reduce((s, l) => s + l.length, 0)
    }</span></summary>
      <div class="folder-items">${
      [...groups].map(([gr, list]) =>
        `<details class="folder" data-folder="${esc(gr)}"${
          cur?.group === gr ? " open" : ""
        }>
          <summary>${esc(gr)}<span class="count">${list.length}</span></summary>
          <div class="folder-items at-items">${
          list.map((a) =>
            `<button type="button" class="menu-item${
              a.label === current ? " is-active" : ""
            }" data-act="asset-pick" data-asset="${esc(a.label)}">
              ${pic(a.label, "", 28, 33)}<span class="name">${
              esc(a.label)
            }</span></button>`
          ).join("")
        }</div></details>`
      ).join("")
    }</div></details>`
  ).join("");
  return `<div class="asset-tree">
    <div class="list-tools"><input type="search" id="assetSearch" placeholder="Search ${v.assets.size} assets" value="${
    esc(v.assetQuery)
  }" autocomplete="off"></div>
    <div class="at-folders">${folders}</div>
  </div>`;
}

/** Shows only the assets whose name holds the query (in place: the search keeps its focus). */
export function filterAssetTree(root: HTMLElement, query: string): void {
  const q = query.trim().toLowerCase();
  const tree = root.querySelector<HTMLElement>(".at-folders");
  if (!tree) return;
  tree.querySelectorAll<HTMLElement>(".menu-item[data-asset]").forEach((b) =>
    b.hidden = !!q && !b.dataset.asset!.toLowerCase().includes(q)
  );
  [...tree.querySelectorAll<HTMLDetailsElement>("details.folder")].reverse()
    .forEach((d) => {
      const any = !!d.querySelector(".menu-item[data-asset]:not([hidden])");
      d.hidden = !any;
      if (q) d.open = any;
    });
}

function placement(
  v: InspectorView,
  groups: ItemGroup[],
  clash: number[][],
): string {
  const c = v.conf, items = c.items.items;
  const zones: [LvlZone, string, string][] = [
    ["all", "All", "Level byte 0–255"],
    ["ocean", "Ocean", `0 to the water level (${c.world.waterLvl})`],
    [
      "plain",
      "Plain",
      `Water level to mountain level (${c.world.waterLvl}–${c.world.mountLvl})`,
    ],
    ["mount", "Mountain", `Mountain level (${c.world.mountLvl}) to 255`],
  ];
  const pairs: [number, number][] = [];
  clash.forEach((l, i) => l.forEach((j) => j > i && pairs.push([i, j])));
  const graph = itemGraphSvg({
    items: groups.map((g) => ({
      start: g.start,
      label: g.asset,
      rule: itemRule(items, g.start, g.size),
    })),
    pairs,
    sel: v.itemSel,
    zone: v.itemZone,
    world: c.world,
  });
  return `<div class="ig-bar">
      <div class="seg" role="group" aria-label="Level zone">${
    zones.map(([z, label, title]) =>
      `<button type="button" data-act="item-zone" data-zone="${z}" aria-pressed="${
        z === v.itemZone
      }" title="${esc(title)}">${label}</button>`
    ).join("")
  }</div>
      ${
    pairs.length
      ? `<span class="badge it-clash" title="Red: places two items both match; only the one added last shows">${pairs.length} overlap${
        pairs.length > 1 ? "s" : ""
      }</span>`
      : `<span class="badge used">no overlap</span>`
  }
    </div>
    <div class="ig-box">${graph}</div>
    <p class="hint">X: level byte. Y: share of the tiles; the flore hash is random, so an item of mod m fills a block of 1/m
      (mod 32: 3.1%), wherever eq puts it. Two items in the same place are red. Blue: sea, grey: mountain (World tab).
      Click an item to select it; the flore range of each is in its tooltip.</p>`;
}

function jsonTab(v: InspectorView): string {
  return `<div class="inspector-body insp-head">
    <div class="field-row">
      <label class="field">File <select id="jsonFile">${
    MAP_FILES.map((k) =>
      `<option value="${k}"${k === v.jsonFile ? " selected" : ""}>${k}.json${
        v.dirty.includes(k) ? " •" : ""
      }</option>`
    ).join("")
  }</select></label>
      <div class="btn-row"><button type="button" data-act="copy-json">Copy</button><button type="button" data-act="download-json">Download</button></div>
    </div>
    <pre id="jsonView" class="json"></pre>
  </div>`;
}

export function renderInspector(root: HTMLElement, v: InspectorView): void {
  const tabs = (Object.keys(TAB_LABEL) as InspectorTab[]).map((t) =>
    `<button type="button" role="tab" data-tab="${t}" aria-selected="${
      t === v.tab
    }">${TAB_LABEL[t]}${
      t !== "json" && v.dirty.includes(t as MapFileKey)
        ? `<span class="dirty-dot" title="Unsaved changes"></span>`
        : ""
    }</button>`
  ).join("");
  const problems = v.problems.length
    ? `<div class="problems"><b>Fixed when read</b> (save to keep):<ul>${
      v.problems.slice(0, 30).map((p) => `<li>${esc(p)}</li>`).join("")
    }${
      v.problems.length > 30 ? `<li>… ${v.problems.length - 30} more</li>` : ""
    }</ul></div>`
    : "";
  let body = "";
  if (v.tab === "json") body = jsonTab(v);
  else {
    const file = v.tab as MapFileKey;
    const head =
      `<div class="panel-h"><h2>${file}.json</h2><p class="hint">iso-config/generator-map/${
        esc(v.name)
      }/</p></div>
      <div class="inspector-body tab-head">
        <p class="hint">${esc(TAB_HINT[file])}</p>
        <div class="btn-row">
          <button type="button" data-act="reset-file" data-file="${file}" ${
        isDefaultAt(v.conf, [file]) ? "disabled" : ""
      }>Reset ${file} to the game's values</button>
        </div>
      </div>`;
    const render = {
      world: worldTab,
      noise: noiseTab,
      relief: reliefTab,
      biomes: biomesTab,
      items: itemsTab,
    }[file];
    body = head + render(v);
  }
  root.innerHTML = `<div class="tabs" role="tablist">${tabs}</div>${
    problems ? `<div class="inspector-body insp-head">${problems}</div>` : ""
  }${body}`;
}

/** After an edit by typing: the changed marks of every control and row, the tab dots. */
export function refreshMarks(
  root: HTMLElement,
  conf: MapConf,
  dirty: MapFileKey[],
): void {
  root.querySelectorAll<HTMLElement>("[data-path]").forEach((el) => {
    if (el.classList.contains("reset") || el.tagName === "BUTTON") return;
    const path = JSON.parse(el.dataset.path!) as Path;
    el.classList.toggle("is-changed", !isDefaultAt(conf, path));
  });
  root.querySelectorAll<HTMLElement>("[data-gpaths]").forEach((el) => {
    const paths = JSON.parse(el.dataset.gpaths!) as Path[];
    el.classList.toggle("is-changed", paths.some((p) => !isDefaultAt(conf, p)));
  });
  root.querySelectorAll<HTMLElement>(".tabs [data-tab]").forEach((b) => {
    const t = b.dataset.tab as MapFileKey;
    const has = b.querySelector(".dirty-dot");
    if (dirty.includes(t) && !has) {
      b.insertAdjacentHTML(
        "beforeend",
        `<span class="dirty-dot" title="Unsaved changes"></span>`,
      );
    } else if (!dirty.includes(t)) has?.remove();
  });
}

/// <reference lib="dom" />
/** Map inspector: the Biomes tab. */
import { esc } from "../../../../libs/web/dom.ts";
import { BIOME_FIELDS, CLIMATE_FIELDS, NO_CLIMATE, SPECIAL_INFO } from "@iso-engine/generator/map/conf.ts";
import {
  defaultAt,
  isDefaultAt,
  type Path,
} from "@iso-engine/generator/map/viewer/model.ts";
import { type MapConf, SPECIAL_BIOMES } from "../types.ts";
import { classColor, cssRgb } from "@iso-engine/generator/map/viewer/paint.ts";
import { groupItems } from "./itemGroups.ts";
import {
  changedCls,
  edited,
  fieldGrid,
  pathAttr,
  resetBtn,
  section,
  select,
  text,
} from "./fields.ts";
import { type InspectorView } from "./inspector.ts";

export function biomeOptions(c: MapConf): { value: string; label: string }[] {
  return c.biomes.biomes.map((b) => ({
    value: b.id,
    label: `${b.id} · ${b.name}`,
  }));
}

export function biomesTab(v: InspectorView): string {
  const c = v.conf;
  c.biomes.climate ??= { ...NO_CLIMATE }; // shown to be filled in; written to the file only once it does something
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
    section(v, "climate", "Climate patches", fieldGrid(c, ["biomes", "climate"], CLIMATE_FIELDS), {
      hint: "new lands",
      changed: !!c.biomes.climate?.patch,
    })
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
export function biomeEditor(v: InspectorView): string {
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
      <div class="fctl">${ctl}${
      resetBtn(path, label)
    }</div><p class="help fhint">${esc(hint)}</p></div>`;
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
export function biomeRamp(rgb: readonly string[]): string {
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

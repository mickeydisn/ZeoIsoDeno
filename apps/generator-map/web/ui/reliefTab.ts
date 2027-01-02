/// <reference lib="dom" />
/** Map inspector: the Relief tab (the curve of each relief type). */
import { esc } from "../../../../libs/web/dom.ts";
import {
  CURVE_FIELDS,
  PEAK_FIELDS,
  RELIEF_FIELDS,
} from "@iso-engine/generator/map/conf.ts";
import { defaultAt } from "@iso-engine/generator/map/viewer/model.ts";
import { reliefGraphSvg, typeColor } from "./reliefGraph.ts";
import { edited, fieldGrid, num, pathAttr, section } from "./fields.ts";
import { type InspectorView } from "./inspector.ts";

export const READ_HINT = "Point at the graph: the level at that byte.";

export function reliefTab(v: InspectorView): string {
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

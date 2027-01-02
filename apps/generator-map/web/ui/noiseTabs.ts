/// <reference lib="dom" />
/** Map inspector: the World and Noise tabs. */
import { esc } from "../../../../libs/web/dom.ts";
import { NOISE_INFO, WORLD_FIELDS } from "@iso-engine/generator/map/conf.ts";
import { FOLDS, NOISE_KEYS } from "../types.ts";
import {
  edited,
  fieldGrid,
  num,
  pathAttr,
  section,
  select,
  text,
} from "./fields.ts";
import { type InspectorView } from "./inspector.ts";

export function worldTab(v: InspectorView): string {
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

export function noiseTab(v: InspectorView): string {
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

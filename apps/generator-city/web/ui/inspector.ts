/// <reference lib="dom" />
/**
 * Right column: the fields of the open config, made from CITY_SECTIONS.
 * Rendered when a config is opened or changed by a button; typing only
 * updates the row it is in, so focus and cursor stay.
 */
import {
  CITY_COUNT_FIELD,
  CITY_SECTIONS,
  type CityConf,
  type CityField,
  type CitySectionKey,
} from "@iso-engine/generator/city/conf.ts";
import { esc } from "../../../../libs/web/dom.ts";
import type { BuildingType } from "../api.ts";
import {
  type FieldPath,
  getField,
  isDefault,
  rgbToHex,
  unknownBuildTypes,
} from "@iso-engine/generator/city/model.ts";
import { cssRgb, typeColor } from "./render.ts";

export const fieldId = (p: FieldPath) => `f-${p.section ?? "top"}-${p.key}`;

const pathAttrs = (p: FieldPath) =>
  `data-sec="${p.section ?? ""}" data-key="${esc(p.key)}"`;

export function pathOf(el: Element): FieldPath {
  const row = el.closest<HTMLElement>("[data-key]")!;
  return {
    section: (row.dataset.sec || null) as CitySectionKey | null,
    key: row.dataset.key!,
  };
}

function control(field: CityField, path: FieldPath, value: unknown): string {
  const id = fieldId(path);
  switch (field.kind) {
    case "bool":
      return `<label class="check"><input type="checkbox" id="${id}" class="fv" ${
        value ? "checked" : ""
      }> ${value ? "on" : "off"}</label>`;
    case "color": {
      const c = value as number[];
      return `<input type="color" id="${id}" class="fv" value="${
        rgbToHex(c)
      }"><span class="mono rgb">${c.join(", ")}</span>`;
    }
    case "list":
      return "";
    default:
      return `<input type="number" id="${id}" class="fv" value="${value}"` +
        `${field.min !== undefined ? ` min="${field.min}"` : ""}${
          field.max !== undefined ? ` max="${field.max}"` : ""
        }` +
        ` step="${field.step ?? (field.kind === "int" ? 1 : "any")}">`;
  }
}

function row(conf: CityConf, field: CityField, path: FieldPath): string {
  const changed = !isDefault(conf, path);
  const cls = [
    "frow",
    changed ? "is-changed" : "",
    field.unused ? "is-unused" : "",
  ].filter(Boolean).join(" ");
  return `<div class="${cls}" ${pathAttrs(path)}>
    <label for="${fieldId(path)}" title="${esc(field.hint)}">${
    esc(field.label)
  }</label>
    <div class="fctl">${control(field, path, getField(conf, path))}
      <button type="button" class="reset ico-btn" title="Back to the game's default" data-act="reset-field">↺</button>
    </div>
    <p class="fhint">${esc(field.hint)}</p>
  </div>`;
}

function buildList(
  conf: CityConf,
  field: CityField,
  known: BuildingType[],
): string {
  const path: FieldPath = { section: "mainBuilding", key: "buildList" };
  const list = conf.mainBuilding.buildList;
  const unknown = unknownBuildTypes(conf, known.map((k) => k.id));
  const rows = list.map((name, i) =>
    `<div class="bl-row">
      <span class="swatch" style="background:${cssRgb(typeColor(i))}"></span>
      <input type="text" id="bl-${i}" class="bl-name${
      unknown.includes(name) ? " is-bad" : ""
    }" list="buildTypes"
        data-i="${i}" value="${
      esc(name)
    }" spellcheck="false" autocomplete="off">
      <button type="button" class="ico-btn" data-act="bl-up" data-i="${i}" title="Move up" ${
      i === 0 ? "disabled" : ""
    }>↑</button>
      <button type="button" class="ico-btn danger" data-act="bl-del" data-i="${i}" title="Remove" ${
      list.length < 2 ? "disabled" : ""
    }>×</button>
    </div>`
  ).join("");
  const warn = unknown.length
    ? `<p class="warn-line">Not in the game's building registry, the game builds nothing for: ${
      unknown.map((u) => `<code>${esc(u)}</code>`).join(", ")
    }. Known ids: ${
      known.map((k) => `<code>${esc(k.id)}</code>`).join(", ")
    }.</p>`
    : "";
  return `<div class="frow frow-list${
    isDefault(conf, path) ? "" : " is-changed"
  }" ${pathAttrs(path)}>
    <label title="${esc(field.hint)}">${esc(field.label)}</label>
    <div class="fctl">
      <button type="button" class="reset ico-btn" title="Back to the game's default" data-act="reset-field">↺</button>
    </div>
    <div class="bl">${rows}
      <div class="bl-add">
        <button type="button" data-act="bl-add">+ Type</button>
        <span class="hint">used in turn: building 1 gets the first type, building 2 the next…</span>
      </div>
      ${warn}
    </div>
    <p class="fhint">${esc(field.hint)}</p>
  </div>`;
}

export interface InspectorView {
  conf: CityConf;
  name: string;
  problems: string[];
  knownTypes: BuildingType[];
  open: Set<string>;
}

export function renderInspector(root: HTMLElement, v: InspectorView): void {
  const { conf } = v;
  const sections = CITY_SECTIONS.map((s) => {
    const changed = s.fields.some((f) =>
      !isDefault(conf, { section: s.key, key: f.key })
    );
    const rows = s.fields.map((f) =>
      f.kind === "list"
        ? buildList(conf, f, v.knownTypes)
        : row(conf, f, { section: s.key, key: f.key })
    ).join("");
    return `<details class="insp-sec disclose sec-${s.key}" data-open="${s.key}" ${
      v.open.has(s.key) ? "open" : ""
    }>
      <summary><span class="sec-dot"></span><h2>${esc(s.label)}</h2>
        ${
      changed
        ? `<span class="badge partial" title="Differs from the game's defaults">edited</span>`
        : ""
    }
      </summary>
      <div class="inspector-body">
        <p class="hint">${esc(s.hint)}</p>
        <div class="fields">${rows}</div>
        <div class="btn-row"><button type="button" data-act="reset-section" data-section="${s.key}">Reset to game defaults</button></div>
      </div>
    </details>`;
  }).join("");

  const problems = v.problems.length
    ? `<div class="problems"><b>Fixed when read</b> (saved as shown):<ul>${
      v.problems.map((p) => `<li>${esc(p)}</li>`).join("")
    }</ul></div>`
    : "";

  root.innerHTML = `
    <div class="panel-h"><h2>${
    esc(v.name)
  }.json</h2><p class="hint">iso-config/generator-city/</p></div>
    <div class="inspector-body insp-head">
      ${problems}
      <label class="field">Description
        <textarea id="f-description" rows="2" placeholder="What this city style is for">${
    esc(conf.description)
  }</textarea>
      </label>
      <div class="fields top-fields">${
    row(conf, CITY_COUNT_FIELD, { section: null, key: "count" })
  }</div>
    </div>
    ${sections}
    <details class="insp-sec disclose" data-open="json" ${
    v.open.has("json") ? "open" : ""
  }>
      <summary><h2>JSON</h2><span class="hint">as it will be saved</span></summary>
      <div class="inspector-body">
        <div class="btn-row"><button type="button" data-act="copy-json">Copy</button><button type="button" data-act="download-json">Download</button></div>
        <pre id="jsonView" class="json"></pre>
      </div>
    </details>
    <datalist id="buildTypes">${
    v.knownTypes.map((k) =>
      `<option value="${esc(k.id)}">${esc(k.name)}</option>`
    ).join("")
  }</datalist>`;
}

/** After an edit by typing: the row's "changed" mark and the colour text. */
export function refreshRow(
  root: HTMLElement,
  conf: CityConf,
  path: FieldPath,
): void {
  const el = root.querySelector<HTMLElement>(
    `.frow[data-sec="${path.section ?? ""}"][data-key="${path.key}"]`,
  );
  if (!el) return;
  el.classList.toggle("is-changed", !isDefault(conf, path));
  const rgb = el.querySelector(".rgb");
  if (rgb) rgb.textContent = (getField(conf, path) as number[]).join(", ");
  const check = el.querySelector<HTMLInputElement>("input[type=checkbox]");
  if (check?.nextSibling) {
    check.nextSibling.textContent = check.checked ? " on" : " off";
  }
  if (path.section) {
    const sec = CITY_SECTIONS.find((s) => s.key === path.section)!;
    const card = root.querySelector<HTMLElement>(
      `details[data-open="${path.section}"] > summary`,
    );
    const changed = sec.fields.some((f) =>
      !isDefault(conf, { section: sec.key, key: f.key })
    );
    const badge = card?.querySelector(".badge");
    if (card && changed && !badge) {
      card.insertAdjacentHTML(
        "beforeend",
        `<span class="badge partial" title="Differs from the game's defaults">edited</span>`,
      );
    } else if (!changed) badge?.remove();
  }
}

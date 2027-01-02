/// <reference lib="dom" />
/**
 * Right column: the fields of the open config, made from CITY_SECTIONS.
 * Rendered when a config is opened or changed by a button; typing only
 * updates the row it is in, so focus and cursor stay.
 */
import {
  CITY_COUNT_FIELD,
  CITY_SECTIONS,
  type CityField,
  type CitySectionKey,
} from "@iso-engine/generator/city/fields.ts";
import { type CityConf } from "@iso-engine/generator/city/conf.ts";
import { esc } from "../../../../libs/web/dom.ts";
import type { BuildingType } from "../api.ts";
import { districtsSection } from "./districts.ts";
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
      }> ${value ? "enabled" : "disabled"}</label>`;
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
      <button type="button" class="reset ico-btn" title="Back to the game's default" aria-label="Reset to default" data-act="reset-field">↺</button>
    </div>
    <p class="help">${esc(field.hint)}</p>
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
      <button type="button" class="ico-btn" data-act="bl-up" data-i="${i}" title="Move up (built earlier)" ${
      i === 0 ? "disabled" : ""
    }>↑</button>
      <button type="button" class="ico-btn danger" data-act="bl-del" data-i="${i}" title="Remove this type" ${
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
        <button type="button" data-act="bl-add" title="Add a building type to the list">+ Add type</button>
        <span class="hint">used in turn: building 1 gets the first type, building 2 the next…</span>
      </div>
      ${warn}
    </div>
    <p class="help">${esc(field.hint)}</p>
  </div>`;
}

/** Number of fields of a section that differ from the game's defaults. */
function editedCount(conf: CityConf, key: CitySectionKey): number {
  const sec = CITY_SECTIONS.find((s) => s.key === key)!;
  return sec.fields.filter((f) =>
    !isDefault(conf, { section: key, key: f.key })
  )
    .length;
}

const editedBadge = (n: number) =>
  `<span class="badge partial" title="Fields that differ from the game's defaults">${n} edited</span>`;

export interface InspectorView {
  conf: CityConf;
  name: string;
  problems: string[];
  knownTypes: BuildingType[];
}

export function renderInspector(root: HTMLElement, v: InspectorView): void {
  const { conf } = v;
  const sections = CITY_SECTIONS.map((s) => {
    const changed = editedCount(conf, s.key);
    const rows = s.fields.map((f) =>
      f.kind === "list"
        ? buildList(conf, f, v.knownTypes)
        : row(conf, f, { section: s.key, key: f.key })
    ).join("");
    return `<details class="insp-sec disclose sec-${s.key}" id="sec-${s.key}">
      <summary><span class="sec-dot"></span><h2>${esc(s.label)}</h2>
        <span class="hint">${s.fields.length} fields</span>
        ${changed ? editedBadge(changed) : ""}
      </summary>
      <div class="inspector-body">
        <p class="hint">${esc(s.hint)}</p>
        <div class="fields">${rows}</div>
        <div class="btn-row"><button type="button" data-act="reset-section" data-section="${s.key}" title="Put every field of this section back to the game's default"${
      changed ? "" : " disabled"
    }>Reset section</button></div>
        <p class="help">Reset section puts every field of this section back to the game's default.</p>
      </div>
    </details>`;
  }).join("");

  const problems = v.problems.length
    ? `<div class="problems"><b>Fixed when read</b> (saved as shown):<ul>${
      v.problems.map((p) => `<li>${esc(p)}</li>`).join("")
    }</ul></div>`
    : "";

  root.innerHTML = `
    <div class="inspector-body insp-head">
      <p class="hint"><span class="changed-mark"></span> marks a field that differs from the game default (↺ resets it).</p>
      ${problems}
    </div>
    <details class="insp-sec disclose" id="secGeneral" open>
      <summary><h2>General</h2><span class="hint">description · steps</span></summary>
      <div class="inspector-body">
        <label class="field">Description
          <textarea id="f-description" rows="2" placeholder="What this city style is for">${
    esc(conf.description)
  }</textarea>
        </label>
        <p class="help">A short note for yourself: shown as the tooltip of the config in the list.</p>
        <div class="fields top-fields">${
    row(conf, CITY_COUNT_FIELD, { section: null, key: "count" })
  }</div>
      </div>
    </details>
    ${sections}
    ${districtsSection(conf, v.knownTypes.map((k) => k.id))}
    <details class="insp-sec disclose" id="secJson">
      <summary><h2>JSON</h2><span class="hint">as it will be saved</span></summary>
      <div class="inspector-body">
        <div class="btn-row"><button type="button" data-act="copy-json">Copy JSON</button><button type="button" data-act="download-json">Download JSON</button></div>
        <p class="help">The file exactly as Save writes it. Copy it to the clipboard or download it.</p>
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
    check.nextSibling.textContent = check.checked ? " enabled" : " disabled";
  }
  if (path.section) {
    const sec = CITY_SECTIONS.find((s) => s.key === path.section)!;
    const card = root.querySelector<HTMLElement>(
      `#sec-${path.section} > summary`,
    );
    const changed = editedCount(conf, sec.key);
    const badge = card?.querySelector(".badge");
    if (card && changed && !badge) {
      card.insertAdjacentHTML("beforeend", editedBadge(changed));
    } else if (!changed) badge?.remove();
    else if (badge) badge.textContent = `${changed} edited`;
    const reset = root.querySelector<HTMLButtonElement>(
      `[data-act="reset-section"][data-section="${sec.key}"]`,
    );
    if (reset) reset.disabled = !changed;
  }
}

/// <reference lib="dom" />
/** Map inspector: the form pieces (number, text, list, field row, section). */
import { esc } from "../../../../libs/web/dom.ts";
import { type MapField } from "@iso-engine/generator/map/conf.ts";
import {
  getIn,
  isDefaultAt,
  type Path,
} from "@iso-engine/generator/map/viewer/model.ts";
import { type MapConf } from "../types.ts";
import { type InspectorView } from "./inspector.ts";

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

export const pathAttr = (path: Path) =>
  `data-path="${esc(JSON.stringify(path))}"`;

export const changedCls = (
  conf: MapConf,
  path: Path,
) => (isDefaultAt(conf, path) ? "" : " is-changed");

export interface NumOpts {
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

export function num(conf: MapConf, path: Path, o: NumOpts = {}): string {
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

export function text(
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

export function select(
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

export const resetBtn = (path: Path, what = "this value") =>
  `<button type="button" class="reset ico-btn" data-act="reset" ${
    pathAttr(path)
  } title="Back to the game's value of ${esc(what)}">↺</button>`;

/** A spec field: label, control, reset, hint. */
export function fieldRow(conf: MapConf, base: Path, f: MapField): string {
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

export const fieldGrid = (conf: MapConf, base: Path, specs: MapField[]) =>
  `<div class="fields">${
    specs.map((f) => fieldRow(conf, base, f)).join("")
  }</div>`;

export function section(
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

export const edited = (conf: MapConf, path: Path) => !isDefaultAt(conf, path);

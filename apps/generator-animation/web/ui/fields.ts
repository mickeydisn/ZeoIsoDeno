/// <reference lib="dom" />
/**
 * Inspector controls bound to a value of the variant by two data
 * attributes: data-scope (which object: the selected part, its look or
 * rule, the group, the style, the variant) and data-key (the property).
 * The app listens to input/change on the inspector once and writes the
 * value (app.ts: onField), so a panel can be built again at any time.
 */
import type { NumRange } from "@iso-engine/core/num.ts";
import { h } from "../../../../libs/web/dom.ts";

export type Scope = "part" | "look" | "rule" | "group" | "style" | "variant";

const bind = (scope: Scope, key: string) => ({ scope, key });

/** Label, range and number input kept in step; `neutral` is the value shown as "not set". */
export function slider(
  label: string,
  scope: Scope,
  key: string,
  value: number,
  range: NumRange,
  step: number,
  neutral: number,
  title = "",
): HTMLElement {
  const attrs = {
    min: String(range.min),
    max: String(range.max),
    step: String(step),
  };
  const r = h("input", {
    type: "range",
    value: String(value),
    dataset: bind(scope, key),
    attrs: { ...attrs, "aria-label": label },
  });
  const n = h("input", {
    type: "number",
    value: String(value),
    dataset: bind(scope, key),
    attrs: { ...attrs, "aria-label": label },
  });
  const row = h(
    "label",
    { class: value !== neutral ? "slider is-set" : "slider", title },
    label,
    r,
    n,
  );
  const sync = (from: HTMLInputElement, to: HTMLInputElement) => {
    to.value = from.value;
    row.classList.toggle("is-set", Number(from.value) !== neutral);
  };
  r.addEventListener("input", () => sync(r, n));
  n.addEventListener("input", () => sync(n, r));
  // Double click: back to the neutral value.
  row.addEventListener("dblclick", () => {
    r.value = n.value = String(neutral);
    row.classList.remove("is-set");
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return row;
}

export function check(
  label: string,
  scope: Scope,
  key: string,
  checked: boolean,
  title = "",
): HTMLElement {
  return h(
    "label",
    { class: "check", title },
    h("input", { type: "checkbox", checked, dataset: bind(scope, key) }),
    ` ${label}`,
  );
}

export function numField(
  label: string,
  scope: Scope,
  key: string,
  value: number,
  range: NumRange,
  step: number,
  title = "",
): HTMLElement {
  return h(
    "label",
    { class: "field", title },
    label,
    h("input", {
      type: "number",
      value: String(value),
      dataset: bind(scope, key),
      attrs: {
        min: String(range.min),
        max: String(range.max),
        step: String(step),
      },
    }),
  );
}

export function textField(
  label: string,
  scope: Scope,
  key: string,
  value: string,
  attrs: Record<string, string> = {},
): HTMLElement {
  return h(
    "label",
    { class: "field" },
    label,
    h("input", {
      type: "text",
      value,
      dataset: bind(scope, key),
      attrs: { spellcheck: "false", ...attrs },
    }),
  );
}

export function selectField(
  label: string,
  scope: Scope,
  key: string,
  value: string,
  options: [string, string][],
  title = "",
): HTMLElement {
  return h(
    "label",
    { class: "field", title },
    label,
    h(
      "select",
      { dataset: bind(scope, key) },
      ...options.map(([v, text]) =>
        h("option", { value: v, selected: v === value }, text)
      ),
    ),
  );
}

export function colourInput(
  scope: Scope,
  key: string,
  value: string,
  label: string,
): HTMLInputElement {
  return h("input", {
    type: "color",
    value,
    dataset: bind(scope, key),
    attrs: { "aria-label": label },
  });
}

/** A sub-section of a panel, with its small title. */
export const sub = (
  title: string,
  ...children: (Node | null | false)[]
): HTMLElement =>
  h("div", { class: "sub" }, h("h3", { class: "sec" }, title), ...children);

/// <reference lib="dom" />
/** The controls of the building tools (css: studio.css): a section, a labelled field, a list to choose from... */
import { h } from "../dom.ts";

type Child = Node | string | number | null | undefined | false;

/** A folding section of the right menu. `id` keeps it open or closed between visits (appShell.ts rememberSections). */
export const section = (id: string, title: string, hint: string, open: boolean, ...body: Child[]): HTMLDetailsElement =>
  h("details", { class: "insp-sec disclose", id, open }, h("summary", null, h("h2", null, title), h("span", { class: "hint" }, hint)), h("div", { class: "inspector-body" }, ...body));

/** A note shown only while Help is on. */
export const help = (text: string): HTMLElement => h("p", { class: "help" }, text);
export const note = (...body: Child[]): HTMLElement => h("p", { class: "hint st-note" }, ...body);

export const field = (label: string, control: HTMLElement, title = ""): HTMLElement => h("label", { class: "field", title }, label, control);
export const row = (...body: Child[]): HTMLElement => h("div", { class: "st-row" }, ...body);

export function button(label: string, onClick: () => void, o: { title?: string; class?: string; disabled?: boolean } = {}): HTMLButtonElement {
  const b = h("button", { type: "button", class: o.class ?? "", title: o.title ?? "", disabled: !!o.disabled }, label);
  b.addEventListener("click", onClick);
  return b;
}

export const link = (label: string, href: string, title = ""): HTMLElement => h("a", { class: "btn st-link", href, title }, label);

export type Option = string | { value: string; label: string; group?: string };

/** A menu; options with the same `group` are listed together. */
export function select(options: Option[], value: string, onChange: (v: string) => void, title = ""): HTMLSelectElement {
  const el = h("select", { title });
  const groups = new Map<string, HTMLElement>();
  for (const o of options) {
    const { value: v, label, group } = typeof o === "string" ? { value: o, label: o, group: undefined } : o;
    const option = h("option", { value: v, selected: v === value }, label);
    if (!group) el.append(option);
    else {
      if (!groups.has(group)) groups.set(group, el.appendChild(h("optgroup", { label: group })));
      groups.get(group)!.append(option);
    }
  }
  el.addEventListener("change", () => onChange(el.value));
  return el;
}

/** A text; `onInput` at each key. */
export function text(value: string, onInput: (v: string) => void, o: { placeholder?: string; area?: boolean } = {}): HTMLElement {
  const el = o.area ? h("textarea", { value, rows: 2, placeholder: o.placeholder ?? "" }) : h("input", { type: "text", value, placeholder: o.placeholder ?? "" });
  el.addEventListener("input", () => onInput(el.value));
  return el;
}

/** A number, kept between its limits. */
export function number(value: number | undefined, onChange: (v: number) => void, o: { min?: number; max?: number; step?: number; title?: string; placeholder?: string } = {}): HTMLInputElement {
  const el = h("input", { type: "number", value: value === undefined ? "" : String(value), title: o.title ?? "", placeholder: o.placeholder ?? "", step: String(o.step ?? 1) });
  if (o.min !== undefined) el.min = String(o.min);
  if (o.max !== undefined) el.max = String(o.max);
  el.addEventListener("change", () => {
    const n = Number(el.value);
    if (el.value === "" || !Number.isFinite(n)) return void (el.value = value === undefined ? "" : String(value));
    const v = Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, n));
    el.value = String(v);
    onChange(v);
  });
  return el;
}

/** A slider and its value; `onInput` while it moves. */
export function slider(label: string, value: number, o: { min: number; max: number; step?: number; unit?: string }, onInput: (v: number) => void): HTMLElement {
  const out = h("output", null, `${value}${o.unit ?? ""}`);
  const el = h("input", { type: "range", min: String(o.min), max: String(o.max), step: String(o.step ?? 1) });
  el.value = String(value);
  el.addEventListener("input", () => {
    out.textContent = `${el.value}${o.unit ?? ""}`;
    onInput(Number(el.value));
  });
  return h("label", { class: "st-slider" }, h("span", null, label), el, out);
}

export function check(label: string, on: boolean, onChange: (on: boolean) => void, title = ""): HTMLElement {
  const el = h("input", { type: "checkbox", checked: on });
  el.addEventListener("change", () => onChange(el.checked));
  return h("label", { class: "check", title }, el, label);
}

/** A few choices side by side, one is on. */
export function segmented(options: { value: string; label: string; title?: string }[], value: string, onChange: (v: string) => void, label = ""): HTMLElement {
  const box = h("div", { class: "st-seg", attrs: { role: "group", "aria-label": label } });
  for (const o of options) box.append(h("button", { type: "button", title: o.title ?? "", attrs: { "aria-pressed": String(o.value === value) }, dataset: { value: o.value } }, o.label));
  box.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-value]");
    if (b) onChange(b.dataset.value!);
  });
  return box;
}

/** Small squares of colour. */
export const swatches = (colors: string[]): HTMLElement =>
  h("span", { class: "st-swatches" }, ...colors.slice(0, 6).map((c) => h("i", { style: { background: c } })));

export type BadgeKind = "used" | "partial" | "unused";
export const badge = (label: string, kind: BadgeKind, title = ""): HTMLElement => h("span", { class: `badge ${kind}`, title }, label);

/** Asks for a file name; null when cancelled. `taken`: names already used. */
export function askName(title: string, value: string, taken: (name: string) => boolean): Promise<string | null> {
  return new Promise((done) => {
    const input = h("input", { type: "text", value, autocomplete: "off", spellcheck: false });
    const error = h("p", { class: "st-error", attrs: { role: "alert" } });
    const ok = h("button", { type: "submit", class: "primary" }, "Create");
    const form = h("form", null, h("h2", null, title), h("label", { class: "field" }, "Name (letters, digits, _ and -)", input), error, h("div", { class: "btn-row" }, ok, button("Cancel", () => dialog.close())));
    const dialog = h("dialog", { class: "st-dialog" }, form);
    let answer: string | null = null;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) error.textContent = "Use letters, digits, _ and - only.";
      else if (taken(name)) error.textContent = `"${name}" already exists.`;
      else answer = name, dialog.close();
    });
    dialog.addEventListener("close", () => (dialog.remove(), done(answer)));
    document.body.append(dialog);
    dialog.showModal();
    input.select();
  });
}

/** A yes / no question before something is lost. */
export function askSure(question: string, yes: string): Promise<boolean> {
  return new Promise((done) => {
    let answer = false;
    const dialog = h("dialog", { class: "st-dialog" }, h("p", null, question), h("div", { class: "btn-row" }, button(yes, () => (answer = true, dialog.close()), { class: "danger solid" }), button("Cancel", () => dialog.close())));
    dialog.addEventListener("close", () => (dialog.remove(), done(answer)));
    document.body.append(dialog);
    dialog.showModal();
  });
}

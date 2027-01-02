/// <reference lib="dom" />
/**
 * The generic form: draws any value of the rules from its shape (schema.ts). It changes the document in place,
 * and only when the user touches a control: drawing a form never changes anything.
 */
import { h } from "../../../../libs/web/dom.ts";
import type { Ctx } from "./context.ts";
import { checkField, field, numberField, selectField, textField } from "./fields.ts";
import {
  blankFor, choicesAt, conditionOf, CONDITIONS, examplesAt, fieldsAt, isDict, isObj, isStackList, type Json, labelOf, newCondition, type Obj,
  type RefKind, refOf, refOptions,
} from "./schema.ts";
import { stackEditor } from "./stackEditor.ts";

// deno-lint-ignore no-explicit-any
type Holder = any;

const options = (ctx: Ctx, kind: RefKind): [string, string][] => refOptions(kind, (kind === "sheet" ? ctx.game : ctx.usable) as Obj, ctx.phases);
const first = (ctx: Ctx) => (kind: RefKind) => options(ctx, kind)[0]?.[0] ?? "";

const removeButton = (title: string, onclick: () => void) => h("button", { type: "button", class: "danger icon-btn", title, attrs: { "aria-label": title }, onclick }, "✕");
const addButton = (text: string, onclick: () => void) => h("button", { type: "button", class: "add-btn", onclick }, `＋ ${text}`);

/** A list of words or numbers, one control per line. `choices`: each one is picked from a list. */
function scalarList(ctx: Ctx, list: Json[], path: string[], choices: [string, string][] | null): HTMLElement {
  const box = h("div", { class: "stack-editor" });
  const numbers = (list.length ? list : examplesAt(ctx.game, [...path, "[]"])).some((x) => typeof x === "number");
  list.forEach((_, i) => {
    const control = choices ? selectField(ctx, list as Holder, String(i), choices) : numbers ? numberField(ctx, list as Holder, String(i), { step: 0.01 }) : textField(ctx, list as Holder, String(i));
    box.append(h("div", { class: "stack-row" }, control, removeButton("Remove this line", () => (list.splice(i, 1), ctx.rerender()))));
  });
  box.append(addButton("Add", () => {
    list.push(choices ? choices[0]?.[0] ?? "" : numbers ? 0 : "");
    ctx.rerender();
  }));
  return box;
}

/** A list of objects: one card per entry. */
function cardList(ctx: Ctx, list: Json[], path: string[]): HTMLElement {
  const box = h("div", { class: "card-list" });
  list.forEach((entry, i) => {
    box.append(h("div", { class: "sub-card" },
      h("div", { class: "sub-head" }, h("b", {}, `#${i + 1}`), removeButton("Remove this entry", () => (list.splice(i, 1), ctx.rerender()))),
      isObj(entry) ? objectFields(ctx, entry, [...path, "[]"]) : valueControl(ctx, list, String(i), [...path, "[]"])));
  });
  box.append(addButton("Add", () => {
    list.push(blankFor(ctx.game, [...path, "[]"]));
    ctx.rerender();
  }));
  return box;
}

/** A condition (`when`, `auto`): a type, then the fields of that type. */
function conditionControl(ctx: Ctx, holder: Holder, key: string): HTMLElement {
  const c = holder[key] as Obj;
  const type = h("select", { attrs: { "aria-label": "Condition type" } }) as HTMLSelectElement;
  if (!conditionOf(c.type)) type.append(h("option", { value: String(c.type) }, `${c.type} (unknown)`));
  for (const d of CONDITIONS) type.append(h("option", { value: d.type }, d.label));
  type.value = String(c.type);
  type.addEventListener("change", () => {
    holder[key] = newCondition(type.value, c, first(ctx));
    ctx.rerender();
  });
  const box = h("div", { class: "sub-card" }, type);
  for (const f of conditionOf(c.type)?.fields ?? []) {
    let control: HTMLElement;
    if (f.kind === "number") control = numberField(ctx, c, f.key, { optional: f.optional, step: 0.01 });
    else if (f.kind === "items") control = Array.isArray(c[f.key]) ? scalarList(ctx, c[f.key] as Json[], ["items"], options(ctx, "item")) : h("span", { class: "hint" }, "None");
    else if (f.kind === "text") control = textField(ctx, c, f.key);
    else control = selectField(ctx, c, f.key, options(ctx, f.kind), { blank: f.optional ? "(none)" : undefined });
    box.append(group(labelOf(f.key), control));
  }
  return box;
}

/** A label above a control; a `div` when the control holds several (a `label` would steal their clicks). */
function group(label: string, control: HTMLElement, remove?: HTMLElement): HTMLElement {
  const simple = ["INPUT", "SELECT", "TEXTAREA"].includes(control.tagName);
  const body = simple ? field(label, control) : h("div", { class: "field" }, h("span", { class: "label" }, label), control);
  return remove ? h("div", { class: "field-removable" }, body, remove) : body;
}

/** The control for `holder[key]`, found at `path` in the data. */
export function valueControl(ctx: Ctx, holder: Holder, key: string, path: string[]): HTMLElement {
  const value = holder[key] as Json;
  const examples = examplesAt(ctx.game, path);
  const sample = value ?? examples.find((v) => v !== null) ?? null;
  if (sample === null) return h("span", { class: "hint" }, "None");
  if (value !== null && !examples.includes(null)) return plainControl(ctx, holder, key, path, value, examples);
  const none = checkField(ctx, "None", value === null, (on) => {
    holder[key] = on ? null : blankFor(ctx.game, path);
    queueMicrotask(() => ctx.rerender());
  });
  return h("div", { class: "nullable" }, none, value === null ? null : plainControl(ctx, holder, key, path, value, examples));
}

function plainControl(ctx: Ctx, holder: Holder, key: string, path: string[], value: Json, examples: Json[]): HTMLElement {
  const name = path[path.length - 1] === "[]" ? path[path.length - 2] : path[path.length - 1];
  if ((name === "when" || name === "auto") && isObj(value)) return conditionControl(ctx, holder, key);
  if (typeof value === "boolean") return checkField(ctx, "Yes", value, (on) => (holder[key] = on));
  if (typeof value === "number") return numberField(ctx, holder, key, { step: 0.01 });
  if (typeof value === "string") {
    const words = choicesAt(ctx.game, path, name);
    if (words) return selectField(ctx, holder, key, words);
    const ref = refOf(name, value, holder);
    if (ref) return selectField(ctx, holder, key, options(ctx, ref));
    return textField(ctx, holder, key, { area: name === "text" || name === "description" || path[0] === "texts" || value.length > 50 });
  }
  if (Array.isArray(value)) {
    if (isStackList(value, examples, name)) return stackEditor(ctx, value as Holder);
    const ref = refOf(name, value);
    if (ref) return scalarList(ctx, value, path, options(ctx, ref));
    const inside = [...value, ...examples.filter(Array.isArray).flat()];
    return inside.some((x) => x && typeof x === "object") ? cardList(ctx, value, path) : scalarList(ctx, value, path, choicesAt(ctx.game, [...path, "[]"], name));
  }
  if (isObj(value)) return isDict(path) ? dictFields(ctx, value, path) : h("div", { class: "sub-card" }, objectFields(ctx, value, path));
  return h("span", { class: "hint" }, "None");
}

/** The fields of an object, then a list to add those it does not have yet. Optional fields can be removed. */
export function objectFields(ctx: Ctx, obj: Obj, path: string[], o: { skip?: string[]; readonly?: string[] } = {}): HTMLElement {
  const box = h("div", { class: "form" });
  const known = fieldsAt(ctx.game, path);
  const optional = (k: string) => {
    const f = known.find((x) => x.key === k);
    return !f || f.count < f.total;
  };
  for (const key of Object.keys(obj)) {
    if (o.skip?.includes(key)) continue;
    const locked = o.readonly?.includes(key);
    const control = locked ? textField(ctx, obj, key, { readonly: true }) : valueControl(ctx, obj, key, [...path, key]);
    const remove = !locked && optional(key) ? removeButton(`Remove "${labelOf(key)}"`, () => (delete obj[key], ctx.rerender())) : undefined;
    box.append(group(labelOf(key), control, remove));
  }
  const missing = known.filter((f) => !(f.key in obj) && !o.skip?.includes(f.key));
  if (missing.length) {
    const add = h("select", { class: "add-field", attrs: { "aria-label": "Add a field" } }, h("option", { value: "" }, "＋ Add a field…"), ...missing.map((f) => h("option", { value: f.key }, labelOf(f.key)))) as HTMLSelectElement;
    add.addEventListener("change", () => {
      const f = missing.find((x) => x.key === add.value);
      if (!f) return;
      obj[f.key] = f.example === null ? null : blankFor(ctx.game, [...path, f.key], f.example);
      ctx.rerender();
    });
    box.append(add);
  }
  return box;
}

/** A dictionary (texts, path kinds, weather): one block per name, a filter when there are many, add by name. */
export function dictFields(ctx: Ctx, obj: Obj, path: string[]): HTMLElement {
  const box = h("div", { class: "form dict" });
  const entries: [string, HTMLElement][] = Object.keys(obj).map((key) => {
    const value = obj[key];
    const control = isObj(value) ? h("div", { class: "sub-card" }, objectFields(ctx, value, [...path, "*"])) : valueControl(ctx, obj, key, [...path, "*"]);
    return [key, group(key, control, removeButton(`Remove "${key}"`, () => (delete obj[key], ctx.rerender())))];
  });
  if (entries.length > 8) {
    const search = h("input", { type: "search", placeholder: "Filter by name or text…", attrs: { "aria-label": "Filter" } } as Record<string, unknown>) as HTMLInputElement;
    search.addEventListener("input", () => {
      const q = search.value.toLowerCase();
      for (const [key, el] of entries) el.hidden = !`${key} ${JSON.stringify(obj[key])}`.toLowerCase().includes(q);
    });
    box.append(search);
  }
  box.append(...entries.map((e) => e[1]));
  const input = h("input", { type: "text", placeholder: "new name" }) as HTMLInputElement;
  box.append(h("div", { class: "stack-row" }, input, addButton("Add", () => {
    const key = input.value.trim();
    if (!/^[A-Za-z0-9_.-]+$/.test(key) || key in obj) return input.focus();
    obj[key] = blankFor(ctx.game, [...path, "*"]);
    ctx.rerender();
  })));
  return box;
}

/** The fields of `obj` the hand-written form does not show, under "More fields". */
export function moreFields(ctx: Ctx, obj: Obj, known: string[], path: string[]): HTMLElement {
  const present = Object.keys(obj).filter((k) => !known.includes(k)).length;
  const fold = h("details", { class: "fold" }, h("summary", {}, "More fields", present ? h("span", { class: "count" }, String(present)) : null), objectFields(ctx, obj, path, { skip: known }));
  if (present) fold.open = true;
  return fold;
}

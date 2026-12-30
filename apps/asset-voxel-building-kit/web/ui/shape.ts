/// <reference lib="dom" />
/** The shape: every parameter of the recipe, by part (wall, roof, windows...). Only what differs from the default is saved. */
import { type EnvField, getParam, kitFields, setParam } from "@iso-engine/generator/voxelBuilding/model/fields.ts";
import type { KitConf, ParamValue } from "@iso-engine/generator/voxelBuilding/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, help, section, select } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { roles } from "./colors.ts";

type S = Studio<KitConf>;
/** The words some text parameters take, by path or by last name. */
const CHOICES: Record<string, string[]> = {
  "roof.kind": ["hip", "dome", "flat", "none"],
  "roof.panels": ["plain", "solar"],
  "kind": ["rails", "panel", "mesh", "bars"],
};
const isRange = (v: unknown): v is [number, number] => Array.isArray(v);
const show = (v: ParamValue): string => isRange(v) ? `${v[0]} to ${v[1]}` : v === true ? "yes" : v === false ? "no" : String(v);

export function shapeSections(s: S): HTMLElement[] {
  return kitFields(s.conf.archetype).map((g, i) => {
    const set = g.fields.filter((f) => getParam(s.conf.params, f.path) !== undefined).length;
    const title = g.key ? g.key[0].toUpperCase() + g.key.slice(1) : "General";
    return section(`secShape-${g.key || "general"}`, title, set ? `${set} changed` : "default", i === 0 || set > 0,
      i === 0 ? help("One number is always the same; a min and a max vary from one building to the next. In grey: the default.") : null,
      ...g.fields.map((f) => fieldRow(s, f)));
  });
}

function fieldRow(s: S, f: EnvField): HTMLElement {
  const value = getParam(s.conf.params, f.path), key = f.path.join("."), last = f.path[f.path.length - 1];
  const set = (v: ParamValue | undefined, live?: string) => s.edit((k) => k.params = setParam(k.params, f.path, v), live);
  let control: Node[];
  if (f.kind === "number") {
    const box = (v: number | undefined, def: string, title: string) => h("input", { type: "number", step: String(f.step), value: v === undefined ? "" : String(v), placeholder: def, title });
    const lo = box(isRange(value) ? value[0] : value as number | undefined, String(isRange(f.def) ? f.def[0] : f.def), "The value, or the least");
    const hi = box(isRange(value) ? value[1] : undefined, value === undefined && isRange(f.def) ? String(f.def[1]) : "max", "The most (empty: always the same)");
    const read = () => {
      const num = (x: string) => f.int ? Math.round(+x) : +x;
      if (lo.value === "" && hi.value === "") return set(undefined, key);
      const a = lo.value === "" ? Number(isRange(f.def) ? f.def[0] : f.def) : num(lo.value);
      if (hi.value === "") return set(a, key);
      const b = num(hi.value);
      set([Math.min(a, b), Math.max(a, b)], key);
    };
    for (const el of [lo, hi]) el.addEventListener("input", read), el.addEventListener("change", () => s.render());
    control = [lo, hi];
  } else if (f.kind === "bool") {
    const el = h("input", { type: "checkbox", checked: (value ?? f.def) === true });
    el.addEventListener("change", () => set(el.checked === f.def ? undefined : el.checked));
    control = [el];
  } else {
    const words = last === "role" ? roles(s.conf) : CHOICES[key] ?? CHOICES[last];
    if (words) control = [select([{ value: "", label: `${show(f.def)} (default)` }, ...words], String(value ?? ""), (v) => set(v || undefined))];
    else {
      const el = h("input", { type: "text", value: String(value ?? ""), placeholder: String(f.def) });
      el.addEventListener("change", () => set(el.value || undefined));
      control = [el];
    }
  }
  return h("div", { class: `k3-field${value === undefined ? "" : " is-set"}` },
    h("span", { class: "name", title: `${f.help ?? key}\nDefault: ${show(f.def)}` }, last),
    h("div", null, ...control),
    button("×", () => set(undefined), { class: "ico reset", title: `Back to the default: ${show(f.def)}` }),
    f.help ? help(f.help) : null);
}

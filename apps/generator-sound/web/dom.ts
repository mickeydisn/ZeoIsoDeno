/// <reference lib="dom" />
/** Small helpers of the Musique tab, in the look of the page. */
type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") e.className = String(v);
    else if (k in e && k !== "style" && k !== "list") (e as unknown as Record<string, unknown>)[k] = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : String(v));
  }
  e.append(...children.filter((c): c is Node | string => !!c));
  return e;
}

export const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export function pick(name: string, choices: readonly (readonly [string, string])[], value: string, set: (v: string) => void): HTMLSelectElement {
  const s = h("select", { "aria-label": name, onchange: () => set(s.value) }, ...choices.map(([v, t]) => h("option", { value: v }, t)));
  s.value = value;
  return s;
}

export interface Range {
  nom: string;
  min: number;
  max: number;
  pas?: number;
  unite?: string;
  aide?: string;
}
const said = (v: number) => String(Math.round(v * 100) / 100).replace(".", ",");

/** A slider as in the tab Sons: `set` while it moves. */
export function slider(d: Range, value: number, set: (v: number) => void): HTMLElement[] {
  const out = h("output", {}, `${said(value)} ${d.unite ?? ""}`), fill = (e: HTMLElement, v: number) => e.style.setProperty("--v", `${(v - d.min) / (d.max - d.min) * 100}%`);
  const input = h("input", { type: "range", min: d.min, max: d.max, step: d.pas ?? 0.01, "aria-label": d.nom, oninput: () => {
    out.textContent = `${said(+input.value)} ${d.unite ?? ""}`;
    fill(input, +input.value);
    set(+input.value);
  } });
  input.value = String(value);
  fill(input, value);
  const label = h("label", { class: "st-slider" }, h("span", {}, d.nom), input, out);
  return d.aide ? [label, h("p", { class: "help" }, d.aide)] : [label];
}

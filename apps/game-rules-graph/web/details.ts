/// <reference lib="dom" />
/** The panel of the selected node: its fields, its links, delete. Every change goes through `edit`. */
import { h } from "../../../libs/web/dom.ts";
import type { PhaseFiles } from "../../../libs/engine/game/phases.ts";
import type { Graph, GraphNode } from "./model/graph.ts";
import { addLink, deleteEntry, editableFields, removeLink, setField, setLinkAmount, usersOf } from "./model/edit.ts";
import { LINK_FIELDS, nodeTypeLabel, readLinkField } from "./model/links.ts";

export interface DetailsCtx {
  graph: Graph;
  files: PhaseFiles;
  /** Runs a change of the files, then redraws and checks. */
  edit: (change: () => void) => void;
  go: (id: string) => void;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** One editable value: text, number, checkbox, or JSON for lists and objects. */
function fieldRow(ctx: DetailsCtx, node: GraphNode, path: string, value: unknown): HTMLElement {
  const set = (v: unknown) => ctx.edit(() => setField(ctx.files, node, path, v));
  let input: HTMLElement;
  if (typeof value === "number") {
    input = h("input", { type: "number", step: "any", class: "grow", value: String(value), onchange: (e: Event) => {
      const v = (e.target as HTMLInputElement).valueAsNumber;
      if (Number.isFinite(v)) set(v);
    } });
  } else if (typeof value === "boolean") {
    input = h("input", { type: "checkbox", checked: value, onchange: (e: Event) => set((e.target as HTMLInputElement).checked) });
  } else if (typeof value === "string") {
    input = value.length > 40
      ? h("textarea", { class: "grow", rows: 3, value, onchange: (e: Event) => set((e.target as HTMLTextAreaElement).value) })
      : h("input", { type: "text", class: "grow", value, onchange: (e: Event) => set((e.target as HTMLInputElement).value) });
  } else {
    input = h("textarea", { class: "grow", rows: 2, value: JSON.stringify(value), onchange: (e: Event) => {
      const t = e.target as HTMLTextAreaElement;
      try {
        set(JSON.parse(t.value));
      } catch {
        t.setCustomValidity("Invalid JSON");
        t.reportValidity();
      }
    } });
  }
  return h("div", { class: "row" }, h("label", null, path), input);
}

const nameOf = (ctx: DetailsCtx, id: string) =>
  h("button", { class: "linkbtn grow", type: "button", title: id, onclick: () => ctx.go(id) }, ctx.graph.byId.get(id)?.label ?? `${id} (missing)`);

export function renderDetails(box: HTMLElement, ctx: DetailsCtx, node: GraphNode): void {
  const editable = editableFields(node.type);
  const linkPaths = new Set(editable.map((i) => LINK_FIELDS[i].path));
  box.replaceChildren(
    h("h2", null, `${nodeTypeLabel(node.type)} · age ${node.age}`),
    h("p", null, h("b", null, node.label)),
    h("p", { class: "note" }, `id: ${node.key} — file(s): ${node.files.join(", ")}`),
  );
  for (const [key, value] of Object.entries(node.entry)) {
    if (key === "id" || linkPaths.has(key)) continue;
    if (isObj(value)) {
      // one level of an object, link paths left to the link editors
      for (const [k, v] of Object.entries(value)) if (!linkPaths.has(`${key}.${k}`)) box.append(fieldRow(ctx, node, `${key}.${k}`, v));
    } else box.append(fieldRow(ctx, node, key, value));
  }
  const newKey = h("input", { type: "text", placeholder: "field", class: "grow" });
  const newValue = h("input", { type: "text", placeholder: "JSON value", class: "grow" });
  box.append(h("div", { class: "row" }, newKey, newValue, h("button", { class: "mini", type: "button", onclick: () => {
    const path = newKey.value.trim();
    if (!path || path === "id") return;
    let v: unknown = newValue.value;
    try {
      v = JSON.parse(newValue.value);
    } catch { /* plain text */ }
    ctx.edit(() => setField(ctx.files, node, path, v));
  } }, "Set field")));

  box.append(h("h2", null, "Links of this entry"));
  for (const i of editable) {
    const f = LINK_FIELDS[i];
    const values = readLinkField(node.entry, f);
    const root = node.entry[f.path.split(".")[0]];
    // a field of a part the entry does not have (no workshop, no extractor...) is not offered
    if (f.path.includes(".") && root === undefined) continue;
    box.append(h("div", { class: "note" }, `${f.kind} (${f.path})`));
    for (const v of values) {
      const n = f.shape === "stacks" || f.shape === "stack"
        ? h("input", { type: "number", min: "0", value: String(v.n ?? ""), onchange: (e: Event) => {
          const x = (e.target as HTMLInputElement).valueAsNumber;
          if (Number.isFinite(x)) ctx.edit(() => setLinkAmount(ctx.files, node, i, v.id, x));
        } })
        : null;
      box.append(h("div", { class: "row" }, nameOf(ctx, `${f.other}:${v.id}`), n,
        h("button", { class: "mini danger", type: "button", title: "Remove link", onclick: () => ctx.edit(() => removeLink(ctx.files, node, i, v.id)) }, "×")));
    }
    const others = ctx.graph.nodes.filter((o) => o.type === f.other && o.id !== node.id && !values.some((v) => v.id === o.key))
      .sort((a, b) => a.label.localeCompare(b.label));
    box.append(h("div", { class: "row" }, h("select", { class: "grow", onchange: (e: Event) => {
      const key = (e.target as HTMLSelectElement).value;
      if (key) ctx.edit(() => addLink(ctx.files, node, i, key));
    } }, h("option", { value: "" }, f.shape === "id" || f.shape === "stack" ? "Set…" : "Add…"), ...others.map((o) => h("option", { value: o.key }, `${o.label} (${o.key})`)))));
  }

  box.append(h("h2", null, "Other links"));
  const others = ctx.graph.edges.filter((e) => e.kind !== "age" && (e.from === node.id || e.to === node.id) && !(e.owner === node.id && editable.includes(e.field)));
  for (const e of others) {
    const other = e.from === node.id ? e.to : e.from;
    const f = e.field >= 0 ? LINK_FIELDS[e.field] : undefined;
    const owner = ctx.graph.byId.get(e.owner);
    box.append(h("div", { class: "row" }, h("span", { class: "note" }, `${e.from === node.id ? "→" : "←"} ${e.kind}${e.n !== undefined ? ` ×${e.n}` : ""}`), nameOf(ctx, other),
      f && !f.readonly && owner
        ? h("button", { class: "mini danger", type: "button", title: "Remove link", onclick: () => ctx.edit(() => removeLink(ctx.files, owner, e.field, ctx.graph.byId.get(e.owner === e.from ? e.to : e.from)!.key)) }, "×")
        : null));
  }

  if (["item", "recipe", "unlock"].includes(node.type)) {
    box.append(h("button", { class: "danger", type: "button", onclick: () => {
      const users = usersOf(ctx.graph, node);
      const warn = users.length ? `\nUsed by: ${users.slice(0, 12).join(", ")}. The server refuses to save broken links.` : "";
      if (confirm(`Delete ${node.id} from ${node.files.join(", ")}?${warn}`)) ctx.edit(() => deleteEntry(ctx.files, node));
    } }, "Delete entry"));
  }
}

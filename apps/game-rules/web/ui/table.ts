/// <reference lib="dom" />
/** Le tableau d'une partie : une ligne par objet, recette, bâtiment ou recherche. */
import { h } from "../../../../libs/web/dom.ts";
import type { Row, SectionId } from "../types.ts";
import type { Ctx } from "./context.ts";
import { itemName, shownSources } from "./context.ts";
import { stackLine } from "./forms.ts";
import { conditionText, fieldsAt, isObj, labelOf, lineLabel, type Obj, refOf, refOptions, roleLabel, summary } from "./schema.ts";
import { iconImg } from "./itemIcons.ts";
import { fixed, num } from "./labels.ts";

type Col = { title: string; cell: (r: Row, ctx: Ctx) => Node | string };

const nameCell = (iconId?: string) => (r: Row) => h("span", { class: "name-cell" }, iconId !== undefined ? iconImg(iconId || String(r.id), 28) : null, h("b", {}, String(r.name ?? r.id)), h("small", {}, String(r.id)));

/** The first three, then how many more; all of them on hover. */
const short = (all: string[]): Node | string =>
  all.length > 4 ? h("span", { title: all.join(", ") }, `${all.slice(0, 3).join(", ")} + ${all.length - 3} more`) : all.join(", ") || "—";

const COLUMNS: Partial<Record<SectionId, Col[]>> = {
  items: [
    { title: "Item", cell: (r) => nameCell("")(r) },
    { title: "Stack", cell: (r) => (r.tool ? "tool" : String(r.stack)) },
    { title: "Made by", cell: (r, c) => shownSources(c.chain.items.find((i) => i.id === r.id)?.sources ?? []).map((s) => s.label).join(", ") || "—" },
    { title: "Used for", cell: (r, c) => short(c.chain.items.find((i) => i.id === r.id)?.uses.map((u) => u.label) ?? []) },
  ],
  recipes: [
    { title: "Recipe", cell: (r) => nameCell(r.out?.id)(r) },
    { title: "Where", cell: (r, c) => (r.at === "hand" ? "by hand" : c.usable.builds?.find((b: Row) => b.id === r.at)?.name ?? r.at) },
    { title: "Inputs → output", cell: (r, c) => h("span", { class: "flow" }, stackLine(c, r.in), " → ", stackLine(c, r.out ? [r.out] : [])) },
    { title: "Seconds", cell: (r) => num(r.seconds) },
    { title: "Per minute", cell: (r) => (r.seconds > 0 ? fixed((r.out?.n ?? 1) * 60 / r.seconds) : "—") },
  ],
  builds: [
    { title: "Building", cell: (r) => h("span", { class: "name-cell" }, h("b", {}, String(r.name ?? r.id)), h("small", {}, String(r.id))) },
    { title: "Role", cell: (r) => roleLabel(String(r.role)) },
    { title: "Age", cell: (r) => String(r.age) },
    { title: "Cost", cell: (r, c) => stackLine(c, r.cost) },
    {
      title: "Rate",
      cell: (r, c) => {
        if (r.extractor) return `${num(r.extractor.perMin)} ${itemName(c, r.extractor.item)}/min`;
        if (r.workshop?.seconds > 0) return (r.workshop.out ?? []).map((o: Row) => `${fixed(o.n * 60 / r.workshop.seconds)} ${itemName(c, o.id)}/min`).join(", ");
        return "—";
      },
    },
  ],
  unlocks: [
    { title: "Research", cell: (r) => h("span", { class: "name-cell" }, h("b", {}, String(r.name ?? r.id)), h("small", {}, String(r.id))) },
    { title: "Cost", cell: (r, c) => stackLine(c, r.cost) },
    { title: "Seconds", cell: (r) => num(r.seconds) },
    {
      title: "Effects",
      cell: (r) => {
        const e = r.effects ?? {}, out: string[] = [];
        if (e.carry) out.push(`load ${e.carry}`);
        if (e.bag) out.push(`bag ${e.bag}`);
        if (e.builds?.length) out.push(`opens ${e.builds.length} building(s)`);
        return out.join(", ") || "—";
      },
    },
  ],
};

/** The columns of a section without hand-written ones: a title, then its most frequent fields. */
function dataColumns(section: SectionId, ctx: Ctx): Col[] {
  const named = (kind: Parameters<typeof refOptions>[0], id: string) => refOptions(kind, ctx.usable as Obj).find((o) => o[0] === id)?.[1].replace(/ \([^()]*\)$/, "") ?? id;
  const title = (r: Row) => String(r.name ?? r.text ?? r.id ?? [r.sheet, r.label].filter(Boolean).join(" · "));
  const used = ["id", "name", "text", "sheet", "label"];
  const fields = fieldsAt(ctx.game, [section, "[]"]).filter((f) => !used.includes(f.key)).sort((a, b) => b.count - a.count).slice(0, 4);
  return [
    { title: "Entry", cell: (r) => h("span", { class: "name-cell" }, h("b", {}, title(r)), r.id !== undefined ? h("small", {}, String(r.id)) : null) },
    ...fields.map((f): Col => ({
      title: labelOf(f.key),
      cell: (r) => {
        const v = r[f.key];
        if ((f.key === "when" || f.key === "auto") && v) return conditionText(v, named);
        if (f.key === "line" && v) return lineLabel(String(v));
        const ref = refOf(f.key, v, r);
        if (ref) return Array.isArray(v) ? v.map((x) => named(ref, String(x))).join(", ") || "—" : named(ref, String(v));
        const pile = (x: unknown) => isObj(x) && typeof x.id === "string" && typeof x.n === "number";
        if (pile(v)) return stackLine(ctx, [v]);
        if (Array.isArray(v) && v.length && v.every(pile)) return stackLine(ctx, v);
        if (Array.isArray(v) && v.length && v.every(isObj)) return `${v.length} entries`;
        return summary(v);
      },
    })),
  ];
}

export function renderTable(section: SectionId, ctx: Ctx, rows: Row[], selected: number, onSelect: (i: number) => void): HTMLElement {
  const cols = COLUMNS[section] ?? dataColumns(section, ctx);
  const body = h("tbody", {});
  rows.forEach((r, i) => {
    const tr = h("tr", { class: i === selected ? "is-selected" : "", tabIndex: 0, dataset: { row: String(i) } });
    for (const c of cols) tr.append(h("td", {}, c.cell(r, ctx)));
    tr.addEventListener("click", () => onSelect(i));
    tr.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(i)));
    body.append(tr);
  });
  if (!rows.length) body.append(h("tr", {}, h("td", { colSpan: cols.length, class: "empty" }, "Nothing here yet. Use \"Add\" above.")));
  return h("table", { class: "rows" }, h("thead", {}, h("tr", {}, ...cols.map((c) => h("th", {}, c.title)))), body);
}

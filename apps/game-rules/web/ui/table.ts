/// <reference lib="dom" />
/** Le tableau d'une partie : une ligne par objet, recette, bâtiment ou recherche. */
import { h } from "../../../../libs/web/dom.ts";
import type { Row, SectionId } from "../types.ts";
import type { Ctx } from "./context.ts";
import { itemName, shownSources } from "./context.ts";
import { stackLine } from "./forms.ts";
import { iconImg } from "./itemIcons.ts";
import { fr, num, roleLabel } from "./labels.ts";

type Col = { title: string; cell: (r: Row, ctx: Ctx) => Node | string };

const nameCell = (iconId?: string) => (r: Row) => h("span", { class: "name-cell" }, iconId !== undefined ? iconImg(iconId || String(r.id), 28) : null, h("b", {}, String(r.name ?? r.id)), h("small", {}, String(r.id)));

const COLUMNS: Partial<Record<SectionId, Col[]>> = {
  items: [
    { title: "Objet", cell: (r) => nameCell("")(r) },
    { title: "Pile", cell: (r) => (r.tool ? "outil" : String(r.stack)) },
    { title: "Fait par", cell: (r, c) => shownSources(c.chain.items.find((i) => i.id === r.id)?.sources ?? []).map((s) => s.label).join(", ") || "—" },
    { title: "Sert à", cell: (r, c) => c.chain.items.find((i) => i.id === r.id)?.uses.map((u) => u.label).join(", ") || "—" },
  ],
  recipes: [
    { title: "Recette", cell: (r) => nameCell(r.out?.id)(r) },
    { title: "Où", cell: (r, c) => (r.at === "hand" ? "à la main" : c.usable.builds?.find((b: Row) => b.id === r.at)?.name ?? r.at) },
    { title: "Ingrédients → résultat", cell: (r, c) => h("span", { class: "flow" }, stackLine(c, r.in), " → ", stackLine(c, r.out ? [r.out] : [])) },
    { title: "Secondes", cell: (r) => num(r.seconds) },
    { title: "Par minute", cell: (r) => (r.seconds > 0 ? fr((r.out?.n ?? 1) * 60 / r.seconds) : "—") },
  ],
  builds: [
    { title: "Bâtiment", cell: (r) => h("span", { class: "name-cell" }, h("b", {}, String(r.name ?? r.id)), h("small", {}, String(r.id))) },
    { title: "Rôle", cell: (r) => roleLabel(String(r.role)) },
    { title: "Âge", cell: (r) => String(r.age) },
    { title: "Coût", cell: (r, c) => stackLine(c, r.cost) },
    {
      title: "Débit",
      cell: (r, c) => {
        if (r.extractor) return `${num(r.extractor.perMin)} ${itemName(c, r.extractor.item)}/min`;
        if (r.workshop?.seconds > 0) return (r.workshop.out ?? []).map((o: Row) => `${fr(o.n * 60 / r.workshop.seconds)} ${itemName(c, o.id)}/min`).join(", ");
        return "—";
      },
    },
  ],
  unlocks: [
    { title: "Recherche", cell: (r) => h("span", { class: "name-cell" }, h("b", {}, String(r.name ?? r.id)), h("small", {}, String(r.id))) },
    { title: "Coût", cell: (r, c) => stackLine(c, r.cost) },
    { title: "Secondes", cell: (r) => num(r.seconds) },
    {
      title: "Effets",
      cell: (r) => {
        const e = r.effects ?? {}, out: string[] = [];
        if (e.carry) out.push(`charge ${e.carry}`);
        if (e.bag) out.push(`sac ${e.bag}`);
        if (e.builds?.length) out.push(`ouvre ${e.builds.length} bâtiment(s)`);
        return out.join(", ") || "—";
      },
    },
  ],
};

export function renderTable(section: SectionId, ctx: Ctx, rows: Row[], selected: number, onSelect: (i: number) => void): HTMLElement {
  const cols = COLUMNS[section] ?? [];
  const body = h("tbody", {});
  rows.forEach((r, i) => {
    const tr = h("tr", { class: i === selected ? "is-selected" : "", tabIndex: 0, dataset: { row: String(i) } });
    for (const c of cols) tr.append(h("td", {}, c.cell(r, ctx)));
    tr.addEventListener("click", () => onSelect(i));
    tr.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(i)));
    body.append(tr);
  });
  if (!rows.length) body.append(h("tr", {}, h("td", { colSpan: cols.length, class: "empty" }, "Rien ici pour l'instant. Utilise « Ajouter » ci-dessus.")));
  return h("table", { class: "rows" }, h("thead", {}, h("tr", {}, ...cols.map((c) => h("th", {}, c.title)))), body);
}

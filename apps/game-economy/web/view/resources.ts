/** Tab "Ressources": the table of items (filters, search) and the two trees of the selected item. Pure: strings. */
import type { ChainResult } from "../../../../libs/engine/game/chain.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { FlagCode, ResourceRow } from "../model/resources.ts";
import { obtainTree, useTree, type ObtainNode, type UseNode } from "../model/trees.ts";
import { esc, fmt, FLAG_LABEL, VIA_LABEL, htmlTable } from "./html.ts";

export interface ResourceFilter {
  /** null: every age. */
  age: number | null;
  flag: FlagCode | "";
  q: string;
}

export function filterRows(rows: ResourceRow[], f: ResourceFilter): ResourceRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) =>
    (f.age === null || r.firstAge === f.age) &&
    (!f.flag || r.flags.includes(f.flag)) &&
    (!q || r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)));
}

/** The table: one row per item; a click (data-item) opens its trees. */
export function resourcesTable(rows: ResourceRow[], selected: string | null): string {
  if (!rows.length) return `<p class="empty">Aucun objet ne correspond.</p>`;
  const body = rows.map((r) => {
    const cont = r.consumers.filter((c) => c.kind === "continuous").length;
    const once = r.consumers.filter((c) => c.kind === "once").length;
    const producers = r.producers.filter((p) => p.perMin > 0 || p.kind === "hand").map((p) => p.label);
    return `<tr class="${r.id === selected ? "sel" : ""}" data-item="${esc(r.id)}"><td>${esc(r.name)}<small>${esc(r.id)}</small></td><td>${r.firstAge}</td><td>${esc(producers.join(", ") || "—")}</td><td>${cont}</td><td>${once}</td><td>${r.flags.map((f) => `<span class="flag ${f}">${esc(FLAG_LABEL[f])}</span>`).join(" ")}</td></tr>`;
  });
  return htmlTable(["Objet", "Âge", "Qui le fait", "Usages suivis", "Usages une fois", "Signaux"], body, "res-table");
}

/** The obtain tree: each maker, with its building and rate, then its ingredients down to the raw resources. */
function obtainHtml(n: ObtainNode): string {
  if (n.cut) return `<li class="node cut"><span class="node-link" data-item="${esc(n.id)}">${esc(n.name)}</span> <em>(boucle, coupée)</em></li>`;
  const makers = n.makers.length
    ? n.makers.map((m) => `<li class="maker ${m.kind}"><span class="maker-label">${esc(m.label)}</span> <span class="rate">${m.perMin > 0 ? `${fmt(m.perMin)} / min` : "trouvé, pas fabriqué"}</span>${m.inputs.length ? `<ul>${m.inputs.map((i) => `<li class="input"><span class="rate">${fmt(i.perMin)} / min de </span>${obtainHtml(i.node)}</li>`).join("")}</ul>` : ""}</li>`).join("")
    : `<li class="maker none">personne ne le fait : ressource brute ou à trouver</li>`;
  return `<li class="node"><span class="node-link" data-item="${esc(n.id)}">${esc(n.name)}</span><ul class="makers">${makers}</ul></li>`;
}

/** The use tree: each use with its age and rate, then the items it makes and their uses in turn. */
function useHtml(n: UseNode): string {
  if (n.cut) return `<li class="node cut"><span class="node-link" data-item="${esc(n.id)}">${esc(n.name)}</span> <em>(boucle, coupée)</em></li>`;
  const lines = n.uses.length
    ? n.uses.map((u) => `<li class="use ${u.kind}"><span class="rate">${u.kind === "continuous" && u.perMin !== null ? `${fmt(u.perMin)} / min` : `${fmt(u.n, 0)} une fois`}</span> ${esc(u.label)} <small>(${esc(VIA_LABEL[u.via] ?? u.via)}, âge ${u.age})</small>${u.outputs.length ? `<ul>${u.outputs.map(useHtml).join("")}</ul>` : ""}</li>`).join("")
    : `<li class="use none">rien ne s'en sert</li>`;
  return `<li class="node"><span class="node-link" data-item="${esc(n.id)}">${esc(n.name)}</span><ul class="uses">${lines}</ul></li>`;
}

/** The two trees of the selected item. */
export function itemTrees(rules: Rules, ch: ChainResult, item: string): string {
  const name = rules.items.find((i) => i.id === item)?.name ?? item;
  const obtain = obtainTree(rules, ch, item);
  const use = useTree(rules, ch, item);
  return `<section class="trees"><h2>${esc(name)} <small>${esc(item)}</small></h2>
    <div class="tree"><h3>Comment l'obtenir</h3><ul class="root">${obtainHtml(obtain)}</ul></div>
    <div class="tree"><h3>À quoi ça sert</h3><ul class="root">${useHtml(use)}</ul></div></section>`;
}

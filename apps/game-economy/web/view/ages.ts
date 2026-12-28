/** Tab "Âges": the village of one age (buildings, params), its KPIs, its flows per minute and its one-off demand. Pure. */
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { AgeDemand } from "../model/resources.ts";
import type { BonusRow } from "../model/bonuses.ts";
import type { GrowUnits } from "../model/homes.ts";
import { type VillageParams, type VillageReport } from "../model/village.ts";
import { esc, fmt, htmlTable, panel, table } from "./html.ts";

export interface AgeState {
  age: number;
  counts: Record<string, number>;
  growth: Record<string, GrowUnits[]>;
  params: VillageParams;
}

export interface AgeResult {
  report: VillageReport;
  demand: AgeDemand;
  bonuses: BonusRow[];
}

const GRADES = ["apprenti", "compagnon", "maître"];

/** The buildings a village of this age can hold: workplaces, homes and growing buildings (their parts are in the list too). */
export function buildingsOf(rules: Rules, age: number) {
  return rules.builds
    .filter((b) => !b.tableOf && b.age <= age && (!!b.workshop || !!b.extractor || !!b.planter || !!b.grows || (b.houses ?? 0) > 0))
    .sort((a, b) => a.age - b.age || a.name.localeCompare(b.name));
}

const kpi = (label: string, value: string, cls = "") => `<div class="kpi ${cls}"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;

function kpis(r: VillageReport): string {
  return `<div class="kpis">
    ${kpi("Lits", fmt(r.beds, 0))}
    ${kpi("Habitants", fmt(r.population, 0))}
    ${kpi("Places de travail", fmt(r.places, 0))}
    ${kpi("Personnes voulues au travail", fmt(r.wanted, 0))}
    ${kpi("Postes sans personne", fmt(r.missingWorkers, 0), r.missingWorkers > 0 ? "bad" : "")}
    ${kpi("Lits sans travail", fmt(r.surplusBeds, 0), r.surplusBeds > 0 ? "warn" : "")}
    ${kpi("Porteurs", fmt(r.carriers, 0))}
    ${kpi("Stable", r.stable ? "oui" : "non", r.stable ? "ok" : "bad")}
  </div>`;
}

function flowsTable(r: VillageReport): string {
  const rows = r.flows.map((f) => {
    const short = f.consumed > 0 && f.net < 0;
    return `<tr class="${short ? "deficit" : ""}"><td>${esc(f.name)}<small>${esc(f.id)}</small></td><td>${fmt(f.produced)}</td><td>${fmt(f.consumed)}</td><td>${fmt(f.net)}</td></tr>`;
  });
  return htmlTable(["Objet", "Produit / min", "Consommé / min", "Net / min"], rows, "flows");
}

function demandHtml(rules: Rules, d: AgeDemand): string {
  const name = (id: string) => rules.items.find((i) => i.id === id)?.name ?? id;
  if (!d.once.length) return `<p class="empty">Rien à payer une fois à cet âge.</p>`;
  return table(["Objet", "Pièces une fois", "Brut (ressources de base)"], d.once.map((s) => [esc(name(s.id)), fmt(s.n, 0), esc(d.raw.map((r) => `${name(r.id)} ${fmt(r.n, 0)}`).join(", "))]), "demand");
}

function buildingsEditor(rules: Rules, s: AgeState): string {
  const rows = buildingsOf(rules, s.age).map((b) => {
    const hidden = b.hidden ? " <em>(pièce)</em>" : "";
    const role = b.workshop ? "atelier" : b.extractor ? "poste" : b.planter ? "plantation" : b.grows ? "bâtiment qui pousse" : "maison";
    const lodge = (b.houses ?? 0) > 0 ? ` · ${b.houses} lits` : "";
    return `<tr><td>${esc(b.name)}${hidden}<small>${esc(b.id)} · âge ${b.age} · ${role}${lodge}</small></td><td><input type="number" min="0" max="99" step="1" data-build="${esc(b.id)}" value="${s.counts[b.id] ?? 0}"></td></tr>`;
  });
  return htmlTable(["Bâtiment", "Nombre"], rows, "counts");
}

function paramsForm(rules: Rules, p: VillageParams): string {
  const diffs = (rules.difficulties ?? []).map((d) => `<option value="${esc(d.id)}"${d.id === p.difficulty ? " selected" : ""}>${esc(d.name ?? d.id)}</option>`).join("");
  const grades = GRADES.map((g, i) => `<option value="${i}"${i === p.grade ? " selected" : ""}>${g}</option>`).join("");
  const bought = new Set(p.unlocks);
  const bonuses = rules.unlocks.filter((u) => Object.keys(u.effects).some((k) => ["carry", "walk", "posts", "houses", "fed"].includes(k)))
    .map((u) => `<label class="check"><input type="checkbox" data-unlock="${esc(u.id)}"${bought.has(u.id) ? " checked" : ""}>${esc(u.name)}</label>`).join("");
  return `<div class="params-form">
    <label>Difficulté <select id="pDifficulty">${diffs}</select></label>
    <label class="check"><input type="checkbox" id="pWinter"${p.winter ? " checked" : ""}>Hiver</label>
    <label>Distance réserve (cases) <input type="number" id="pDistance" min="0" max="80" step="1" value="${p.distance}"></label>
    <label>Niveau des gens <select id="pGrade">${grades}</select></label>
    <label class="check"><input type="checkbox" id="pFed"${p.fed ? " checked" : ""}>Village nourri</label>
    <label>Bonus des maisons (0 à 0,15) <input type="number" id="pHome" min="0" max="0.5" step="0.01" value="${p.homeBonus}"></label>
    <details><summary>Recherches bonus achetées (${p.unlocks.length})</summary><div class="checks">${bonuses}</div></details>
  </div>`;
}

function bonusTable(rows: BonusRow[]): string {
  if (!rows.length) return `<p class="empty">Aucune recherche de bonus à cet âge.</p>`;
  return table(["Recherche", "Effet", "Sans", "Avec", "Porteurs sans / avec", "Stable sans / avec"],
    rows.map((b) => [esc(b.name), esc(b.effects.join(", ")), `${fmt(b.without.beds, 0)} lits`, `${fmt(b.with.beds, 0)} lits`,
      `${fmt(b.without.carriers, 0)} / ${fmt(b.with.carriers, 0)}`, `${b.without.stable ? "oui" : "non"} / ${b.with.stable ? "oui" : "non"}`]), "bonuses");
}

/** The whole tab: age selector, the buttons of the presets, the editor, the KPIs, the flows, the demand, the bonuses. */
export function agesTab(rules: Rules, s: AgeState, r: AgeResult): string {
  const ages = rules.ages.map((a) => `<option value="${a.id}"${a.id === s.age ? " selected" : ""}>Âge ${a.id}</option>`).join("");
  return `<section class="ages">
    <div class="toolbar"><label>Âge <select id="ageSelect">${ages}</select></label>
      <button id="btnDefault" type="button">village par défaut</button>
      <button id="btnBalanced" type="button">village équilibré</button></div>
    ${kpis(r.report)}
    <div class="two">
      <div><h2>Bâtiments</h2>${panel("Nombre de chaque bâtiment", buildingsEditor(rules, s), true)}
        <h2>Paramètres</h2>${paramsForm(rules, s.params)}</div>
      <div><h2>Flux par minute</h2>${flowsTable(r.report)}
        <h2>Usages une fois de l'âge</h2>${demandHtml(rules, r.demand)}</div>
    </div>
    <h2>Effet de chaque recherche bonus</h2>${bonusTable(r.bonuses)}
  </section>`;
}

/** Tab "Maisons": beds per home (base, max growth, bonuses), cost per bed, and beds against job places per age. Pure. */
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { AgeBeds, HomeRow } from "../model/homes.ts";
import { esc, fmt, htmlTable } from "./html.ts";

export function homesTable(rules: Rules, rows: HomeRow[]): string {
  const name = (id: string) => rules.items.find((i) => i.id === id)?.name ?? id;
  const body = rows.map((h) => {
    const grow = h.growUnits.length ? h.growUnits.map((u) => `${esc(u.kind)} × ${u.n}`).join(", ") : "—";
    const bonus = h.bedsAtMax - h.houses;
    const cls = h.outlier ? ` class="outlier ${h.outlier}"` : "";
    return `<tr${cls}><td>${esc(h.name)}${h.piece ? " <em>(pièce)</em>" : ""}<small>${esc(h.id)}</small></td><td>${h.age}</td><td>${fmt(h.houses, 0)}</td><td>${esc(grow)}</td><td>+${fmt(bonus, 0)}</td><td>${fmt(h.bedsAtMax, 0)}</td><td>${fmt(h.rawTotal, 0)}</td><td>${fmt(h.costPerBed)}${h.outlier ? ` <span class="tag">${h.outlier === "dear" ? "cher" : "bon marché"}</span>` : ""}</td><td>${esc(h.raw.map((r) => `${name(r.id)} ${fmt(r.n, 0)}`).join(", "))}</td></tr>`;
  });
  return htmlTable(["Maison", "Âge", "Lits de base", "Croissance au max", "Lits gagnés", "Lits au max", "Ressources brutes", "Par lit", "Détail"], body, "homes");
}

/** Beds against job places, one row per age: the bars are CSS widths (share of the largest value). */
export function bedsBars(rows: AgeBeds[]): string {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.beds, r.places)));
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(1)}%`;
  return `<div class="bars">${rows.map((r) => {
    const cls = r.excess < 0 ? "short" : r.excess > r.places * 0.5 ? "idle" : "";
    return `<div class="bar-row ${cls}"><span class="bar-age">Âge ${r.age}</span>
      <div class="bar-pair"><div class="bar beds" style="width:${pct(r.beds)}"></div><span>${fmt(r.beds, 0)} lits</span>
      <div class="bar places" style="width:${pct(r.places)}"></div><span>${fmt(r.places, 0)} places</span></div>
      <span class="excess">${r.excess >= 0 ? `+${fmt(r.excess, 0)} lits sans travail` : `${fmt(r.excess, 0)} places sans lit`}</span></div>`;
  }).join("")}</div>`;
}

export function homesTab(rules: Rules, rows: HomeRow[], ages: AgeBeds[]): string {
  return `<section class="homes"><h2>Lits par âge</h2><p class="note">Un de chaque maison et un de chaque poste ou atelier disponibles à l'âge : les lits contre les places de travail.</p>${bedsBars(ages)}
    <h2>Maisons</h2><p class="note">En orange ou bleu : le coût par lit est plus du double, ou la moitié, de la médiane des maisons du même âge.</p>${homesTable(rules, rows)}</section>`;
}

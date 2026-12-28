/** Tab "Science": the researches of an age, the vials and their chains, teaching against production, the bonus effects. Pure. */
import type { ScienceAge, ScienceOptions } from "../model/science.ts";
import { esc, fmt, panel, table } from "./html.ts";

export function scienceInputs(o: ScienceOptions, ages: { id: number }[]): string {
  return `<div class="params-form">
    <label>Âge <select id="sAge">${ages.map((a) => `<option value="${a.id}">Âge ${a.id}</option>`).join("")}</select></label>
    <label>Écoles <input type="number" id="sSchools" min="0" max="20" step="1" value="${o.schools ?? 1}"></label>
    <label>Personnes par école <input type="number" id="sWorkers" min="1" max="3" step="1" value="${o.workers ?? 1}"></label>
    <label>Producteurs par couleur <input type="number" id="sProducers" min="1" max="30" step="1" value="${o.producers ?? 1}"></label>
    <label class="check"><input type="checkbox" id="sBag"${o.bag ? " checked" : ""}>Le sac enseigne (joueur)</label>
    <label>Bonus des maisons <input type="number" id="sHome" min="0" max="0.5" step="0.01" value="${o.homeBonus ?? 0}"></label>
  </div>`;
}

const minutes = (m: number | null) => (m === null ? "jamais (rien ne le fait)" : `${fmt(m)} min`);

function chainTable(s: ScienceAge): string {
  return table(["Couleur", "Vials nécessaires", "Fait par", "Vials / min", "Temps pour tous", "Brut d'un vial"],
    s.vials.map((v) => [esc(v.name), fmt(v.needed, 0), esc(v.producer ?? "rien"), fmt(v.perMin), minutes(v.minutes),
      esc(v.rawCost.map((r) => `${r.id} ${fmt(r.n, 0)}`).join(", ") || "—")]), "vials");
}

function researchTable(s: ScienceAge): string {
  if (!s.research.length) return `<p class="empty">Aucune recherche de science à cet âge.</p>`;
  return table(["Recherche", "Vials", "Effets"], s.research.map((r) => [esc(r.name), fmt(r.count, 0), esc(r.effects.join(", ") || "—")]), "research");
}

/** Teaching against production, the bottleneck and what the chain does once the research is done. */
function paceHtml(s: ScienceAge): string {
  const t = s.teachers;
  const teachers = `${t.bag ? "le sac" : "pas de sac"} · ${t.schools.length} école(s) × ${t.schools[0]?.workers ?? 0} personne(s)`;
  const bottleneck = s.bottleneck === "teaching" ? "l'enseignement" : s.bottleneck === "production" ? "la production des vials" : "—";
  const after = s.bottleneck === "teaching" && s.chainIdleMin !== null
    ? `La chaîne des vials attend les élèves : elle est à l'arrêt ${fmt(s.chainIdleMin)} min sur ${fmt(s.finishMin)} min.`
    : s.bottleneck === "production" && s.teachersIdleMin !== null
      ? `Les élèves attendent les vials : ils sont à l'arrêt ${fmt(s.teachersIdleMin)} min.`
      : "Pas de goulot : les deux tournent ensemble.";
  return `<dl class="pace">
    <dt>Enseignement</dt><dd>${fmt(s.teachPerMin)} vials / min (${esc(teachers)}) : ${minutes(s.teachMin)}</dd>
    <dt>Production</dt><dd>le plus lent des couleurs : ${minutes(s.prodMin)}</dd>
    <dt>Fin de l'âge</dt><dd>${minutes(s.finishMin)}</dd>
    <dt>Goulot</dt><dd>${esc(bottleneck)}</dd>
    <dt>Après la recherche</dt><dd>La chaîne finit à ${minutes(s.productionIdleAfterMin)}, puis tourne à vide. ${esc(after)}</dd>
  </dl>`;
}

/** The effect of the bonuses of the ages up to this one on the pace: without, then with. */
function bonusHtml(without: ScienceAge, withB: ScienceAge): string {
  return table(["Mesure", "Sans bonus", "Avec bonus"], [
    ["Enseignement", minutes(without.teachMin), minutes(withB.teachMin)],
    ["Production (le plus lent)", minutes(without.prodMin), minutes(withB.prodMin)],
    ["Fin de l'âge", minutes(without.finishMin), minutes(withB.finishMin)],
  ], "bonus-pace");
}

export function scienceTab(o: ScienceOptions, ages: { id: number }[], s: ScienceAge, bonus: { without: ScienceAge; with: ScienceAge }): string {
  return `<section class="science">
    ${scienceInputs(o, ages)}
    <h2>Couleurs et chaînes</h2>${chainTable(s)}
    <h2>Recherches de l'âge</h2>${researchTable(s)}
    <h2>Enseignement et production</h2>${paceHtml(s)}
    ${panel("Effet des bonus (avant / après)", bonusHtml(bonus.without, bonus.with), true)}
  </section>`;
}

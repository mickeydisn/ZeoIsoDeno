/** The scenario inputs of the proposal tab (editable; the page recomputes on change). Every value escaped. Pure. */
import { SCENARIO_NUMBERS, type Scenario } from "../model/scenario.ts";
import { esc } from "./html.ts";

const LABELS: Record<string, string> = {
  cityCap: "Lits maximum par ville",
  workplacesPerQuarter: "Postes par quartier (max)",
  demandFactor: "Facteur de consommation",
  distance: "Distance entre villes (tuiles)",
  occupancy: "Occupation cible des villes",
  malus: "Malus hors tier (0 à 1)",
  maxGap: "Écart de tier permis",
  networkStep: "Bonus réseau par bien importé",
  networkMax: "Bonus réseau maximum",
  foodRate: "Repas par habitant et par min",
  goodsRate: "Bien du foyer par habitant et par min",
  upkeepRate: "Entretien par poste et par min",
  vialRate: "Fioles par couleur et par min (école)",
  schools: "Écoles",
  marketFoodCut: "Quartier du marché : repas en moins",
  smokeBonus: "Quartier fumées : vitesse des fours",
  waterBonus: "Bord de l'eau : vitesse de la pêche",
  craftBonus: "Quartier des artisans : vitesse",
};

/** The form: one number input per scenario value (data-sc = its key). */
export function scenarioForm(sc: Scenario): string {
  const inputs = SCENARIO_NUMBERS.map((k) => `<label>${esc(LABELS[k] ?? k)} <input type="number" data-sc="${esc(k)}" min="0" step="any" value="${esc(sc[k])}"></label>`);
  return `<div class="scen">
    <h3>Scénario (la proposition, éditable)</h3>
    <div class="params-form">${inputs.join("")}</div>
    <p class="note">Tout est calculé par le modèle à partir de ces valeurs. Les règles du jeu ne sont pas modifiées.</p>
  </div>`;
}

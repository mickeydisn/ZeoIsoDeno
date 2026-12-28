/**
 * The "Proposition" tab: the scenario, then the sections of the spec (facts, quarter -> city -> network, age by age,
 * flows, workload, resources, changes, questions, limits). Every number comes from the model (report.ts). Pure.
 */
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { ProposalReport, AgeReport } from "../model/report.ts";
import { QUARTER_RULES } from "../model/quarters.ts";
import { BIOMES } from "../model/cities.ts";
import type { PlanRow } from "../model/proposal.ts";
import { esc, fmt, htmlTable } from "./html.ts";
import { scenarioForm } from "./proposalForm.ts";
import { cityCards, diagram, flowsTable } from "./proposalAges.ts";

export interface ProposalUi {
  /** The age of parts 3 and 4 (1..7). */
  age: number;
}

const itemName = (rules: Rules) => (id: string) => rules.items.find((i) => i.id === id)?.name ?? id;
const pct = (x: number) => `${fmt(x * 100, 0)} %`;

/** Part 1: what the game does today (facts from libs/engine/game/quarters.ts, towns.ts, settings). */
function part1(): string {
  return `<h3>1. Ce que le jeu fait déjà</h3>
  <ul>
    <li>Quartiers (rayon 6 cases, le premier qui correspond gagne) : fumées (les nouveaux arrivants sans emploi ne montent pas), marché (+1 lit par maison), bord de l'eau (arrivée 10 % plus vite), jardins (+0,05 leçon par min et maison, 1 au plus), artisans (3 ateliers : +10 % de vitesse). Pas de limite d'âge.</li>
    <li>Quartiers composés grow_* (maisons, recherche, récolte, artisanat, stock, ferme) : séparés des quartiers ci-dessus.</li>
    <li>Villes et liens existent (towns.ts, townLife.ts) mais sont coupés : settings.townTransport = false (âge 5). Liens : porteurs 4, cheval 12, bateau 30, train 60, train électrique 90, avion 60 (charge par voyage).</li>
    <li>Spécialités de ville par biome : forêt bois, collines minerai de fer, montagne cuivre, prairie et plaine céréales, côte poisson, désert sable. maxTowns 3.</li>
    <li>Aucune limite de 60 dans le code, et pas de main-d'œuvre partagée entre bâtiments.</li>
  </ul>`;
}

/** Part 2: the quarter types (existing or proposed) and the chain quarter -> city -> network. */
function part2(): string {
  const rows = QUARTER_RULES.map((q) => `<tr><td>${esc(q.name)}</td><td>${esc(q.condition)}</td><td>${esc(q.bonus)}</td><td>${esc(q.status)}</td></tr>`);
  return `<h3>2. Le fonctionnement proposé : Quartier, Ville, Réseau</h3>
  <p>Un quartier : des maisons et au plus N postes. Ses habitants partagent leur temps entre ses postes : un poste qui prend 0,2 de bâtiment prend 0,2 de personne. Personnes du quartier = arrondi supérieur de la somme des charges. Une ville : 60 lits au plus, dans un biome. Le réseau : plusieurs villes, reliées ; chaque bien importé donne de la vitesse à la ville qui l'importe.</p>
  ${htmlTable(["Quartier", "Condition", "Bonus", "Statut"], rows)}`;
}

/** Part 3 and 4 for the chosen age: the city cards, the diagram, the flows. */
function parts34(rep: ProposalReport, ar: AgeReport, ui: ProposalUi, rules: Rules): string {
  const name = itemName(rules);
  const sel = `<label>Âge <select id="pAge">${rep.ages.map((a) => `<option value="${a.age}"${a.age === ui.age ? " selected" : ""}>Âge ${a.age}</option>`).join("")}</select></label>`;
  const net = ar.solved.net ?? ar.net;
  const solvedNote = ar.solved.factor !== null ? `Vue au facteur résolu : ×${fmt(ar.solved.factor, 2)} (occupation cible).` : `Vue au facteur 1 (pas de facteur résolu : ${esc(ar.solved.reason)}).`;
  const occ = ar.solved.factor !== null ? `Occupation des villes ouvertes au facteur résolu : ${pct(ar.solved.occMin)} à ${pct(ar.solved.occMax)}.` : "";
  return `<h3>3. Âge par âge</h3>
  <div class="toolbar">${sel}</div>
  <p>Villes ouvertes : ${fmt(net.citiesOpen, 0)}. Villes utilisées : ${fmt(net.citiesUsed, 0)}. ${occ} ${solvedNote}${net.diverged ? " <strong class=\"warn\">La boucle diverge : chiffres non fiables.</strong>" : ""}</p>
  ${cityCards(net, rep.sc.cityCap, name)}
  <h3>4. Échanges</h3>
  ${diagram(net)}
  ${flowsTable(net, name)}`;
}

/** Part 5: the workload, the three-way comparison and the solved factor, for every age. */
function part5(rep: ProposalReport): string {
  const rows = rep.ages.map((a) => {
    const c = a.compare, s = a.solved;
    const factor = s.factor === null ? "—" : `×${fmt(s.factor, 2)}`;
    const after = s.net && Number.isFinite(s.net.persons) ? fmt(s.net.persons, 0) : "—";
    return `<tr><td>Âge ${a.age}</td><td>${fmt(c.todayBeds, 0)} lits / ${fmt(c.todayWorkplaces, 0)} postes</td><td>${fmt(c.onePerBuilding, 0)}</td><td>${fmt(c.shared, 0)}</td><td>${fmt(c.citiesOpen, 0)}</td><td>${factor}</td><td>${after} (cible ${fmt(s.target, 0)})</td></tr>`;
  });
  const lines = rep.ages.map((a) => {
    if (a.solved.factor === null) return `<li>Âge ${a.age} : ${esc(a.solved.reason)}.</li>`;
    return `<li>Âge ${a.age} : pour occuper les villes à ${pct(rep.sc.occupancy)}, il faut consommer ${fmt(a.solved.factor, 2)} fois plus (ou produire ${fmt(a.solved.factor, 2)} fois plus lentement).</li>`;
  });
  return `<h3>5. Charge de travail</h3>
  ${htmlTable(["Âge", "Aujourd'hui (lits / postes)", "Une personne par bâtiment", "Partage par quartier (facteur 1)", "Villes", "Facteur résolu", "Personnes au facteur résolu"], rows)}
  <ul>${lines.join("")}</ul>
  <p class="note">Les lits d'aujourd'hui sont ceux des maisons à leur maximum. Le facteur de consommation multiplie les rythmes de repas, de biens, d'entretien et de fioles.</p>`;
}

/** Part 6: every item, its class today and proposed, its use. */
function part6(plan: PlanRow[]): string {
  const rows = plan.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.id)}</td><td>${p.age}</td><td>${esc(p.today)}</td><td>${esc(p.proposed)}</td><td>${esc(p.use)}</td><td>${esc(p.source)}</td></tr>`);
  return `<h3>6. Ressources</h3>
  <p>${fmt(plan.length, 0)} objets. Flux continu : un usage qui se répète (repas, bien, entretien, fiole). Une fois : coût fixe.</p>
  <table><thead><tr><th>Objet</th><th>Id</th><th>Âge</th><th>Aujourd'hui</th><th>Proposé</th><th>Usage</th><th>Source</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function parts78(): string {
  return `<h3>7. Ce qu'il faudrait changer dans le jeu</h3>
  <ul>
    <li>Activer les villes et les liens (townTransport) à partir de l'âge 3, et les ouvrir par âge.</li>
    <li>Main-d'œuvre partagée par quartier (jobs.ts, city.ts) : une personne peut répartir son temps entre les postes du quartier.</li>
    <li>Limite de 60 lits par ville, et une ville par biome (biome des ressources brutes).</li>
    <li>Règle de tier : son âge à 100 %, un âge de moins ou de plus à 50 %, au-delà impossible.</li>
    <li>Bonus de quartier (tableau de la partie 2) ; à valider avant de coder.</li>
    <li>Entretien et fioles : à lier aux postes et à l'école par ville, plus à la maison.</li>
  </ul>
  <h3>8. Questions à trancher</h3>
  <ul>
    <li>Un quartier est-il une unité construite (grow_*) ou un rayon libre ?</li>
    <li>Un travailleur peut-il traverser deux quartiers ?</li>
    <li>La limite de 60 est-elle les lits, ou les lits occupés ?</li>
    <li>Les liens sont-ils automatiques ou posés par le joueur ?</li>
  </ul>
  <h3>9. Limites</h3>
  <ul>
    <li>Un seul maker par objet (le meilleur) ; un objet entier se fait dans une seule ville.</li>
    <li>Le malus de tier et les postes vides sont rapportés, pas injectés dans les charges.</li>
    <li>Les bonus de jardin (leçon, école) ne sont pas modélisés. Les maisons de fumée (pas de bonus de ménage) non plus.</li>
    <li>Les biomes des ressources brutes sont une proposition (à valider). Les villes au-dessus du maximum sont signalées, pas déplacées.</li>
  </ul>`;
}

/** The whole tab. */
export function proposalTab(rules: Rules, rep: ProposalReport, ui: ProposalUi): string {
  const ar = rep.ages[Math.min(ui.age, rep.ages.length) - 1] ?? rep.ages[0];
  return `<section class="proposal"><h2>Proposition : quartiers, villes, réseau</h2>
  ${scenarioForm(rep.sc)}
  ${part1()}
  ${part2()}
  ${parts34(rep, ar, ui, rules)}
  ${part5(rep)}
  ${part6(rep.plan)}
  ${parts78()}
  <p class="note">Ordre des biomes des villes : ${BIOMES.map((b, i) => `${i + 1} ${esc(b.name)}`).join(", ")}.</p>
  </section>`;
}

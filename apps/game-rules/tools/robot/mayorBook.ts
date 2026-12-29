/** The book of the mayor in words, for the council: its needs at each review, what it did, what it has no answer to, and the city in distances. */
import type { Mind } from "../../../../libs/engine/game/mayor/brain.ts";
import type { Need } from "../../../../libs/engine/game/mayor/daily.ts";
import type { Survey } from "../../../../libs/engine/game/mayor/survey.ts";
import type { GameState, Rules } from "../../../../libs/engine/game/types.ts";

const KIND: Record<Need["kind"], string> = {
  site: "un chantier attend", study: "aucune recherche ne tourne, il manque", place: "pas de place pour", input: "un atelier attend", full: "personne n'emporte ce que produit", glut: "a assez produit", carriers: "porteurs sans rien à porter",
  comfort: "décor ou bancs manquants au quartier", far: "longue marche jusqu'au quartier", detour: "détour entre les quartiers",
};
const pct = (n: number) => `${(100 * n).toFixed(1)} %`;
const tiles = (n: number | null) => n === null ? "aucun relié" : `${n}`;

export function mayorBook(minds: Mind[], s: GameState, rules: Rules): string[] {
  const names = new Map([...rules.items, ...rules.builds].map((x) => [x.id, x.name])), name = (id: string) => names.get(id) ?? id;
  const words = (key: string) => key.split(" ").map((w, i) => i ? name(w) : KIND[w as Need["kind"]] ?? w).join(" ");
  const say = (n: Need) => [KIND[n.kind], n.id === undefined ? "" : `n°${n.id}${n.to === undefined ? "" : ` et n°${n.to}`}`, n.item ? name(n.item) : "", n.trade ? `(${name(n.trade)})` : "", pct(n.share)].filter(Boolean).join(" ");
  const out = ["## Le carnet du maire", "", "Une revue toutes les 20 minutes de jeu. Les pourcentages sont en part du temps de tous.", ""];
  for (const { daily: d, porters } of minds) {
    const all = Math.max(1, Object.values(d.doing).reduce((a, b) => a + b, 0)), done = Object.entries(d.given), left = Object.entries(d.tried ?? {}), unsure = Object.entries(d.unsure);
    out.push(`### Minute ${Math.round(d.at / 60)}`, `- Temps : travaille ${pct(d.doing.work / all)}, marche ${pct(d.doing.walk / all)}, attend ${pct(d.doing.wait / all)}, sans métier ${pct(d.doing.free / all)}. Porteurs voulus par atelier : ${porters.toFixed(1)}.`);
    out.push(`- Besoins : ${d.needs.map(say).join(" ; ") || "rien d'important"}.`);
    if (done.length) out.push(`- A répondu : ${done.map(([k, g]) => `${words(k)} -> ${g.what}`).join(" ; ")}.`);
    if (left.length) out.push(`- Sans effet, autre réponse à trouver : ${left.map(([k, what]) => `${words(k)} -> ${what.join(", ")}`).join(" ; ")}.`);
    if (unsure.length) out.push(`- NE SAIT PAS QUOI FAIRE : ${unsure.map(([k, why]) => `${words(k)} (${why})`).join(" ; ")}.`);
    out.push("");
  }
  const last = minds.at(-1)?.daily.survey;
  return last ? [...out, ...distances(last, s, name)] : out;
}

function distances(v: Survey, s: GameState, name: (id: string) => string): string[] {
  const t = v.town, title = (id: number) => `${name(s.placed.find((q) => q.id === id)?.build ?? "")} n°${id}`;
  return [
    "## La ville en distances (cases de chemin)", "",
    `- En moyenne : atelier -> réserve ${tiles(t.shopStore)}, atelier -> porteurs ${tiles(t.shopRelay)}, atelier -> maisons ${tiles(t.shopHome)}, maison -> réserve ${tiles(t.homeStore)}.`,
    `- Ressources les plus proches du centre : ${Object.entries(v.raw).sort((a, b) => a[1] - b[1]).map(([k, n]) => `${name(k)} ${n}`).join(", ")}.`,
    `- Quartiers reliés à aucune réserve : ${v.alone.map(title).join(", ") || "aucun"}.`, "",
    "| Quartier | réserve | porteurs | atelier | maisons |", "|---|---|---|---|---|",
    ...v.quarters.map((q) => `| ${title(q.id)} | ${tiles(q.to.store)} | ${tiles(q.to.relay)} | ${tiles(q.to.shop)} | ${tiles(q.to.home)} |`), "",
  ];
}

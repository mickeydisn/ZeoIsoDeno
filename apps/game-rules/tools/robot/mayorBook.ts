/** The book of the mayor in words, for the council: its needs at each review, what it did, what it has no answer to, and the city in distances. */
import type { Mind } from "../../../../libs/engine/game/mayor/brain.ts";
import type { Need } from "../../../../libs/engine/game/mayor/know/daily.ts";
import type { Occupancy } from "../../../../libs/engine/game/mayor/see/occupancy.ts";
import type { Moves } from "../../../../libs/engine/game/mayor/lever/rearrange.ts";
import type { Survey } from "../../../../libs/engine/game/mayor/see/survey.ts";
import type { GameState, Rules } from "../../../../libs/engine/game/types.ts";

export const KIND: Record<Need["kind"], string> = {
  site: "un chantier attend", study: "aucune recherche ne tourne, il manque", place: "pas de place pour", input: "un atelier attend", full: "personne n'emporte ce que produit", glut: "a assez produit", stuffed: "la réserve d'à côté est pleine pour", plants: "les plantes repoussent trop lentement pour", haul: "longue marche pour livrer la récolte du quartier", carriers: "porteurs sans rien à porter",
  comfort: "décor ou bancs manquants au quartier", hunger: "des habitants n'ont rien à manger", far: "longue marche jusqu'au quartier", detour: "détour entre les quartiers",
  move: "quartier trop loin", useless: "quartier qui ne sert plus", idle: "rue où personne ne passe",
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
  const { survey, ground, moves } = minds.at(-1)?.daily ?? {};
  return [...out, ...moves?.log.length ? tidied(moves, s) : [], ...ground ? voids(ground, minds.map((m) => m.daily.ground).filter((g) => !!g)) : [], ...survey ? distances(survey, s, name) : []];
}

/** What the mayor took away or moved. */
function tidied(m: Moves, s: GameState): string[] {
  const again = m.closed.filter((k) => s.paths[k]).length;
  return ["## Ce que le maire a rangé", "", ...m.log.map((x) => `- ${x}`), "", `Cases de rue enlevées : ${m.closed.length}, dont reposées depuis : ${again}.`, ""];
}

/** What is in the hull of the town quarters, and in the blocks the streets close. */
function voids(v: Occupancy, all: Occupancy[]): string[] {
  const share = (g: Occupancy, k: "built" | "paths" | "kept" | "empty" | "shut") => pct(g.town[k] / Math.max(1, g.town.tiles));
  return [
    "## Le sol de la ville (dans l'enveloppe des quartiers, récoltes et mines lointaines à part)", "",
    `- ${v.town.tiles} cases examinées : bâti ${share(v, "built")}, chemins ${share(v, "paths")}, gardé pour grandir ${share(v, "kept")}, VIDE ${share(v, "empty")}, eau, filon ou relief ${share(v, "shut")}. Vide à chaque revue : ${all.map((g) => share(g, "empty")).join(", ")}.`,
    `- Chemins où personne n'est passé depuis 40 minutes de jeu : ${v.idle} cases sur ${v.paths}.`,
    ...v.spread ? [`- Ville éparpillée ? (récoltes et mines à part) ${v.spread.apart} quartiers sur ${v.spread.quarters} hors du groupe principal, à ${v.spread.far} cases du centre en moyenne (selon leur taille), ${v.spread.bare} cases de chemin sur ${v.paths} sans rien au bord. Hors groupe à chaque revue : ${all.map((g) => g.spread?.apart ?? "-").join(", ")}.`] : [], "",
    "| Îlot (milieu du vide) | cases | bâti | gardé | vide | place pour un quartier | quartiers |", "|---|---|---|---|---|---|---|",
    ...v.blocks.slice(0, 10).map((b) => `| ${b.at.x},${b.at.y} | ${b.tiles} | ${b.built} | ${b.kept} | ${b.empty} | ${b.room ? "oui" : "non"} | ${b.quarters.map((id) => `n°${id}`).join(", ") || "aucun"} |`), "",
  ];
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

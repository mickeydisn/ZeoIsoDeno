/**
 * The part of the report on the outposts: exchanges, bonus of the people sent there, the change asked to the engine.
 * Imported by report.ts; returns HTML.
 */
import { C, n0, n1, replie, S, table } from "../../../mayor/balance/report/blocks.ts";
import { base, D, liste, neuf, nom } from "./data.ts";

// deno-lint-ignore no-explicit-any
type X = any;
const max = (l: X[], k: string): number => Math.max(...l.map((x) => x[k]).filter((n) => typeof n === "number" && Number.isFinite(n)));
const pct = (n: number) => `${n0(100 * n)} %`, fois = (n: number) => `× ${n1(n)}`;

const MOTEUR = `<h3>Le changement à faire dans le moteur (je ne l'ai pas fait)</h3>
<p><strong>À poser en même temps que les nouvelles valeurs</strong> : sans lui, un village plein rend encore bien trop.</p>
<ol><li><strong>Réglages</strong>, dans <code>settings.trade</code> (âge 1) et <code>TradeSettings</code> : <code>rankMore: 0.1</code> et <code>craftMore: 0.1</code>. Le contrôle des règles doit accepter ces deux nombres, entre 0 et 1.</li>
<li><strong><code>trade/deals.ts</code>, <code>amounts()</code></strong> : ce qui est demandé ne change pas, <code>want.n × size</code>. Ce qui est donné devient <code>give.n × size × (1 + rankMore × rang + craftMore si « Métiers »)</code>. Le rang va de 0 à 4, sans <code>Math.max(1, …)</code>. Arrondir vers le bas, avec 1e-9 de marge, et non plus vers le haut.</li>
<li><strong>Trains, <code>onDeals()</code> et <code>swap()</code> dans <code>dock.ts</code></strong> : garder <code>give.n</code> sans l'arrondir, et arrondir seulement le total de l'échange vers le bas. Sinon un petit échange (1 contre 2) n'aurait jamais de bonus par train.</li>
<li><strong>« Commerce »</strong> reste comme aujourd'hui : des voyages 25 % plus courts. <code>CRAFT_MORE</code> ne sert plus aux échanges ; il reste pour les cadeaux.</li></ol>`;

export function echanges(): string {
  const l: X[] = D.echanges.lignes, villages = [...new Map(l.map((x) => [x.village, x])).values()].sort((a, b) => a.age - b.age), R: X[] = D.rangs, fin = R[2].lignes as X[];
  const route = (id: string) => liste(neuf.neighbours!.find((v) => v.id === id)!.road ?? null), avant = (id: string) => base.neighbours!.find((v) => v.id === id)!.exchanges.map((x) => `${x.want.n} ${nom(x.want.id).toLowerCase()} → ${x.give.n} ${nom(x.give.id).toLowerCase()}`).join(" ; ");
  const de = (i: number, f: (x: X) => boolean): X[] => R[i].lignes.filter(f), choix = (x: X) => x.choix ?? "";
  const rangs = [[0, ""], [1, ""], [2, ""], [3, ""], [4, ""], [4, "trade"], [4, "craft"]] as const, titre = ([r, c]: readonly [number, string]) => `${r}${c === "trade" ? ", Commerce" : c === "craft" ? ", Métiers" : ""}`;
  const trop = [...new Set(fin.filter((x) => x.taille === 3 && x.rang === 4 && x.part > 0.52).map((x) => nom(x.donne).toLowerCase()))];
  const jeune = fin.filter((x) => x.rang === 0 && x.taille === 1), bloques = new Set(de(0, (x) => x.rang === 4 && choix(x) === "craft" && x.train === null).map((x) => x.village + x.donne)).size;
  const raison = (id: string) => D.changements.find((c: X) => c.sorte === "echange" && c.id === id)?.raison ?? "";
  const au = (v: X, t: number, r: number, c: string) => fin.find((x) => x.village === v.village && x.donne === v.donne.id && x.demande === v.demande.id && x.taille === t && x.rang === r && choix(x) === c)!;
  return `<h2 id="echange">9. Les avant-postes : ce qu'ils prennent et ce qu'ils donnent</h2>
<h3>Correction : le rang du village avait été oublié</h3>
<p>Le jeu multiplie ce qui est donné par le rang du village (1 à 4) et par 1,5 avec « Métiers », donc jusqu'à 6 fois, sans demander plus en retour. Mon premier calcul ne le comptait pas. Voici les plus hautes valeurs, toutes tailles confondues. « Valeur rendue » : le travail reçu pour 1 de travail donné. ${C}</p>
${table(["Rang du village", "Jeu d'aujourd'hui", "Mes valeurs, moteur actuel", "Mes valeurs, bonus corrigé", "Par train, aujourd'hui", "Par train, bonus corrigé"], rangs.map((r) => { const f = (x: X) => x.rang === r[0] && choix(x) === r[1]; return [titre(r), fois(max(de(0, f), "valeur")), fois(max(de(1, f), "valeur")), fois(max(de(2, f), "valeurTard")), fois(max(de(0, f), "train")), fois(max(de(2, f), "train"))]; }))}
<p>Autre effet caché, lu dans le code : un train n'échange que par lots entiers et la réserve s'arrête à 60. Dans un village plein avec « Métiers », ${bloques} échanges d'aujourd'hui donnent plus de 60 d'un coup : <strong>le train ne les ferait donc jamais</strong>. Avec le bonus corrigé, aucun n'est bloqué.</p>
<h3>La règle proposée</h3>
<ul><li><strong>Chaque rang donne 10 % de plus, « Métiers » 10 % de plus</strong> : au mieux 50 % de plus, au lieu de 6 fois. ${S}</li>
<li><strong>Valeur rendue</strong> : de 0,9 à 1,5 environ au départ, jamais plus de ${n1(max(fin, "valeurTard"))} ensuite, à tous les âges, par marchand ou par train.</li>
<li><strong>Faire grandir un village reste utile</strong> : la taille 3 porte trois fois plus par voyage, et au rang 4 la valeur médiane passe de ${n1(mediane(jeune))} à ${n1(mediane(fin.filter((x) => x.taille === 3 && x.rang === 4 && x.choix === "craft")))}. Les échanges de 1 contre 1 ou 2 gagnent peu avec de petits avant-postes, à cause de l'arrondi.</li>
<li><strong>Part de ce que la ville fabrique, avec des marchands</strong> : ${pct(max(jeune, "part"))} au plus à l'ouverture, pour une limite de 30 %. Les échanges de taille moyenne partent plus haut, ${pct(max(fin.filter((x) => x.rang === 0 && x.taille === 2), "part"))} au plus, sur des biens encore peu fabriqués. Pour un village plein, je vise 45 %. ${S} Restent au-dessus : ${trop.join(", ")}, jusqu'à ${pct(max(fin.filter((x) => x.taille === 3 && x.rang === 4), "part"))}. Un avant-poste poussé à la taille 3 dès son premier âge peut monter à ${pct(max(fin.filter((x) => x.taille === 3 && x.rang < 3), "part"))} pour un temps.</li>
<li><strong>Par train</strong>, la part ne dépend presque pas du rang : c'est la réserve de 60 qui la règle. Un train peut couvrir tout le besoin d'un bien peu utilisé, s'il est payé.</li>
<li>Ces parts supposent une ville toujours en manque et qui peut toujours payer. Si elle a déjà 60 pièces du bien, personne ne part.</li>
<li>Réglages : 1 marchand par route au lieu de 4, 2 par comptoir au lieu de 6, et un avant-poste grandit à partir de l'âge 4 au lieu de 3. Plusieurs routes vers le même bien ajoutent leurs parts.</li></ul>
${MOTEUR}
<h3>Les échanges</h3>
<p>« Plein » : taille 3, rang 4, le meilleur des deux choix.</p>
${table(["Âge", "Avant-poste", "Il prend", "Il donne", "Taille", "Valeur au départ", "Valeur, plein", "Part au départ", "Part, plein", "Part par train, plein"], villages.flatMap((v) => l.filter((x) => x.village === v.village).map((x, i) => { const a = au(x, x.taille, 0, ""), p = [au(x, 3, 4, "trade"), au(x, 3, 4, "craft")]; return [i ? "" : String(x.age), i ? "" : x.nom, `${x.demande.n} ${nom(x.demande.id).toLowerCase()}`, `${x.donne.n} ${nom(x.donne.id).toLowerCase()}`, x.taille > 1 ? "moyen" : "petit", fois(a.valeur), fois(max(p, "valeur")), pct(a.part), pct(max(p, "part")), pct(max(p, "partTrain"))]; })))}
${replie("Toutes les tailles et tous les rangs", [0, 1, 2].map((i) => `<h3>${R[i].cas}</h3>${table(["Taille", "Rang", "Valeur médiane", "Valeur la plus haute", "Part la plus haute", "Valeur par train", "Échanges bloqués par train"], [1, 2, 3].flatMap((t) => rangs.map((r) => { const x = de(i, (y) => y.taille === t && y.rang === r[0] && choix(y) === r[1]); return [String(t), titre(r), fois(mediane(x)), fois(max(x, "valeurTard")), pct(max(x, "part")), fois(max(x, "train")), n0(x.filter((y) => y.train === null).length)]; })))}`).join(""))}
<h3>Prix des routes, et raisons</h3>
${table(["Avant-poste", "Route", "Pourquoi ces échanges", "Échanges d'aujourd'hui"], villages.map((v) => [v.nom, route(v.village), raison(v.village), avant(v.village)]))}`;
}
function mediane(l: X[]): number {
  const v = l.map((x) => x.valeur).sort((a, b) => a - b);
  return v[v.length >> 1];
}

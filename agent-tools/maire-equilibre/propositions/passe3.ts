/**
 * Writes changements3.json, the third pass, from the tables of passe3/ and the rules of today: only what round 16 showed to be
 * wrong. It is applied by `appliquer.ts --liste=.../changements3.json`. Stops on a good the rules lack. No game played.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/passe3.ts
 */
import { ACTUELLES, type Brut, fichiersDe, ICI, lire } from "./lib/regles.ts";
import { brut } from "./proposer/science.ts";
import { AGRANDIR, ANTENNE, ANTENNE_RAISON, PIECES, RECHERCHES, SCIURE } from "./passe3/regles.ts";
import { AVANT_POSTES, RANG } from "./passe3/villages.ts";
import type { Stack } from "../../../libs/engine/game/types.ts";

const F = await fichiersDe(ACTUELLES), { rules } = lire(F), out: Brut[] = [], biens = new Set(rules.items.map((i) => i.id));
type L = Record<string, number>;
const tous = (liste: string, id: string) => Object.entries(F).flatMap(([f, j]) => (j[liste] ?? []).filter((e: Brut) => e.id === id).map((e: Brut) => ({ f, e })));
const stacks = (l: L): Stack[] => Object.entries(l).map(([id, n]) => ({ id, n }));
function met(cost: Stack[], l: L): Stack[] {
  for (const id of Object.keys(l)) if (!biens.has(id)) throw new Error(`no good ${id}`);
  return [...cost.map((c) => ({ ...c, n: l[c.id] ?? c.n })), ...stacks(l).filter((c) => !cost.some((x) => x.id === c.id))].filter((c) => c.n > 0);
}

for (const { id, met: l, raison } of RECHERCHES) {
  const u = rules.unlocks.find((x) => x.id === id), brute = tous("unlocks", id).find((x) => x.e.cost);
  if (!u || !brute) throw new Error(`no research ${id}`);
  out.push({ sorte: "recherche", id, libelle: u.name, avant: brute.e.cost, apres: met(brute.e.cost, Object.fromEntries(Object.entries(l).map(([i, n]) => [i, brut(n, u)]))), raison });
}
for (const { id, kind, met: l, raison } of PIECES) {
  let vus = 0;
  for (const [f, j] of Object.entries(F)) for (const b of j.builds ?? []) for (const k of b.grows?.kinds ?? []) {
    if (k.id !== kind || (id !== "*" && b.id !== id) || !k.cost?.length) continue;
    vus++;
    if (Object.keys(l).some((i) => k.cost.some((c: Stack) => c.id === i))) out.push({ sorte: "piece", id: b.id, kind, fichier: f.slice(0, 4), libelle: `${k.name} (${rules.builds.find((x) => x.id === b.id)?.name ?? b.id})`, avant: k.cost, apres: met(k.cost, l), raison });
  }
  if (!vus) throw new Error(`no piece ${id}.${kind}`);
}
for (const [age, l, raison] of AGRANDIR) {
  const { e } = tous("levelCosts", String(age)).concat(tous("levelCosts", age as unknown as string))[0];
  out.push({ sorte: "niveau", id: e.id, libelle: `Agrandir un quartier, âge ${age}`, avant: e.cost, apres: met(e.cost, l), raison });
}
// the antenna: its stages, then the price of the building and of its piece, which are their sum
const antenne = tous("builds", "antenna").map((x) => x.e).find((x) => x.stages)!, etapes: Stack[][] = antenne.stages.map((s: Brut) => s.cost);
for (const [n, l] of ANTENNE) out.push({ sorte: "etape", id: "antenna", n, libelle: antenne.name, avant: etapes[n], apres: etapes[n] = met(etapes[n], l), raison: ANTENNE_RAISON });
const somme: L = {};
for (const c of etapes.flat()) somme[c.id] = (somme[c.id] ?? 0) + c.n;
out.push({ sorte: "cout", id: "antenna", libelle: antenne.name, avant: antenne.cost, apres: stacks(somme), raison: "Somme des étapes." });
const quartier = Object.values(F).flatMap((j) => j.builds ?? []).find((b: Brut) => b.grows?.kinds.some((k: Brut) => k.id === "antenna" && k.cost))!;
out.push({ sorte: "piece", id: quartier.id, kind: "antenna", libelle: antenne.name, avant: quartier.grows.kinds.find((k: Brut) => k.id === "antenna").cost, apres: stacks(somme), raison: "Somme des étapes." });

for (const id of SCIURE) {
  const w = tous("builds", id).find((x) => x.e.workshop)!.e.workshop;
  if (!w.in.some((c: Stack) => c.id === "coal")) throw new Error(`${id} burns no coal`);
  out.push({ sorte: "atelier", id, champ: "aux", libelle: rules.builds.find((b) => b.id === id)!.name, avant: w.aux ?? null, apres: { item: "sawdust", saves: "coal", n: 3 }, raison: "La sciure reste le bien le plus jeté : elle remplace aussi du charbon ici." });
}
for (const [id, v] of Object.entries(AVANT_POSTES)) for (const { f, e } of tous("neighbours", id)) {
  const base = { sorte: "echange", id, fichier: f.slice(0, 4), libelle: tous("neighbours", id)[0].e.name, raison: v.raison };
  for (const [want, , give] of v.trocs ?? []) if (!biens.has(want) || !biens.has(give)) throw new Error(`${id}: ${want} ${give}`);
  if (v.trocs && e.exchanges) out.push({ ...base, champ: "exchanges", avant: e.exchanges, apres: v.trocs.map(([want, n, give, m, size]) => ({ want: { id: want, n }, give: { id: give, n: m }, ...(size ? { size } : {}) })) });
  if (e.road) out.push({ ...base, champ: "road", avant: e.road, apres: stacks(v.route) });
}
const troc = Object.values(F).find((j) => j.settings?.trade)!.settings.trade;
out.push({ sorte: "reglage", chemin: "settings.trade.rankMore", libelle: "Bonus d'un rang de village", avant: troc.rankMore, apres: RANG, raison: "Les voyages valent plus au départ : le bonus de chaque rang baisse un peu, pour que le plus grand village ne rende pas trop." });

const garde = out.filter((c) => JSON.stringify(c.avant) !== JSON.stringify(c.apres));
// (once the pass is in the game there is nothing left to change: the list, which says what it was before, stays)
if (!garde.length) {
  console.log("déjà dans le jeu, changements3.json gardé");
  Deno.exit();
}
Deno.writeTextFileSync(`${ICI}changements3.json`, `{\n  "version": 1,\n  "changements": [\n${garde.map((c) => `    ${JSON.stringify(c)}`).join(",\n")}\n  ]\n}\n`);
console.log(`${garde.length} changements`);

/**
 * The most each exchange can bring, as a share of what the towns make of that good in the age: with the merchants of a route,
 * then with a train; bounded by what the town has too much of to pay with. A sum on the games of the round, no game played.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/echanges.ts [--regles=<folder>] [--label=apres]
 */
import { STORE_STACK } from "../../../libs/engine/game/goods/stacks.ts";
import { LIMITE, MARCHANDS, OUVERT, trajet, usage } from "./proposer/villages.ts";
import { ACTUELLES, ICI, reglesDe } from "./lib/regles.ts";
import { bilan, rejeu, REJOUES } from "./lib/rejeu.ts";
import { deplier } from "./lib/graphe.ts";
import { valeursDe } from "./lib/valeurs.ts";
import { ecrire } from "./lib/villes.ts";

const drapeau = (nom: string, sinon: string) => Deno.args.find((a) => a.startsWith(`--${nom}=`))?.split("=")[1] ?? sinon;
const label = drapeau("label", "apres"), rules = await reglesDe(drapeau("regles", label === "apres" ? `${ICI}regles/` : ACTUELLES)), base = await reglesDe(ACTUELLES);
/** Assumed (with OUVERT, the share of the age the route is open): a train goes 5 tiles a second and stands 20 s at each end. */
const TRAIN = 5, QUAI = 40;
const b = bilan(), T = rules.settings.trade!, equipe = label === "apres" ? MARCHANDS : T.most, pct = (n: number) => Math.round(100 * n), jeux = (rejeu(base, base), rejeu(base, rules));

const lignes = rules.neighbours!.filter((v) => v.exchanges.length).flatMap((v) => {
  return v.exchanges.map((x) => {
    // a middle-sized outpost comes with age 3; a village of age 7 is weighed on age 6, the last one with figures
    const debut = Math.max(v.age, x.size ? T.growFrom : 1), age = Math.min(6, Math.max(2, debut)), secondes = trajet(rules, v.distance as [number, number]), minutes = b.ages[age].minutes * OUVERT;
    const j = jeux[REJOUES.indexOf(age)], val = valeursDe(rules, Math.max(2, debut)), n1 = v.exchanges.filter((y) => (y.size ?? 1) === 1).length;
    const taille = x.size ?? 1, partage = taille === 1 ? n1 : v.exchanges.length, stock = b.ages[age].biens[x.want.id];
    const fait = Math.max(j.faits[x.give.id] ?? 0, usage(debut, x.give.id)), reste = Math.max(0, (stock?.fait ?? 0) - (stock?.consomme ?? 0) - (stock?.bati ?? 0));
    // a good nobody makes today is made for the village: the merchants set the limit, not the stock
    const surplus = reste > 1 ? reste : Infinity, tours = equipe * minutes * 60 / secondes / partage, tourTrain = minutes * 60 / (2 * (v.distance as number[]).reduce((p, q) => p + q, 0) / 2 * 32 / TRAIN + QUAI);
    const marchands = Math.min(tours * x.give.n * taille, surplus * x.give.n / x.want.n), seuls = tours * x.give.n * taille;
    const train = Math.min(tourTrain * T.stacks * STORE_STACK / partage, surplus * x.give.n / x.want.n, fait);
    const rapport = x.give.n * val(x.give.id) / (x.want.n * val(x.want.id)), gagne = (n: number) => 100 * n * val(x.give.id) * (1 - 1 / rapport) / j.travail;
    // the wood, ore or stone the good brought would have taken
    const brut = deplier(rules, [{ id: x.give.id, n: marchands }], Math.max(2, debut)).need;
    const epargne = Object.fromEntries(["wood", "stone", "iron_ore", "copper_ore", "coal"].map((id) => [id, pct((brut.get(id) ?? 0) / (j.faits[id] || 1))]).filter(([, n]) => (n as number) > 0));
    return { village: v.id, nom: v.name, age: v.age, vu: age, taille, demande: x.want, donne: x.give, secondes: Math.round(secondes), rapport, gagneMarchands: gagne(marchands), gagneTrain: gagne(train), tours: Math.round(tours), fait: Math.round(fait), payable: surplus === Infinity ? null : Math.round(reste), marchands: Math.round(marchands), partMarchands: fait ? pct(marchands / fait) : null, sansFrein: fait ? pct(seuls / fait) : null, train: Math.round(train), partTrain: fait ? pct(train / fait) : null, epargne };
  });
});
ecrire(`echanges-${label}.json`, { limite: LIMITE, ouvert: OUVERT, lignes });
console.table(lignes.map((l) => ({ village: l.village, âge: l.age, troc: `${l.demande.n} ${l.demande.id} > ${l.donne.n} ${l.donne.id}`, taille: l.taille, valeur: +l.rapport.toFixed(2), tours: l.tours, "en trop": l.payable, fait: l.fait, apporte: l.marchands, "%": l.partMarchands, "% sans frein": l.sansFrein, "% train": l.partTrain, "travail épargné %": +l.gagneMarchands.toFixed(1), "train %": +l.gagneTrain.toFixed(1), brut: Object.entries(l.epargne).map(([k, n]) => `${k} ${n}`).join(" ") })));

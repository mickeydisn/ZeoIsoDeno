/**
 * Every exchange at every size, rank and choice of its village: value returned and share of the town's use, for the merchants and
 * the trains, with the engine as it is and with the proposed bonus. A sum, no game played. Writes agent-tools/mayor/balance/donnees/rangs.json.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/ranks.ts
 */
import { ETATS, quai, type Regle, trajetDe, voyage } from "./lib/bonus.ts";
import { ACTUELLES, ICI, reglesDe } from "./lib/rules.ts";
import { bilan } from "./lib/replay.ts";
import { valeursDe } from "./lib/values.ts";
import { ecrire } from "./lib/towns.ts";
import { MARCHANDS, OUVERT, plein, SEJOUR, TRAIN_QUAI, TRAIN_VITESSE, trajet, usage } from "./propose/villages.ts";
import { STORE_STACK } from "../../../libs/engine/game/goods/stacks.ts";

const actuelles = await reglesDe(ACTUELLES), neuves = await reglesDe(`${ICI}regles/`), b = bilan(), r2 = (n: number) => Math.round(100 * n) / 100;
const CAS: { cas: string; rules: typeof neuves; regle: Regle; equipe: number }[] = [
  { cas: "Valeurs du jeu, moteur actuel", rules: actuelles, regle: "moteur", equipe: actuelles.settings.trade!.most },
  { cas: "Valeurs proposées, moteur actuel", rules: neuves, regle: "moteur", equipe: MARCHANDS },
  { cas: "Valeurs proposées, bonus proposé", rules: neuves, regle: "propose", equipe: MARCHANDS },
];
const sortie = CAS.map(({ cas, rules, regle, equipe }) => {
  const lignes = rules.neighbours!.flatMap((v) => v.exchanges.flatMap((x) => ETATS.filter((e) => e.taille >= (x.size ?? 1)).map((e) => {
    // a village grows from age 3; its goods are weighed at the age it opens, and at every age after for the worst case
    const debut = e.rang > 2 ? Math.max(v.age, plein(v.age)) : Math.max(v.age, e.taille > 1 ? rules.settings.trade!.growFrom : 1), age = Math.min(6, Math.max(2, debut)), secondes = b.ages[age].minutes * OUVERT * 60;
    const nb = v.exchanges.filter((y) => (y.size ?? 1) <= e.taille).length, d = v.distance as [number, number], val = valeursDe(rules, Math.max(2, debut)), prix = val(x.give.id) / val(x.want.id);
    const arret = regle === "moteur" && rules === actuelles ? trajet(rules, d) - SEJOUR + rules.settings.trade!.stay : trajet(rules, d);
    const m = voyage(regle, x, e), t = quai(regle, x, e), tours = equipe * secondes / trajetDe(arret, e) / nb, use = usage(debut, x.give.id);
    const trains = secondes / ((d[0] + d[1]) * 32 / TRAIN_VITESSE + TRAIN_QUAI) / nb;
    const ages = Array.from({ length: 8 - Math.max(2, debut) }, (_, i) => Math.max(2, debut) + i).map((a) => valeursDe(rules, a)).map((w) => w(x.give.id) / w(x.want.id)).filter(Number.isFinite);
    return { village: v.id, nom: v.name, age: v.age, demande: x.want.id, donne: x.give.id, base: `${x.want.n}>${x.give.n}`, ...e, paye: m.paye, recoit: m.recoit, valeur: r2(m.recoit / m.paye * prix), valeurTard: r2(m.recoit / m.paye * Math.max(...ages)), part: r2(tours * Math.min(m.recoit, STORE_STACK) / use), train: t.recoit ? r2(t.recoit / t.paye * prix) : null, partTrain: r2(Math.min(1, trains * t.recoit / use)) };
  })));
  return { cas, lignes };
});
ecrire("rangs.json", sortie);
const max = (l: number[]) => Math.max(...l.filter(Number.isFinite));
for (const { cas, lignes } of sortie) {
  console.log(cas);
  console.table([1, 2, 3].flatMap((taille) => [[0, ""], [1, ""], [2, ""], [3, ""], [4, ""], [4, "trade"], [4, "craft"]].map(([rang, choix]) => {
    const l = lignes.filter((x) => x.taille === taille && x.rang === rang && (x.choix ?? "") === choix), med = l.map((x) => x.valeur).sort((p, q) => p - q);
    return { taille, rang, choix, "valeur médiane": med[med.length >> 1], "valeur max": max(med), "max plus tard": max(l.map((x) => x.valeurTard)), "part max %": Math.round(100 * max(l.map((x) => x.part))), "> 50 %": l.filter((x) => x.part > 0.52).length, "train valeur max": max(l.map((x) => x.train ?? 0)), "train bloqué": l.filter((x) => x.train === null).length };
  })));
}
const n = sortie[2].lignes, haut = n.filter((x) => x.taille === 3 && x.rang === 4 && x.choix), petit = n.filter((x) => x.rang === 0 && !x.choix);
console.log("part > 50 % :", [...new Set(haut.filter((x) => x.part > 0.52).map((x) => `${x.village} ${x.base} ${x.donne} ${x.part}`))].join(", "));
console.log("départ > 30 % :", petit.filter((x) => x.taille === 1 && x.part > 0.32).map((x) => `${x.base} ${x.donne} ${x.part}`).join(", "));
console.log("bases :", n.filter((x) => x.taille === 3 && !x.rang).map((x) => `${x.demande} ${x.base} ${x.donne} v${x.valeur} tard${x.valeurTard}`).join(", "));

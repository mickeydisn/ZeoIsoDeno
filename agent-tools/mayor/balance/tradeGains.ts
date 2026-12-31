/**
 * The time a town wins by trading, age by age: the work of what the villages give, less the work of what they take and the time
 * of the merchants. Without any trade the ages last what durees.ts says. A sum, no game played. Writes agent-tools/mayor/balance/donnees/gains.json.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/tradeGains.ts
 */
import { type Etat, trajetDe, voyage } from "./lib/bonus.ts";
import { ICI, reglesDe } from "./lib/rules.ts";
import { bilan } from "./lib/replay.ts";
import { valeursDe } from "./lib/values.ts";
import { DONNEES, ecrire } from "./lib/towns.ts";
import { MARCHANDS, OUVERT, TRAVAIL, trajet, usage } from "./propose/villages.ts";
import { STORE_STACK } from "../../../libs/engine/game/goods/stacks.ts";
import { sources } from "../../../libs/engine/game/mayor/know/ideal.ts";
import { deplier } from "./lib/graph.ts";

/** Supposed: how many routes a town keeps open, and how far its outposts have grown, at each age. */
export const VILLE: Record<number, { routes: number; etat: Etat }> = {
  2: { routes: 2, etat: { taille: 1, rang: 0 } }, 3: { routes: 3, etat: { taille: 1, rang: 1 } }, 4: { routes: 4, etat: { taille: 2, rang: 2 } },
  5: { routes: 4, etat: { taille: 3, rang: 3, choix: "trade" } }, 6: { routes: 5, etat: { taille: 3, rang: 4, choix: "trade" } }, 7: { routes: 5, etat: { taille: 3, rang: 4, choix: "trade" } },
};
/** The part of the idle stock that may be given away, and the most a town takes of a good, as a share of its use. */
const PUISE = 0.5, BESOIN = 0.5;
const rules = await reglesDe(`${ICI}regles/`), B = bilan(), lire = (f: string) => JSON.parse(Deno.readTextFileSync(DONNEES + f)), r1 = (n: number) => Math.round(10 * n) / 10;
const durees: { age: number; prevu: number }[] = lire("durees.json").ages, travaux: { age: number; travailApres: number }[] = lire("comparer.json").lignes;
const NOURRITURE = new Set(["egg", "grain", ...rules.settings.foods ?? []]);

const ouvertes = new Set<string>();
const ages = durees.map(({ age, prevu }) => {
  const { routes, etat } = VILLE[age], vu = Math.min(6, age), val = valeursDe(rules, age), source = sources(rules, age), libre = new Map<string, number>(), recu = new Map<string, number>();
  const travail = travaux.find((x) => x.age === vu)!.travailApres * (age === 7 ? prevu / durees.find((x) => x.age === 6)!.prevu : 1);
  // each route: what it would win by itself; the town keeps the best ones
  const villages = rules.neighbours!.filter((v) => v.age <= age && v.exchanges.length).map((v) => {
    const deals = v.exchanges.filter((x) => (x.size ?? 1) <= etat.taille), secondes = trajetDe(trajet(rules, v.distance as [number, number]), etat);
    const tours = MARCHANDS * prevu * OUVERT * 60 / secondes / deals.length;
    return { v, secondes, lots: deals.map((x) => { const m = voyage("propose", x, etat); return { x, tours, paye: m.paye, recoit: Math.min(m.recoit, STORE_STACK) }; }) };
  });
  const compte = (k: typeof villages[number], prend: boolean) => {
    let donne = 0, paye = 0, marche = 0, food = 0, gens = 0;
    for (const { x, tours, paye: p, recoit } of k.lots) {
      const besoin = BESOIN * usage(age, x.give.id) - (recu.get(x.give.id) ?? 0), stock = libre.get(x.want.id) ?? PUISE * (B.ages[vu].biens[x.want.id]?.stockFin ?? 0);
      const n = Math.max(0, Math.min(tours, besoin / recoit)), coute = Math.max(0, n * p - stock), net = n * recoit * val(x.give.id) - coute * val(x.want.id) - n * k.secondes / 60 * TRAVAIL;
      if (net <= 0) continue;
      donne += n * recoit * val(x.give.id), paye += coute * val(x.want.id), marche += n * k.secondes / 60 * TRAVAIL;
      if (NOURRITURE.has(x.want.id)) food += n * p, gens += coute * val(x.want.id);
      if (prend) libre.set(x.want.id, Math.max(0, stock - n * p)), recu.set(x.give.id, (recu.get(x.give.id) ?? 0) + n * recoit);
    }
    return { net: donne - paye - marche, donne, paye, marche, food, gens };
  };
  const choisis: string[] = [], somme = { net: 0, donne: 0, paye: 0, marche: 0, food: 0, gens: 0 };
  for (let i = 0; i < routes; i++) {
    const m = villages.filter((k) => !choisis.includes(k.v.id)).map((k) => ({ k, c: compte(k, false) })).sort((p, q) => q.c.net - p.c.net)[0];
    if (!m || m.c.net <= 0) break;
    const c = compte(m.k, true);
    // the road is paid once, when it opens
    const route = ouvertes.has(m.k.v.id) ? 0 : (m.k.v.road ?? []).reduce((n, x) => n + x.n * val(x.id), 0);
    ouvertes.add(m.k.v.id), c.paye += route, c.net -= route;
    choisis.push(m.k.v.id);
    for (const cle of Object.keys(somme) as (keyof typeof somme)[]) somme[cle] += c[cle];
  }
  const avec = prevu * (1 - somme.net / travail);
  return { age, sans: prevu, avec: r1(avec), plus: r1(100 * (prevu / avec - 1)), travail: Math.round(travail), ...Object.fromEntries(Object.entries(somme).map(([k, n]) => [k, r1(n)])), routes: choisis };
});
/** For each exchange that asks for food: the people and the fields it takes, the merchants of one route always gone. */
const champs = rules.neighbours!.flatMap((v) => v.exchanges.filter((x) => NOURRITURE.has(x.want.id)).map((x) => {
  const age = Math.max(2, v.age), deals = v.exchanges.filter((y) => (y.size ?? 1) === 1).length, parMin = MARCHANDS * OUVERT * 60 / trajet(rules, v.distance as [number, number]) / deals * x.want.n;
  const d = deplier(rules, [{ id: x.want.id, n: 100 }], age), postes = [...d.shares.values()].filter((s) => s.people > 1e-6);
  return { village: v.name, age: v.age, demande: x.want, donne: x.give, parMin: r1(parMin), gens: r1(parMin * d.work / 100 / 0.2), postes: postes.map((s) => ({ id: s.item, gens: r1(parMin * s.people / 100 / 0.2) })) };
}));
const T = ages.reduce((t, x) => ({ sans: t.sans + x.sans, avec: t.avec + x.avec }), { sans: 0, avec: 0 });
ecrire("gains.json", { ages, total: { sans: r1(T.sans), avec: r1(T.avec), plus: r1(100 * (T.sans / T.avec - 1)) }, champs, ville: VILLE });
console.table(ages.map(({ routes, ...x }) => ({ ...x, routes: routes.length })));
console.log(ages.map((x) => `${x.age} ${x.routes.join(" ")}`).join("\n"), `\ntotal âges 2 à 7 : sans ${r1(T.sans)}, avec ${r1(T.avec)}, sans échange +${r1(100 * (T.sans / T.avec - 1))} %`);
console.log(champs.map((c) => `${c.age} ${c.demande.n} ${c.demande.id}>${c.donne.n} ${c.donne.id} : ${c.parMin}/min, ${c.gens} personnes`).join("\n"));

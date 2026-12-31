/**
 * The time base: work of each age on the graph, ideal minutes, and the factor the 12 games measure (rules of the round).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/temps.ts [--regles=<folder>] [--label=] [--ecarts]
 */
import { AGES, But, deplier, sansPrix } from "./lib/graphe.ts";
import { butsComplets, ecrire, habitudes, JOUES, moyenne, parties, villes } from "./lib/villes.ts";
import { reglesDe, reglesTournee } from "./lib/regles.ts";
import { flag } from "../common.ts";
import { HABITS, loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";

const folder = flag("regles"), label = flag("label") ?? (folder ? "apres" : "avant");
const played = await reglesTournee(), rules = folder ? await reglesDe(folder) : played;
loadHabits(habitudes());
const makers = HABITS.know.makers, games = parties(), r = (n: number, d = 10) => Math.round(n * d) / d;
const of = (list: But[], age: number) => deplier(list === before ? played : rules, list.filter((b) => b.age === age).flatMap((b) => b.wants), age);
const before = butsComplets(played), buts = rules === played ? before : butsComplets(rules);

/** Schools standing at the end of an age in these rules: the research quarters' units that bring one. */
function schools(rules: Rules, age: number): number {
  const school = (id?: string) => !!rules.builds.find((b) => b.id === id)?.school;
  let n = 0;
  for (const a of AGES.filter((a) => a <= Math.min(age, JOUES))) {
    for (const [key, count] of Object.entries(villes().pieces[a])) {
      const [build, kind] = key.split("."), work = rules.builds.find((b) => b.id === build)?.grows?.kinds.find((k) => k.id === kind)?.gives?.work;
      if (!key.includes("@") && school(kind ? work?.build : build)) n += count;
    }
  }
  return n;
}

const ages: Record<number, Record<string, unknown>> = {}, lines = [`Base de temps (${label}), ${games.length} terres, ${Math.round(100 * makers)} % des habitants à l'ouvrage`, "Âge | travail (pers.-min) | habitants | idéal min | à 200 utiles | réel min | rendement (min-max) | erreur | prévu min | leçons | école min (1 / toutes)"];
const gaps: string[] = [];
let total = { work: 0, ideal: 0, ideal200: 0, real: 0, predicted: 0, lessons: 0, school: 0 };
for (const age of AGES) {
  const at = Math.min(age, JOUES), lands = games.filter((g) => g.ages[at]), people = moyenne(lands.map((g) => g.ages[at].gens));
  // the factor: always measured with the rules the games were played with
  const workPlayed = of(before, at).work, own = lands.map((g) => workPlayed / (g.ages[at].gens * makers) / g.ages[at].minutes), factor = moyenne(own);
  const errors = lands.map((g, i) => {
    const others = lands.filter((_, j) => j !== i), pred = workPlayed / (moyenne(others.map((o) => o.ages[at].gens)) * makers) / moyenne(own.filter((_, j) => j !== i));
    return Math.abs(pred - g.ages[at].minutes) / g.ages[at].minutes;
  });
  const all = of(buts, age), ideal = all.work / (people * makers), real = age <= JOUES ? moyenne(lands.map((g) => g.ages[age].minutes)) : undefined;
  const lessons = buts.filter((b) => b.age === age && b.sorte === "recherche").flatMap((b) => b.wants).reduce((n, c) => n + c.n, 0);
  const seconds = Math.min(...rules.builds.filter((b) => b.school && b.age <= age).map((b) => b.school!.seconds)), count = schools(rules, age);
  const predicted = ideal / factor, one = lessons * seconds / 60, shared = one / Math.max(1, count);
  const workers = Object.fromEntries([...all.shares.values()].map((x) => [x.item, r(x.people / ideal, 100)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]));
  ages[age] = { work: r(all.work), people: r(people), ideal: r(ideal), ideal200: r(all.work / 200), real: real === undefined ? null : r(real), factor: r(factor, 1000), factorMin: r(Math.min(...own), 1000), factorMax: r(Math.max(...own), 1000), factorFrom: age > JOUES ? JOUES : age, error: age > JOUES ? null : r(moyenne(errors), 1000), predicted: r(predicted), lessons: Math.round(lessons), lessonSeconds: seconds, schools: r(count), schoolMinutes: r(one), schoolMinutesShared: r(shared), workers };
  total = { work: total.work + all.work, ideal: total.ideal + ideal, ideal200: total.ideal200 + all.work / 200, real: total.real + (real ?? 0), predicted: total.predicted + predicted, lessons: total.lessons + lessons, school: total.school + shared };
  lines.push(`${age} | ${Math.round(all.work)} | ${Math.round(people)} | ${r(ideal)} | ${r(all.work / 200)} | ${real === undefined ? "non joué" : r(real)} | ${r(factor, 100)} (${r(Math.min(...own), 100)}-${r(Math.max(...own), 100)}) | ${age > JOUES ? `facteur âge ${JOUES}` : `${Math.round(100 * moyenne(errors))} %`} | ${Math.round(predicted)} | ${Math.round(lessons)} | ${r(one)} / ${r(shared)}`);

  if (Deno.args.includes("--ecarts") && age <= JOUES) {
    const made = new Set(lands.flatMap((g) => Object.keys(g.ages[age].fait))), need = of(before, age).need;
    const list = [...new Set([...made, ...need.keys()])].map((id) => ({ id, fait: moyenne(lands.map((g) => g.ages[age].fait[id] ?? 0)), graphe: need.get(id) ?? 0 })).map((x) => ({ ...x, ecart: x.fait - x.graphe })).sort((a, b) => b.ecart - a.ecart);
    const crew = Object.fromEntries(["work", "walk", "idle", "stopped"].map((k) => [k, Math.round(moyenne(lands.map((g) => g.ages[age].crew[k] ?? 0)))]));
    const surplus = list.filter((x) => x.ecart > 0).slice(0, 8), lack = list.filter((x) => x.ecart < 0).slice(-8).reverse();
    ages[age].gaps = { surplus, lack, crew };
    const text = (l: typeof list) => l.map((x) => `${x.id} ${Math.round(x.fait)}/${Math.round(x.graphe)}`).join(", ");
    gaps.push(`Âge ${age} : travail ${crew.work} %, marche ${crew.walk} %, sans métier ${crew.idle} %, arrêtés ${crew.stopped} %`, `  en trop (fait/graphe) : ${text(surplus)}`, `  en moins : ${text(lack)}`);
  }
}
const lost = sansPrix(rules, villes());
ecrire(`temps-${label}.json`, { label, makers, ages, total: Object.fromEntries(Object.entries(total).map(([k, n]) => [k, r(n)])) });
lines.push(`Total | ${Math.round(total.work)} | | ${Math.round(total.ideal)} | ${Math.round(total.ideal200)} | ${Math.round(total.real)} (âges 1-${JOUES}) | | | ${Math.round(total.predicted)} | ${Math.round(total.lessons)} | - / ${Math.round(total.school)}`);
console.log([...lines, ...gaps, ...(lost.length ? [`Sans prix dans ces règles : ${lost.length} (${lost.slice(0, 5).join(", ")})`] : []), `Écrit : donnees/temps-${label}.json`].join("\n"));

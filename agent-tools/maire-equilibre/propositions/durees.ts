/**
 * How long each age should last with the proposed rules, from two sums on the 12 games: the work to do (comparer.ts), and when
 * the goods of its great work are there (oeuvres.ts). What an age leaves undone goes to the next one. No game played.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/durees.ts
 */
import { TOURNEE } from "./lib/regles.ts";
import { bilan } from "./lib/rejeu.ts";
import { DONNEES, ecrire, moyenne, terres } from "./lib/villes.ts";

const lire = (f: string) => JSON.parse(Deno.readTextFileSync(DONNEES + f));
const lignes: { age: number; travailAvant: number; travailApres: number }[] = lire("comparer.json").lignes;
const oeuvres: { age: number; reel: number; prevu: number }[] = lire("oeuvres.json"), graphe = [lire("temps-avant.json"), lire("temps-apres.json")], premiere = lire("premiere.json");
const B = bilan(), r1 = (n: number) => Math.round(10 * n) / 10;

/** People at a minute of the game, on average over the towns (the last sample goes on). */
const suivis = terres().map((t) => Deno.readTextFileSync(`${TOURNEE}${t}/suivi.jsonl`).trim().split("\n").map((l) => JSON.parse(l)).filter((x) => typeof x.hab === "number"));
const cache = new Map<number, number>();
function gens(t: number): number {
  const m = Math.round(t);
  if (!cache.has(m)) cache.set(m, moyenne(suivis.map((s) => (s.findLast((x) => x.t <= m) ?? s[0]).hab)));
  return cache.get(m)!;
}
const habitants = (de: number, minutes: number) => { let n = 0; for (let m = 0; m < minutes; m++) n += gens(de + m) * Math.min(1, minutes - m); return n; };

// the work one person does in a minute of each age, measured
let t = B.ages[1].minutes;
const allure: Record<number, number> = {};
for (const l of lignes) allure[l.age] = l.travailAvant / habitants(t, B.ages[l.age].minutes), t += B.ages[l.age].minutes;

t = B.ages[1].minutes;
let reste = 0;
const out: { age: number; reel: number | null; premiere: number; travail: number; oeuvre: number | null; prevu: number; bas: number; haut: number; reporte: number }[] = [];
for (const l of lignes) {
  const faire = l.travailApres + reste, o = oeuvres.find((x) => x.age === l.age)!;
  let parTravail = 0;
  for (let fait = 0; fait < faire; parTravail += 0.25) fait += gens(t + parTravail) * allure[l.age] * 0.25;
  // both hold a part of the truth: the towns with more work were later, and the age ends with its great work
  const prevu = (parTravail + o.prevu) / 2;
  reste = Math.max(0, faire - habitants(t, prevu) * allure[l.age]);
  out.push({ age: l.age, reel: B.ages[l.age].minutes, premiere: premiere.minutes[l.age], travail: r1(parTravail), oeuvre: o.prevu, prevu: r1(prevu), bas: r1(Math.min(parTravail, o.prevu)), haut: r1(Math.max(parTravail, o.prevu)), reporte: Math.round(reste) });
  t += prevu;
}
// age 7 was never played: the graph at the pace of age 6, and what age 6 left
const sept = graphe[1].ages[7].predicted + reste / (gens(t) * allure[6]), marge = graphe[0].ages[6].error;
out.push({ age: 7, reel: null, premiere: premiere.minutes[7], travail: r1(sept), oeuvre: null, prevu: r1(sept), bas: r1(sept * (1 - marge)), haut: r1(sept * (1 + marge)), reporte: 0 });
const total = (f: (x: typeof out[number]) => number) => r1(out.reduce((n, x) => n + f(x), 0)), moyen = total((x) => x.prevu) / out.length;
const avant7 = graphe[0].ages[7].predicted, ecarts = [out.map((x) => x.reel ?? avant7), out.map((x) => x.premiere), out.map((x) => x.prevu)].map((v) => { const m = moyenne(v); return Math.round(100 * Math.max(...v.map((x) => Math.abs(x / m - 1)))); });
ecrire("durees.json", { ages: out, avant7, moyen: r1(moyen), ecarts, total: [total((x) => x.reel ?? avant7), total((x) => x.premiere), total((x) => x.prevu)] });
console.table(out.map((x) => ({ "âge": x.age, "réel": x.reel ?? avant7, "1re proposition": x.premiere, "par le travail": x.travail, "par l'oeuvre": x.oeuvre, "prévu": x.prevu, "écart à la moyenne %": r1(100 * (x.prevu / moyen - 1)), "reporté": x.reporte })));
console.log(`moyenne ${r1(moyen)} min ; plus grand écart à la moyenne, avant / 1re / maintenant : ${ecarts.join(" / ")} %`);

/**
 * Before / after on the consumption of the 12 games (agent-tools/mayor/balance/lib/replay.ts): work, minutes and goods made by age, and the weight of
 * each good in its level. Writes agent-tools/mayor/balance/donnees/comparer.json, read by the report. A sum on existing games: none is played.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/compare.ts [--regles=<folder>]
 */
import { goodsOf } from "../read/resources/levels.ts";
import { ACTUELLES, ICI, reglesDe } from "./lib/rules.ts";
import { bilan, rejeu, REJOUES } from "./lib/replay.ts";
import { ecrire, habitudes } from "./lib/towns.ts";
import { loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";

loadHabits(habitudes());
const ou = Deno.args.find((a) => a.startsWith("--regles="))?.slice(9) ?? `${ICI}regles/`;
const base = await reglesDe(ACTUELLES), neuf = await reglesDe(ou), avant = rejeu(base, base), apres = rejeu(base, neuf), b = bilan();
const biens = { avant: goodsOf(base), apres: goodsOf(neuf) }, r1 = (n: number) => Math.round(10 * n) / 10;
/** With 200 people at work on it, at the pace the towns really had. */
const lignes = REJOUES.map((age, i) => {
  const { minutes, habitants } = b.ages[age], k = apres[i].travail / avant[i].travail;
  // the real work of a minute, by person, measured in this age; then the same with 200 people
  const allure = avant[i].travail / (minutes * habitants);
  return { age, minutes, habitants, travailAvant: r1(avant[i].travail), travailApres: r1(apres[i].travail), allure, minutesApres: r1(minutes * k), a200Avant: r1(avant[i].travail / (200 * allure)), a200Apres: r1(apres[i].travail / (200 * allure)), leconsAvant: r1(avant[i].lecons), leconsApres: r1(apres[i].lecons), charbonEpargne: r1(apres[i].charbonEpargne - avant[i].charbonEpargne), sciureAvant: r1(avant[i].sciureJetee), sciureApres: r1(apres[i].sciureJetee) };
});
const poids = (of: "avant" | "apres") => REJOUES.map((age, i) => {
  const faits = (of === "avant" ? avant : apres)[i].faits, g = biens[of], out: Record<number, { total: number; tete: [string, number][] }> = {};
  for (const [id, n] of Object.entries(faits)) {
    const l = g.get(id)?.level;
    if (l) (out[l] ??= { total: 0, tete: [] }).total += n, out[l].tete.push([id, n]);
  }
  for (const x of Object.values(out)) x.tete = x.tete.sort((p, q) => q[1] - p[1]).map(([id, n]) => [id, r1(n)]);
  return { age, niveaux: out };
});
ecrire("comparer.json", { lignes, avant: poids("avant"), apres: poids("apres"), finals: { avant: avant.map((x) => x.finals), apres: apres.map((x) => x.finals) }, pris: apres.map((x) => x.pris), bois: { avant: avant.map((x) => x.bois), apres: apres.map((x) => x.bois) } });
console.table(lignes.map((l) => ({ âge: l.age, hab: l.habitants, "réel min": l.minutes, "après min": l.minutesApres, "travail": l.travailAvant, "après": l.travailApres, "écart %": r1(100 * (l.travailApres / l.travailAvant - 1)), "leçons": l.leconsAvant, "après ": l.leconsApres, charbon: l.charbonEpargne, "sciure": l.sciureAvant, "sciure ap.": l.sciureApres })));
const s = (k: "minutes" | "minutesApres" | "a200Avant" | "a200Apres") => r1(lignes.reduce((n, l) => n + l[k], 0));
console.log(`âges 2 à 6 : ${s("minutes")} min -> ${s("minutesApres")} min ; à 200 habitants ${s("a200Avant")} -> ${s("a200Apres")}`);
const total = (l: typeof avant) => l.reduce((t: Record<string, number>, x) => (Object.entries(x.faits).forEach(([id, n]) => t[id] = (t[id] ?? 0) + n), t), {});
const A = total(avant), B = total(apres);
console.log(Object.keys({ ...A, ...B }).map((id) => [id, r1(A[id] ?? 0), r1(B[id] ?? 0)] as const).filter(([, x, y]) => Math.abs(x - y) > 0.03 * Math.max(x, y)).map(([id, x, y]) => `${id} ${Math.round(x)}>${Math.round(y)}`).join(", "));

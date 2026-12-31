/**
 * The length of the ages set right on round 16: measured, then what the third pass takes away. A research that waits for a good
 * stops all the others, so its wait goes away with the good (ages 3 and 5); at age 6 it is the chain radio, battery, antenna that
 * is moved. Rounds 15 and 16 read, no game played. Writes agent-tools/mayor/balance/donnees/recalage.json, read by rapport/passe3.ts.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/recalibrate.ts
 */
import { ICI, RACINE } from "./lib/rules.ts";
import { ecrire, moyenne } from "./lib/towns.ts";

const RUNS = `${RACINE}agent-tools/mayor/games/runs/`, FAUSSEES = ["vallee1", "mer1", "montagne1", "montagne3", "iles2"];
type Etape = { sort: string; id: string; age: number; t: number };
interface Ville { nom: string; debut: Record<number, number>; duree: Record<number, number>; etapes: Etape[]; attente: Record<number, Record<string, number>> }
const lignes = (f: string) => Deno.readTextFileSync(f).trim().split("\n").map((l) => JSON.parse(l));
function villes(tour: string): Ville[] {
  return [...Deno.readDirSync(RUNS + tour)].filter((e) => e.isDirectory).map(({ name }) => {
    const etapes: Etape[] = lignes(`${RUNS}${tour}/${name}/etapes.jsonl`).filter((x) => x.sort), v: Ville = { nom: name, debut: { 1: 0 }, duree: {}, etapes, attente: {} };
    // (a town taken up again has no step for the change of age: the last step of an age ends it)
    for (let a = 1; a <= 6; a++) {
      const fin = Math.max(...etapes.filter((e) => e.age === a).map((e) => e.t));
      if (fin > 0) v.debut[a + 1] = fin, v.duree[a] = fin - v.debut[a];
    }
    try {
      for (const x of lignes(`${RUNS}${tour}/${name}/echanges.jsonl`)) for (const [k, s] of Object.entries(x.attente ?? {})) {
        const [u, item] = k.split(" "), a = v.attente[x.age] ??= {};
        a[`${u} ${item}`] = (a[`${u} ${item}`] ?? 0) + (s as number) / 60;
      }
    } catch { /* round 15 has no such journal */ }
    return v;
  });
}
const avant = villes("tournee-15"), seize = villes("tournee-16-reprises"), changes = JSON.parse(Deno.readTextFileSync(`${ICI}changements3.json`)).changements;
const bonnes = (age: number) => age === 5 ? seize.filter((v) => !FAUSSEES.includes(v.nom)) : seize;
/** What the third pass leaves of the price of a good in a research: 0 when it is taken out. */
const reste = (cle: string): number => {
  const [u, item] = cle.split(" "), c = changes.find((x: { sorte: string; id: string }) => x.sorte === "recherche" && x.id === u);
  if (!c) return 1;
  const n = (l: { id: string; n: number }[]) => l.find((x) => x.id === item)?.n ?? 0;
  return n(c.avant) ? Math.min(1, n(c.apres) / n(c.avant)) : 1;
};
const retire = (v: Ville, age: number) => Object.entries(v.attente[age] ?? {}).reduce((s, [k, n]) => s + n * (1 - reste(k)), 0);
/** How much an age really grows with a minute of these waits, from town to town (1: all of it). */
function pente(age: number): number {
  const l = bonnes(age).map((v) => [retire(v, age), v.duree[age]]), mx = moyenne(l.map((x) => x[0])), my = moyenne(l.map((x) => x[1]));
  return l.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / l.reduce((s, [x]) => s + (x - mx) ** 2, 0);
}
const quand = (l: Ville[], sort: string, id: string) => moyenne(l.flatMap((v) => v.etapes.filter((e) => e.sort === sort && e.id === id && e.age === 6).slice(0, 1).map((e) => e.t - v.debut[6])));
const chaine = (l: Ville[]) => ({ depeche: quand(l, "quete", "m_dispatch"), radio: quand(l, "recherche", "radio"), batterie: quand(l, "quete", "m_battery"), duree: moyenne(l.map((v) => v.duree[6])) });
const c15 = chaine(avant.filter((v) => v.duree[6])), c16 = chaine(seize), r = (n: number) => Math.round(10 * n) / 10;

const ages = [2, 3, 4, 5, 6].map((age) => {
  const l = bonnes(age), mesure = moyenne(l.map((v) => v.duree[age])), ote = moyenne(l.map((v) => retire(v, age)));
  let bas = mesure - ote, haut = mesure - ote / 2;
  if (age === 6) {
    // the radio is found soon after the first dispatches, as in round 15; from there to the battery: the pace of either round.
    // The first dispatches: half way between both rounds, the hall and the ink having their old price again
    const radio = (c16.depeche + c15.depeche) / 2 + c15.radio - c15.depeche, fin = c16.duree - c16.batterie;
    bas = radio + c16.batterie - c16.radio + fin, haut = radio + c15.batterie - c15.radio + fin;
  }
  return { age, avant: r(moyenne(avant.filter((v) => v.duree[age]).map((v) => v.duree[age]))), mesure: r(mesure), villes: l.length, court: r(Math.min(...l.map((v) => v.duree[age]))), long: r(Math.max(...l.map((v) => v.duree[age]))), ote: r(ote), pente: r(pente(age)), bas: r(Math.min(bas, haut)), haut: r(Math.max(bas, haut)), prevu: r((bas + haut) / 2) };
});
const attentes = Object.fromEntries([2, 3, 4, 5, 6].map((age) => {
  const s = new Map<string, number>();
  for (const v of bonnes(age)) for (const [k, n] of Object.entries(v.attente[age] ?? {})) s.set(k.split(" ")[1], (s.get(k.split(" ")[1]) ?? 0) + n / bonnes(age).length);
  return [age, [...s].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([id, n]) => ({ id, minutes: r(n) }))];
}));
ecrire("recalage.json", { ages, attentes, chaine: { avant: c15, mesure: c16 } });
console.table(ages);
console.log(c15, c16);
const p = ages.map((a) => a.prevu), m = moyenne(p);
console.log(`total ${r(p.reduce((x, y) => x + y, 0))}, moyenne ${r(m)}, plus grand écart à la moyenne ${Math.round(100 * Math.max(...p.map((x) => Math.abs(x - m))) / m)} %`);

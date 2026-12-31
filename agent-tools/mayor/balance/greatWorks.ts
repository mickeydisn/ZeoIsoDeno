/**
 * What the great work of each age waits for, read in the 12 games: when the towns had made enough of each good its stages ask.
 * The same journals then tell when a lighter or a heavier work would have been paid. Writes agent-tools/mayor/balance/donnees/oeuvres.json. No game played.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/greatWorks.ts [--regles=<folder>]
 */
import { flag } from "../common.ts";
import { ACTUELLES, ICI, reglesDe, TOURNEE } from "./lib/rules.ts";
import { bilan } from "./lib/replay.ts";
import { ecrire, moyenne, terres } from "./lib/towns.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";

const OEUVRES: [number, string, string][] = [[2, "hall", "halle"], [3, "belfry", "beffroi"], [4, "observatory", "observatoire"], [5, "lighthouse", "phare"], [6, "antenna", "antenne"]];
interface Etape { sort: string; id: string; t: number }
interface Releve { t: number; matieres: Record<string, [number, number]> }
const lire = <T>(f: string): T[] => Deno.readTextFileSync(f).trim().split("\n").map((l) => JSON.parse(l));
const jeux = terres().map((t) => ({ etapes: lire<Etape>(`${TOURNEE}${t}/etapes.jsonl`), releves: lire<Releve>(`${TOURNEE}${t}/matieres.jsonl`) }));
type Jeu = typeof jeux[number];

const age = (j: Jeu, a: number) => a < 2 ? 0 : j.etapes.find((e) => e.sort === "age" && Number(e.id) === a)?.t;
const finies = (j: Jeu, id: string) => j.etapes.filter((e) => e.sort === "oeuvre" && e.id === id).map((e) => e.t).sort((x, y) => x - y);
/** When the town had made `n` pieces, between two samples; undefined: never in the game. */
function pret(j: Jeu, id: string, n: number): number | undefined {
  const i = j.releves.findIndex((r) => (r.matieres[id]?.[0] ?? 0) >= n);
  if (i < 1) return i < 0 ? undefined : j.releves[0].t;
  const a = j.releves[i - 1], b = j.releves[i], x = a.matieres[id]?.[0] ?? 0, y = b.matieres[id][0];
  return a.t + (b.t - a.t) * (n - x) / Math.max(1e-9, y - x);
}
/** Goods the towns never made: the one whose chain opens with it; bronze needs a copper furnace, thatch only fibres. */
const COMME: Record<string, string> = { bronze_ingot: "copper_ingot", thatch: "fiber", torch: "fiber", concrete: "cutstone" };
/** Pieces a minute, from the first one of the age to its end. */
function allure(j: Jeu, id: string, debut: number, fin: number): number {
  const n = (t: number) => j.releves.findLast((r) => r.t <= t)?.matieres[id]?.[0] ?? 0, de = Math.max(debut, pret(j, id, n(debut) + 1) ?? fin);
  return Math.max(0.5, (n(fin) - n(debut)) / Math.max(5, fin - de));
}
/** Which part of what is asked above today's price comes from what lay in stock (as in agent-tools/mayor/balance/lib/replay.ts). */
const STOCK = 0.5;
const B = bilan();
const etapes = (r: Rules, id: string) => r.builds.find((b) => b.id === id)!.stages!.map((s) => s.cost);

const base = await reglesDe(ACTUELLES), neuf = await reglesDe(flag("regles") ?? `${ICI}regles/`);
const out = OEUVRES.map(([a, id, etude]) => {
  const avant = etapes(base, id), apres = etapes(neuf, id), lignes = jeux.flatMap((j) => {
    const debut = age(j, a)!, reel = finies(j, id);
    if (!age(j, a + 1) || reel.length < avant.length) return [];
    // a stage that asks for more than today takes from half of what lies in stock; the rest is made at the pace of the age
    const quand = (c: { id: string; n: number }, i: number, l: typeof avant, pris: Map<string, number>) => {
      const id = COMME[c.id] ?? c.id, sans = pret(j, id, c.n), eu = avant[i].find((x) => x.id === id)?.n ?? 0;
      if (l === avant || c.n <= eu || COMME[c.id]) return sans;
      const libre = Math.max(0, STOCK * (B.ages[a].biens[id]?.stockFin ?? 0) - (pris.get(id) ?? 0)), plus = Math.max(0, c.n - eu - libre);
      pris.set(id, (pris.get(id) ?? 0) + Math.min(libre, c.n - eu));
      return plus ? Math.max(sans ?? Infinity, reel[i]) + plus / allure(j, id, debut, age(j, a + 1)!) : sans;
    };
    // its research: once those before it are done and its price is there
    const faite = (x: string) => j.etapes.find((e) => e.sort === "recherche" && e.id === x)?.t ?? debut;
    const parents = Math.max(debut, ...(base.unlocks.find((u) => u.id === etude) as { needs?: string[] }).needs?.map(faite) ?? []);
    const payee = (r: Rules) => Math.max(parents, ...r.unlocks.find((u) => u.id === etude)!.cost.map((c) => pret(j, COMME[c.id] ?? c.id, c.n) ?? Infinity));
    const lenteur = Math.max(0, faite(etude) - payee(base)), savoir = (l: typeof avant) => payee(l === avant ? base : neuf) + lenteur;
    const attente = (l: typeof avant, i: number, pris = new Map<string, number>()) => Math.max(...l[i].map((c) => quand(c, i, l, pris) ?? Infinity), i ? -Infinity : savoir(l));
    // the pace of each stage once its goods are there: what the games show, never less than nothing
    let t = -Infinity;
    const duree = avant.map((_, i) => Math.max(0, reel[i] - Math.max(attente(avant, i), i ? reel[i - 1] : debut)));
    const pris = new Map<string, number>(), passe = (l: typeof avant) => (t = debut, l.map((_, i) => t = Math.max(t, attente(l, i, pris)) + duree[i]));
    const neuves = passe(apres).map((x) => x - debut), dernier = age(j, a + 1)! - reel.at(-1)!;
    return [{ reel: age(j, a + 1)! - debut, prevu: neuves.at(-1)! + dernier, fins: reel.map((x) => x - debut), neuves }];
  });
  const m = (f: (x: typeof lignes[number]) => number) => Math.round(10 * moyenne(lignes.map(f).filter(Number.isFinite))) / 10;
  const biens = (l: typeof avant) => l.map((s) => s.map((c) => {
    const x = jeux.filter((j) => age(j, a + 1)).map((j) => (pret(j, COMME[c.id] ?? c.id, c.n) ?? Infinity) - age(j, a)!).filter(Number.isFinite);
    return { id: c.id, n: c.n, pret: x.length ? Math.round(moyenne(x)) : null, villes: x.length };
  }));
  return { age: a, id, villes: lignes.length, reel: m((x) => x.reel), prevu: m((x) => x.prevu), fins: avant.map((_, i) => m((x) => x.fins[i])), neuves: apres.map((_, i) => m((x) => x.neuves[i])), avant: biens(avant), apres: biens(apres) };
});
ecrire("oeuvres.json", out);
for (const o of out) {
  console.log(`Âge ${o.age} ${o.id} : réel ${o.reel} min, avec les nouvelles étapes ${o.prevu} min (${o.villes} villes)`);
  o.apres.forEach((s, i) => console.log(`  étape ${i + 1}, finie à ${o.fins[i]} > ${o.neuves[i]} : ${s.map((c) => `${c.id} ${c.n} à ${c.pret ?? "jamais"}`).join(", ")}  [avant : ${o.avant[i].map((c) => `${c.id} ${c.n} à ${c.pret}`).join(", ")}]`));
}

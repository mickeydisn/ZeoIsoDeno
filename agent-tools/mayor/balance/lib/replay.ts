/**
 * The 12 games counted again with other rules: a sum, not a game. What the towns really used up in each age (bilan.json) is
 * kept; the prices of the researches they made and of the pieces they built are changed; all of it is unrolled with the new recipes.
 * Imported by compare.ts and the sums that read donnees/bilan.json; prints nothing.
 */
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { sources } from "../../../../libs/engine/game/mayor/know/ideal.ts";
import { deplier, prix } from "./graph.ts";
import { TOURNEE } from "./rules.ts";
import { DONNEES, lire, terres, villes } from "./towns.ts";

type Tas = Record<string, number>;
interface Bien { fait: number; consomme: number; bati: number; perdu: number; stockFin: number; usages: Tas }
export interface Bilan { ages: Record<string, { minutes: number; habitants: number; biens: Record<string, Bien> }> }
export const bilan = (): Bilan => lire(`${DONNEES}bilan.json`);

/** Which share of the free sawdust the workshops burn: 31 % at age 4 with the brick kilns alone (measured); half of it with the smelters and the glassworks too (assumed). */
const BRULE = [0.31, 0.5];
/** Which share of what lies unused in stock at the end of an age a new use can take. */
const PUISE = 0.5;
export const REJOUES = [2, 3, 4, 5, 6];

/** Mean number of times each research was made in each age. */
export function recherches(): Record<number, Tas> {
  const out: Record<number, Tas> = {}, noms = terres();
  for (const t of noms) for (const l of Deno.readTextFileSync(`${TOURNEE}${t}/etapes.jsonl`).split("\n")) {
    if (!l) continue;
    const x = JSON.parse(l);
    if (x.sort === "recherche") (out[x.age] ??= {})[x.id] = (out[x.age][x.id] ?? 0) + 1 / noms.length;
  }
  return out;
}

export interface Rejeu { age: number; travail: number; faits: Tas; finals: Tas; pris: Tas; bois: Record<string, Tas>; charbonEpargne: number; sciureJetee: number; lecons: number }

/** `base`: the rules the games were played with (as today); `rules`: those to count with. */
export function rejouer(base: Rules, rules: Rules): Rejeu[] {
  const b = bilan(), v = villes(), etudes = recherches();
  return REJOUES.map((age) => {
    const { biens } = b.ages[age], finals: Tas = {}, pris: Tas = {}, plus = (t: Tas, id: string, n: number) => void (t[id] = (t[id] ?? 0) + n);
    // what left the town, and what was put aside
    for (const [id, x] of Object.entries(biens)) {
      for (const [r, n] of Object.entries(x.usages)) if (!r.startsWith("recette:") && r !== "perdu" && r !== "autre" && r !== "recherche") plus(finals, id, n);
      plus(finals, id, Math.max(0, x.fait - x.consomme - x.bati - Math.max(0, x.perdu)));
    }
    let lecons = 0;
    for (const u of rules.unlocks) for (const c of u.cost) plus(finals, c.id, c.n * (etudes[age]?.[u.id] ?? 0)), lecons += c.n * (etudes[age]?.[u.id] ?? 0);
    for (const [key, n] of Object.entries(v.pieces[age] ?? {})) {
      const rang = v.rang[age]?.[key], ecart: Tas = {};
      prix(rules, key, rang)?.forEach((c) => plus(ecart, c.id, c.n * n));
      prix(base, key, rang)?.forEach((c) => plus(ecart, c.id, -c.n * n));
      for (const [id, x] of Object.entries(ecart)) plus(finals, id, x);
    }
    // a stage of a monument that asks for another thing
    for (const m of rules.builds) if (m.stages && (m.ageUp ? m.ageUp - 1 : m.age) === age) {
      m.stages.forEach((s, i) => (s.cost.forEach((c) => plus(finals, c.id, c.n)), base.builds.find((x) => x.id === m.id)!.stages![i].cost.forEach((c) => plus(finals, c.id, -c.n))));
    }
    const liste = (t: Tas): Stack[] => Object.entries(t).filter(([, n]) => n > 1e-6).map(([id, n]) => ({ id, n }));
    // an age that shortens feeds the town for less time: the work without the meals gives the ratio, the meals follow it
    const repas = Object.fromEntries(Object.entries(biens).map(([id, x]) => [id, Math.max(0, x.usages.repas ?? 0)]));
    if (rules !== base) {
      const avant = rejoues.get(base)?.find((x) => x.age === age)!, sans = (r: Rules, t: Tas) => deplier(r, liste(t), age).work - deplier(r, liste(repas), age).work;
      const k = sans(rules, finals) / sans(base, avant.finals);
      for (const [id, n] of Object.entries(repas)) plus(finals, id, n * (k - 1));
    }
    let d = deplier(rules, liste(finals), age);
    // a good that lay in stock pays part of its new use, before more is made
    if (rules !== base) {
      const avant = rejoues.get(base)?.find((x) => x.age === age);
      for (const [id, x] of Object.entries(biens)) {
        const libre = PUISE * Math.max(0, x.fait - x.consomme - x.bati - Math.max(0, x.perdu)), de = Math.min(libre, Math.max(0, (d.need.get(id) ?? 0) - (avant?.faits[id] ?? 0)), finals[id] ?? 0);
        if (de > 0.5) pris[id] = de, finals[id] -= de;
      }
      d = deplier(rules, liste(finals), age);
    }
    const source = sources(rules, age), faits: Tas = Object.fromEntries([...d.need].filter(([, n]) => n > 0.05));
    // the sawdust that falls beside the planks and what is left of it; the coal it saves
    const planches = d.done.get("plank") ?? 0, scie = source("plank").def?.workshop, tombe = planches * (scie?.out.find((o) => o.id === "sawdust")?.n ?? 0) / (scie?.out[0].n ?? 1);
    const libre = Math.max(0, tombe - (d.need.get("sawdust") ?? 0)), epargne = rules.builds.filter((x) => x.workshop?.aux?.item === "sawdust").reduce((n, x) => n + (d.done.get(x.workshop!.out[0].id) ?? 0) / x.workshop!.out[0].n, 0);
    const charbon = Math.min(libre * BRULE[rules === base ? 0 : 1] / 3, epargne);
    const travail = d.work - charbon * source("coal").minutes;
    if (faits.coal) faits.coal -= charbon;
    return { age, travail, faits, finals, pris, bois: Object.fromEntries(["wood", "stone", "fiber", "clay", "coal", "iron_ore", "copper_ore", "plank", "nail"].map((id) => [id, d.parFinal[id] ?? {}])), charbonEpargne: charbon, sciureJetee: Math.max(0, libre - 3 * charbon), lecons };
  });
}
const rejoues = new Map<Rules, Rejeu[]>();
/** The same, kept: `base` must be counted first, the new rules compare with it. */
export const rejeu = (base: Rules, rules: Rules): Rejeu[] => {
  if (!rejoues.has(base)) rejoues.set(base, rejouer(base, base));
  if (!rejoues.has(rules)) rejoues.set(rules, rejouer(base, rules));
  return rejoues.get(rules)!;
};

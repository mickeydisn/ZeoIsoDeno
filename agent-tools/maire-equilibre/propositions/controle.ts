/**
 * Checks of the proposed rules, on the graph alone: every good can be made at its age and is used, no loop, every research can
 * be paid before it is done and asks for the science of every age; share of each good's making that serves. No game played.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/controle.ts
 */
import { ageOf } from "../../../libs/engine/game/research/research.ts";
import { goodsOf } from "../resources/levels.ts";
import { FIOLES } from "./proposer/science.ts";
import { avantRecherche, faisables } from "./lib/atteindre.ts";
import { ACTUELLES, ICI, reglesDe } from "./lib/regles.ts";
import { bilan, rejeu, REJOUES } from "./lib/rejeu.ts";
import { ecrire } from "./lib/villes.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";

const base = await reglesDe(ACTUELLES), neuf = await reglesDe(`${ICI}regles/`), b = bilan();
const tout = (r: Rules) => new Set(r.unlocks.map((u) => u.id));
/** Goods that are made from themselves, whatever the way. */
function boucles(r: Rules): string[] {
  const g = new Map<string, Set<string>>();
  for (const x of r.builds) for (const o of x.workshop && !x.planet ? x.workshop.out.slice(0, 1) : []) g.set(o.id, new Set([...g.get(o.id) ?? [], ...x.workshop!.in.map((c) => c.id)]));
  const out: string[] = [];
  for (const id of g.keys()) {
    const vus = new Set<string>(), pile = [...g.get(id)!];
    while (pile.length) { const x = pile.pop()!; if (!vus.has(x)) vus.add(x), pile.push(...g.get(x) ?? []); }
    if (vus.has(id)) out.push(id);
  }
  return out;
}
/** Every use the rules give a good: researches, recipes, building, meals, exchanges. */
function sansUsage(r: Rules): string[] {
  const g = goodsOf(r), vendus = new Set((r.neighbours ?? []).flatMap((v) => v.exchanges.map((x) => x.want.id))), aux = new Set(r.builds.map((x) => x.workshop?.aux?.item));
  return [...g.values()].filter((x) => !x.uses.recipes && !x.uses.sites && !x.uses.studies && !x.uses.food && !vendus.has(x.id) && !aux.has(x.id)).map((x) => x.id);
}
function impossibles(r: Rules): string[] {
  const g = goodsOf(r), out: string[] = [];
  for (let age = 1; age <= 7; age++) {
    const f = faisables(r, age, tout(r));
    for (const x of g.values()) if (x.age === age && !f.has(x.id)) out.push(`${x.id} (âge ${age})`);
  }
  return out;
}
const refus = (r: Rules) => r.unlocks.filter((u) => !u.auto && u.cost.length).flatMap((u) => { const f = avantRecherche(r, u); return u.cost.filter((c) => !f.has(c.id)).map((c) => `${u.id}:${c.id}`); });
/** Researches of each age that ask for a vial of every age up to theirs. */
const science = (r: Rules) => [2, 3, 4, 5, 6, 7].map((age) => {
  const l = r.unlocks.filter((u) => !u.auto && u.cost.length && ageOf(r, u) === age);
  const plein = l.filter((u) => Array.from({ length: age }, (_, i) => FIOLES[i + 1]).every((f) => f.some((id) => u.cost.some((c) => c.id === id))));
  const complexes = l.filter((u) => u.cost.some((c) => !Object.values(FIOLES).flat().includes(c.id)));
  return { age, recherches: l.length, tousLesAges: plein.length, avecObjet: complexes.length, sauf: l.filter((u) => !plein.includes(u)).map((u) => u.id) };
});
const jeux = { avant: rejeu(base, base), apres: rejeu(base, neuf) }, g = goodsOf(neuf);
/** Over ages 2 to 6: made, and the part that served. */
const sert = [...g.values()].filter((x) => x.level > 1).map((x) => {
  let faitAvant = 0, reste = 0, faitApres = 0, pris = 0;
  REJOUES.forEach((age, i) => {
    const y = b.ages[age].biens[x.id];
    faitAvant += y?.fait ?? 0, reste += y ? Math.max(0, y.fait - y.consomme - y.bati) : 0;
    faitApres += jeux.apres[i].faits[x.id] ?? 0, pris += jeux.apres[i].pris[x.id] ?? 0;
  });
  const graphe = jeux.avant.reduce((n, j) => n + (j.faits[x.id] ?? 0), 0);
  return { id: x.id, nom: x.name, niveau: x.level, age: x.age, faitAvant: Math.round(faitAvant), sertAvant: Math.round(faitAvant - reste), faitApres: Math.round(faitApres), graphe: Math.round(graphe), sertApres: Math.round(Math.max(0, faitApres - Math.max(0, reste - pris))) };
});
const r = { boucles: [boucles(base), boucles(neuf)], sansUsage: [sansUsage(base), sansUsage(neuf)], impossibles: [impossibles(base), impossibles(neuf)], refus: [refus(base), refus(neuf)], science: [science(base), science(neuf)], sert };
ecrire("controle.json", r);
for (const k of ["boucles", "sansUsage", "impossibles", "refus"] as const) console.log(`${k} : avant ${r[k][0].length} ${r[k][0].slice(0, 12).join(", ")} | après ${r[k][1].length} ${r[k][1].slice(0, 12).join(", ")}`);
console.table(r.science[1].map((x, i) => ({ âge: x.age, recherches: x.recherches, "tous âges avant": r.science[0][i].tousLesAges, "après": x.tousLesAges, "objet avant": r.science[0][i].avecObjet, "objet après": x.avecObjet, sauf: x.sauf.slice(0, 4).join(" ") })));
console.log(sert.filter((x) => x.niveau >= 3).sort((x, y) => y.niveau - x.niveau).map((x) => `${x.id} ${x.sertAvant}/${x.faitAvant}>${x.sertApres}/${x.faitApres}`).join(", "));

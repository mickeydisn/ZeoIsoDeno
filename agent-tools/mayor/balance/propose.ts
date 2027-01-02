/**
 * Writes the list of the proposed changes (changements.json) from the tables of propose/: science, recipes, prices, villages.
 * The present values are read in the rule files of today, so that apply.ts can tell what has moved since. No game.
 * Refuses without `--again`: these changes are already in the game and would be counted twice.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/propose.ts --again
 */
import { ACTUELLES, type Brut, fichiersDe, ICI, lire, reglesDe, stacks, tous } from "./lib/rules.ts";
import { avantRecherche } from "./lib/reach.ts";
import { brut, refusees, science } from "./propose/science.ts";
import { MATERIAUX, NIVEAUX, OEUVRES, PRIX, QUETES, RECETTES, type Voulu } from "./propose/recipes.ts";
import { GRANDIT, MARCHANDS, SEJOUR, villages } from "./propose/villages.ts";
import { buildName } from "../journals.ts";
import type { Stack, UnlockDef } from "../../../libs/engine/game/types.ts";

if (!Deno.args.includes("--again")) {
  console.error("propose.ts : ces changements sont déjà dans le jeu, ils compteraient deux fois. --again pour réécrire changements.json.");
  Deno.exit(1);
}

const F = await fichiersDe(ACTUELLES), { rules } = lire(F), out: Brut[] = [];
const kept = new Map<string, Set<string>>();
const possible = (u: UnlockDef) => kept.get(u.id) ?? (kept.set(u.id, avantRecherche(rules, u)), kept.get(u.id)!);
const pareil = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const refus = refusees(rules, possible);
if (refus.length) throw new Error(`cannot be made before the research: ${refus.join(", ")}`);
const met = (cost: Stack[], v: Voulu): Stack[] => {
  const list = cost.map((c) => ({ ...c, n: v.met![c.id] ?? c.n })).filter((c) => c.n > 0);
  for (const [id, n] of Object.entries(v.met!)) if (n && !list.some((c) => c.id === id)) list.push({ id, n });
  return list;
};
const nom = (id: string) => buildName(rules, id);

for (const { u, avant, apres } of science(rules, possible)) {
  if (pareil(avant, apres)) continue;
  const brutAvant: Stack[] = tous(F, "unlocks", u.id).find((x) => x.e.cost)!.e.cost;
  // a number that does not move in the game keeps its price
  const cost = apres.map((c) => ({ id: c.id, n: avant.find((a) => a.id === c.id && a.n === c.n) ? brutAvant.find((a) => a.id === c.id)!.n : brut(c.n, u) }));
  out.push({ sorte: "recherche", id: u.id, libelle: u.name, avant: brutAvant, apres: cost, raison: "La science de son âge, celle de chaque âge d'avant, et parfois un objet à étudier." });
}

/** A great work: each stage that changes, then the price of the building and of its piece, which are their sum. */
const oeuvres = OEUVRES.flatMap(({ id, etapes, raison }): Voulu[] => {
  const e = tous(F, "builds", id).map((x) => x.e).find((x) => x.stages)!, somme: Record<string, number> = {};
  for (const l of etapes) for (const [i, n] of Object.entries(l)) somme[i] = (somme[i] ?? 0) + n;
  const remplace = (cost: Stack[], l: Record<string, number>) => ({ ...Object.fromEntries(cost.map((c) => [c.id, 0])), ...l });
  const quartier = Object.values(F).flatMap((j) => j.builds ?? []).find((b: Brut) => b.grows?.kinds.some((k: Brut) => k.id === id && k.cost))!;
  const piece = quartier.grows.kinds.find((k: Brut) => k.id === id).cost;
  return [...etapes.map((l, n): Voulu => ({ sorte: "etape", id, n, met: remplace(e.stages[n].cost, l), raison })), { sorte: "cout", id, met: remplace(e.cost, somme), raison: "Somme des étapes." }, { sorte: "piece", id: quartier.id, kind: id, met: remplace(piece, somme), raison: "Somme des étapes." }];
});
/** The materials of a price, lighter or heavier; what `met` sets is left as it says. */
const pese = (cost: Stack[], k: number, met: Record<string, number> = {}): Stack[] => cost.map((c) => ({ ...c, n: c.id in met || c.n < 2 ? c.n : Math.max(1, Math.round(c.n * k)) }));
const utiles = new Set<Voulu>();
for (const [f, j] of Object.entries(F)) for (const b of (j.builds ?? []).filter((b: Brut) => b.grows && !b.planet)) {
  const poids = MATERIAUX[b.age ?? 1], k0 = poids?.[0] ?? 1, base = { fichier: f.slice(0, 4) };
  if (b.cost?.length && k0 !== 1) out.push({ ...base, sorte: "cout", id: b.id, libelle: nom(b.id), avant: b.cost, apres: pese(b.cost, k0), raison: poids![1] });
  for (const k of b.grows.kinds) {
    if (!k.cost?.length || k.role === "monument") continue;
    const vus = PRIX.filter((v) => v.kind === k.id && (v.id === "*" || v.id === b.id)), mets = Object.assign({}, ...vus.map((v) => v.met));
    vus.forEach((v) => utiles.add(v));
    if (!vus.length && k0 === 1) continue;
    out.push({ ...base, sorte: "piece", id: b.id, kind: k.id, libelle: `${k.name} (${nom(b.id)})`, avant: k.cost, apres: met(pese(k.cost, k0, mets), { met: mets } as Voulu), raison: vus.length ? vus.map((v) => v.raison).join(" ") : poids![1] });
  }
}
for (const v of PRIX) if (!utiles.has(v)) throw new Error(`no piece ${v.id}.${v.kind}`);
for (const [id, n, raison] of QUETES) {
  const o = tous(F, "objectives", id)[0].e;
  out.push({ sorte: "quete", id, libelle: `Quête : ${o.text.split(".")[0]}`, avant: o.when.n, apres: n, raison });
}
for (const v of [...RECETTES, ...NIVEAUX, ...oeuvres]) {
  const { met: _m, liste, valeur, ...c } = v;
  if (v.sorte === "atelier") {
    const w = tous(F, "builds", v.id).find((x) => x.e.workshop)!.e.workshop;
    out.push({ ...c, libelle: nom(v.id), avant: w[v.champ!] ?? null, apres: liste ? stacks(liste) : valeur });
  } else if (v.sorte === "piece") {
    // the same piece may have another price in another quarter: one change for each price
    const vus = new Set<string>();
    for (const [f, j] of Object.entries(F)) for (const b of j.builds ?? []) for (const k of b.grows?.kinds ?? []) {
      if (k.id !== v.kind || (v.id !== "*" && b.id !== v.id) || !k.cost?.length || !Object.keys(v.met!).some((id) => k.cost.some((x: Stack) => x.id === id) || v.met![id] > 0)) continue;
      if (vus.has(b.id)) continue;
      vus.add(b.id);
      out.push({ ...c, id: b.id, fichier: f.slice(0, 4), libelle: `${k.name} (${nom(b.id)})`, avant: k.cost, apres: met(k.cost, v) });
    }
    if (!vus.size) throw new Error(`no piece ${v.id}.${v.kind}`);
  } else if (v.sorte === "niveau") {
    const l = tous(F, "levelCosts", v.id)[0].e;
    out.push({ ...c, libelle: `Agrandir un quartier, âge ${v.id}`, avant: l.cost, apres: met(l.cost, v) });
  } else {
    const e = tous(F, "builds", v.id).map((x) => x.e).find((x) => v.sorte === "etape" ? x.stages : x.cost)!, cost = v.sorte === "etape" ? e.stages[v.n!].cost : e.cost;
    out.push({ ...c, libelle: nom(v.id), avant: cost, apres: met(cost, v) });
  }
}

// the archives keep every science, or the vials of the old ages would have no place there
const FIOLES = ["tablet", "bark", "soot", "scroll", "book", "paper", "chart", "blueprint", "dispatch", "tape", "chip"], age: Record<string, number> = { grow_research5: 7, grow_research7: 7 };
for (const id of Object.keys(age)) {
  const x = tous(F, "builds", id).find((y) => y.e.archive)!, sues = new Set(Object.entries(F).filter(([f]) => f <= x.f).flatMap(([, j]) => (j.items ?? []).map((i: Brut) => i.id)));
  out.push({ sorte: "archive", id, fichier: x.f.slice(0, 4), libelle: nom(id), avant: x.e.archive, apres: FIOLES.filter((i) => sues.has(i)), raison: "L'archive du quartier garde toutes les fioles que les recherches demandent." });
}

// (the values of the villages are provisional: ours take their place whatever they have become)
// their worth is counted with the proposed recipes: run this and apply.ts twice after a change of recipe
const neuves = await reglesDe(`${ICI}regles/`).catch(() => rules);
for (const v of villages(neuves)) for (const { f, e } of tous(F, "neighbours", v.id)) {
  const base = { sorte: "echange", id: v.id, fichier: f.slice(0, 4), libelle: tous(F, "neighbours", v.id)[0].e.name, remplace: true, raison: v.raison };
  const connus = new Set(Object.entries(F).filter(([g]) => g <= f).flatMap(([, j]) => (j.items ?? []).map((i: Brut) => i.id)));
  if (e.exchanges) out.push({ ...base, champ: "exchanges", avant: e.exchanges, apres: v.echanges.filter((x) => connus.has(x.want.id) && connus.has(x.give.id)) });
  if (e.road) out.push({ ...base, champ: "road", avant: e.road, apres: v.route });
}
// fewer merchants on a route, a longer stay
const troc = Object.values(F).find((j) => j.settings?.trade)!.settings.trade;
for (const [cle, apres, libelle] of [["most", MARCHANDS, "Marchands par route"], ["postMost", 2 * MARCHANDS, "Marchands par comptoir"], ["stay", SEJOUR, "Arrêt sur place (secondes)"], ["growFrom", GRANDIT, "Âge où un avant-poste peut grandir"]] as const) {
  out.push({ sorte: "reglage", chemin: `settings.trade.${cle}`, libelle, avant: troc[cle], apres, raison: "Un village ne doit pas apporter plus de 30 % de ce que la ville consomme d'un bien." });
}
const garde = out.filter((c) => !pareil(c.avant, c.apres));
Deno.writeTextFileSync(`${ICI}changements.json`, `{\n  "version": 1,\n  "changements": [\n${garde.map((c) => `    ${JSON.stringify(c)}`).join(",\n")}\n  ]\n}\n`);
const par = new Map<string, number>();
for (const c of garde) par.set(c.sorte, (par.get(c.sorte) ?? 0) + 1);
console.log(`${garde.length} changements : ${[...par].map(([k, n]) => `${k} ${n}`).join(", ")}`);

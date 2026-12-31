/**
 * Where every good of the 12 games of round 15 went, age by age (no game is played): agent-tools/mayor/balance/donnees/bilan.json and a summary.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/goodsUsed.ts
 */
import { upgradeBill } from "../../../libs/engine/game/sites/upgrade.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { eventsOf } from "../../../libs/engine/game/history/read.ts";
import { readState } from "../common.ts";
import { ajoute, type Etat, etatDe, plus, routes, type Tas } from "./lib/spending.ts";
import { lots, recettesDe } from "./lib/recipes.ts";
import { ICI, reglesTournee, TOURNEE } from "./lib/rules.ts";

const rules = await reglesTournee(), recettes = recettesDe(rules);
const builds = new Map(rules.builds.map((b) => [b.id, b]));
const outils = new Set(rules.items.filter((i) => i.tool).map((i) => i.id));
const repas = new Set(rules.settings.foods ?? []);
const fouilles = new Set(rules.builds.flatMap((b) => b.extractor?.item ?? []));
const feux = new Set(rules.builds.flatMap((b) => b.power?.fuel?.item ?? []));

interface Bien { fait: number; consomme: number; bati: number; perdu: number; stockFin: number; usages: Tas }
interface Age { minutes: number; habitants: number; biens: Map<string, Bien> }

const vide = (): Etat => ({ stock: {}, paye: { quartier: {}, monument: {}, niveau: {}, outil: {}, mono: {}, attente: {} } });
const moins = (a: Tas, b: Tas): Tas => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (a[k] ?? 0) - (b[k] ?? 0)]));

/** The work of each trade between two game minutes. */
function travailDe(lignes: { t: number; metiers: Record<string, { travail: number; gens: number }> }[], de: number, a: number): Tas {
  const out: Tas = {};
  for (const l of lignes) if (l.t > de && l.t <= a) for (const [k, m] of Object.entries(l.metiers)) plus(out, k, m.travail * m.gens);
  return out;
}

function unAge(s: GameState, avant: GameState | undefined, e: Etat, e0: Etat, travail: Tas): Age {
  const t0 = avant?.time ?? 0, fait = moins(s.stats.produced, avant?.stats.produced ?? {}), consomme = moins(s.stats.consumed, avant?.stats.consumed ?? {});
  const usages = new Map<string, Tas>(), explique: Tas = {};
  const use = (raison: string, id: string, n: number) => {
    if (!n) return;
    const u = usages.get(id) ?? usages.set(id, {}).get(id)!;
    plus(u, raison, n), plus(explique, id, n);
  };
  const tout = (raison: string, t: Tas) => Object.entries(t).forEach(([id, n]) => use(raison, id, n));

  const chantier: Tas = moins(e.paye.attente, e0.paye.attente), recherche: Tas = {};
  for (const [t, , type, what, n] of s.history!.log) {
    if (t <= t0 || t > s.time) continue;
    if (type === "place") {
      const def = builds.get(what);
      ajoute(chantier, def?.stages?.length ? def.stages[0].cost : def?.cost, n);
    } else if (type === "upgrade" || type === "reconvert") {
      const [de, vers] = what.split(">").map((id) => builds.get(id));
      if (de && vers) ajoute(chantier, upgradeBill(rules, de, vers).pay, n);
    }
  }
  for (const [t, kind, what] of eventsOf(s.history!)) if (kind === "research" && t > t0 && t <= s.time) ajoute(recherche, rules.unlocks.find((u) => u.id === what)?.cost);
  tout("chantier", chantier), tout("recherche", recherche);
  for (const k of ["monument", "niveau", "outil", "mono"] as const) tout(k, moins(e.paye[k], e0.paye[k]));
  tout("route", routes(avant?.paths ?? {}, s.paths, rules));

  // hand recipes are counted by the game, what is left of each good was made by the workshops
  const aMain: Tas = {};
  for (const r of rules.recipes) {
    const n = (s.stats.crafted[r.id] ?? 0) - (avant?.stats.crafted[r.id] ?? 0);
    if (n <= 0) continue;
    plus(aMain, r.out.id, n * r.out.n);
    for (const x of r.in) use(outils.has(r.out.id) ? "outil" : `recette:${r.out.id}`, x.id, x.n * n);
  }
  const pieces = moins(fait, aMain);
  const n = lots(recettes, pieces, travail);
  const verse = (i: number) => recettes[i].in.forEach((x) => use(`recette:${recettes[i].out[0].id}`, x.id, x.n * n[i]));
  recettes.forEach((r, i) => fouilles.has(r.out[0].id) || verse(i));
  // a good also dug (coal) is made only as far as its input was used by nothing else
  recettes.forEach((r, i) => {
    if (!fouilles.has(r.out[0].id)) return;
    n[i] = Math.min(n[i], ...r.in.map((x) => Math.max(0, (consomme[x.id] ?? 0) - (explique[x.id] ?? 0)) / x.n));
    verse(i);
  });
  // what is left of a by-product that may replace an input went to that recipe, and spared that input
  for (const item of new Set(recettes.flatMap((r) => r.aux?.item ?? []))) {
    const reste = (consomme[item] ?? 0) - (explique[item] ?? 0), qui = recettes.map((r, i) => ({ r, i })).filter((x) => x.r.aux?.item === item && n[x.i] > 0);
    const total = qui.reduce((s, x) => s + n[x.i], 0);
    if (reste <= 0) continue;
    for (const { r, i } of qui) {
      const part = reste * n[i] / total, raison = `recette:${r.out[0].id}`;
      use(raison, item, part), use(raison, r.aux!.saves, -part / r.aux!.n);
    }
  }
  for (const id of new Set([...Object.keys(consomme), ...Object.keys(explique)])) {
    const reste = (consomme[id] ?? 0) - (explique[id] ?? 0);
    if (Math.abs(reste) > 1e-9) use(repas.has(id) && reste > 0 ? "repas" : feux.has(id) && reste > 0 ? "feu" : "autre", id, reste);
  }

  const bati = moins(e.paye.quartier, e0.paye.quartier), stock = moins(e.stock, e0.stock), biens = new Map<string, Bien>();
  for (const id of new Set([...Object.keys(fait), ...Object.keys(consomme), ...Object.keys(e.stock), ...Object.keys(bati)])) {
    const reste = (fait[id] ?? 0) - (consomme[id] ?? 0) - (stock[id] ?? 0), b = bati[id] ?? 0, perdu = reste - b;
    const u = { ...usages.get(id), ...(b ? { quartier: b } : {}), ...(perdu ? { perdu } : {}) };
    biens.set(id, { fait: fait[id] ?? 0, consomme: consomme[id] ?? 0, bati: b, perdu, stockFin: e.stock[id] ?? 0, usages: u });
  }
  return { minutes: (s.time - t0) / 60, habitants: s.citizens.length, biens };
}

const parties = [...Deno.readDirSync(TOURNEE)].filter((d) => d.isDirectory).map((d) => d.name).sort();
const parAge = new Map<number, Age[]>();
let echanges = 0;
for (const nom of parties) {
  const lignes = Deno.readTextFileSync(`${TOURNEE}${nom}/ateliers.jsonl`).trim().split("\n").map((l) => JSON.parse(l));
  let avant: GameState | undefined, e0 = vide();
  for (let age = 1; age <= 7; age++) {
    let s: GameState;
    try {
      s = readState(`${TOURNEE}${nom}/age${age + 1}.json`) as GameState;
    } catch (e) {
      if (e instanceof Deno.errors.NotFound) break;
      throw e;
    }
    const e = etatDe(s, rules);
    (parAge.get(age) ?? parAge.set(age, []).get(age)!).push(unAge(s, avant, e, e0, travailDe(lignes, (avant?.time ?? 0) / 60, s.time / 60)));
    avant = s, e0 = e;
  }
  echanges += Object.values(avant?.neighbours ?? {}).reduce((n, v) => n + (v.trades ?? 0), 0);
}

/** The mean of the games that finished the age. */
function moyenne(games: Age[]): Age {
  const biens = new Map<string, Bien>(), k = 1 / games.length;
  for (const g of games) {
    for (const [id, b] of g.biens) {
      const m = biens.get(id) ?? biens.set(id, { fait: 0, consomme: 0, bati: 0, perdu: 0, stockFin: 0, usages: {} }).get(id)!;
      for (const c of ["fait", "consomme", "bati", "perdu", "stockFin"] as const) m[c] += b[c] * k;
      for (const [r, n] of Object.entries(b.usages)) plus(m.usages, r, n * k);
    }
  }
  return { minutes: games.reduce((n, g) => n + g.minutes * k, 0), habitants: games.reduce((n, g) => n + g.habitants * k, 0), biens };
}
const ages = new Map([...parAge].map(([a, g]) => [String(a), moyenne(g)]));
// the total: the means of the ages added up, the stock that of the last age
const total: Age = { minutes: 0, habitants: 0, biens: new Map() };
for (const a of ages.values()) {
  total.minutes += a.minutes, total.habitants = a.habitants;
  for (const b of total.biens.values()) b.stockFin = 0;
  for (const [id, b] of a.biens) {
    const m = total.biens.get(id) ?? total.biens.set(id, { fait: 0, consomme: 0, bati: 0, perdu: 0, stockFin: 0, usages: {} }).get(id)!;
    for (const c of ["fait", "consomme", "bati", "perdu", "stockFin"] as const) m[c] += b[c];
    for (const [r, n] of Object.entries(b.usages)) plus(m.usages, r, n);
  }
}
ages.set("total", total);
const controle = [...total.biens].map(([item, b]) => ({ item, attendu: b.bati, reste: b.bati + b.perdu, ecart: b.perdu })).sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));

const rond = (_: string, v: unknown) => typeof v === "number" ? Math.round(v * 10) / 10 : v instanceof Map ? Object.fromEntries(v) : v;
Deno.mkdirSync(`${ICI}donnees`, { recursive: true });
Deno.writeTextFileSync(`${ICI}donnees/bilan.json`, JSON.stringify({ parties, ages, controle }, rond));

const e = (n: number) => String(Math.round(n));
console.log(`${parties.length} parties ; par âge : ${[...parAge].map(([a, g]) => `${a}:${g.length}`).join(" ")} ; échanges avec les villages : ${echanges}`);
console.log("Contrôle (somme des âges, moyenne) item: fait / reste / quartiers attendus / écart");
for (const c of controle.slice(0, 12)) console.log(`  ${c.item}: ${e(total.biens.get(c.item)!.fait)} / ${e(c.reste)} / ${e(c.attendu)} / ${e(c.ecart)}`);
for (const id of ["wood", "plank", "nail", "iron_ingot", "coal", "sawdust"]) {
  console.log(`${id} :`);
  console.log("  " + [...ages].map(([a, g]) => {
    const u = Object.entries(g.biens.get(id)?.usages ?? {}).filter(([, n]) => Math.abs(n) >= 1), tout = u.reduce((s, [, n]) => s + Math.abs(n), 0);
    return `${a === "total" ? "Σ" : a}: ${e(tout)} = ${u.sort((x, y) => y[1] - x[1]).slice(0, 4).map(([r, n]) => `${r.replace("recette:", "r:")} ${e(n)}`).join(", ")}`;
  }).join("\n  "));
}
const autres = [...total.biens].map(([id, b]) => [id, b.usages.autre ?? 0, b.consomme + b.bati + b.perdu] as const);
const somme = autres.reduce((n, x) => n + Math.abs(x[1]), 0), sorti = autres.reduce((n, x) => n + Math.abs(x[2]), 0);
console.log(`« autre » : ${e(100 * somme / sorti)} % de ce qui est sorti ; ${autres.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8).map((x) => `${x[0]} ${e(x[1])}`).join(", ")}`);

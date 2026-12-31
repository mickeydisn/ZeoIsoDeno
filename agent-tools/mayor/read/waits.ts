/**
 * The long waits of a long game (longGame.ts), one table an age, in French.
 *
 *   deno run -A --no-check agent-tools/mayor/read/waits.ts <folder> [--least=8]
 *
 * A wait is `least` minutes or more without any step (`ecart` of etapes.jsonl), and the one the game ended in. What
 * lacks is the slowest thing of the mayor's path (suivi.jsonl). For a composed thing the recipe chain is walked down,
 * with the reserves and the workshops nearest in time (reserves.jsonl, ateliers.jsonl), to the first cause: no workshop
 * standing (Ateliers), an input found nowhere (Ressource: go on with it), an input elsewhere than at the workshop
 * (Transport), empty places (Monde). Older folders lack those two files: only the path and the cause of suivi.jsonl then.
 */
import { tradeOf } from "../../../libs/engine/game/mayor/place/gates.ts";
import { outs } from "../../../libs/engine/game/rules/lookup.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { buildName as buildOfName, endName, itemName as itemOfName, read, type Step, stepName } from "../journals.ts";

export interface Line {
  t: number;
  age: number;
  hab: number;
  quete?: string;
  libre?: number;
  porteurs?: { relais: { places: number; gens: number; vides: number } };
  manque?: string;
  chemin?: string[];
  cause?: string;
  fige?: number;
  chaine?: { item: string; cause: string; by?: string }[];
  /** Why wishes were put aside (know/aside.ts); seconds the mayor has thought since the start. */
  refus?: { pour: string; item?: string; dit: string }[];
  pense?: number;
}
interface Article {
  r?: number;
  l?: number;
  s?: number;
  e?: number;
  c?: number;
  p?: number;
  room?: number;
}
interface Trade {
  n: number;
  places: number;
  voulus: number;
  gens: number;
  travail: number;
  attend?: Record<string, number>;
  off?: number;
}
type Sheet = { t: number; articles: Record<string, Article> };
type Shops = { t: number; metiers: Record<string, Trade> };

export const rules = await playRules();
/** The journals of one game. */
export function load(folder: string) {
  return {
    folder,
    steps: read<Step>(`${folder}/etapes.jsonl`),
    suivi: read<Line>(`${folder}/suivi.jsonl`).filter((l) => typeof l.hab === "number"),
    sheets: read<Sheet>(`${folder}/reserves.jsonl`),
    shops: read<Shops>(`${folder}/ateliers.jsonl`),
    orders: read<{ t: number; quoi: string; q: number; build: string; kind: string }>(`${folder}/commandes.jsonl`),
  };
}
export type Game = ReturnType<typeof load>;

const itemName = (id: string) => itemOfName(rules, id);
const buildName = (id: string) => buildOfName(rules, id);
export const nearest = <T extends { t: number }>(list: T[], t: number): T | undefined => list.reduce<T | undefined>((a, b) => !a || Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a, undefined);
const most = (list: string[]): string | undefined => [...list.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]?.[0];

type From = "Ateliers" | "Transport" | "Ressource" | "Recherche" | "Courant" | "Place" | "Monde" | "Stock suffisant" | "?";
/** A thing and where its lack comes from. */
interface Verdict {
  item: string;
  from: From;
  note: string;
  /** The input that is not at the workshop, or found nowhere. */
  input?: string;
}
const OF_CAUSE: Record<string, [From, string]> = {
  nobody_makes: ["Ateliers", "personne ne le fait"],
  site: ["Ateliers", "commandé, pas bâti"],
  places: ["Ateliers", "pas assez d'ateliers"],
  research: ["Recherche", "recherche à faire"],
  input: ["Ressource", "entrée manquante"],
  spent: ["Ressource", "gisement épuisé"],
  power: ["Courant", "sans courant ni vapeur"],
  carriers: ["Transport", "porteurs en retard"],
  hands: ["Monde", "places vides"],
  room: ["Place", "réserves pleines"],
  enough: ["Stock suffisant", "rien à faire"],
};
const of = (item: string, cause: string | undefined): Verdict => {
  const [from, note] = OF_CAUSE[cause ?? ""] ?? ["?", cause ?? "cause non dite"];
  return { item, from, note };
};
/** Pieces with which an input is there to be fetched. */
const HELD = 20;

/** Down the recipes from `item` at `t`; `said`: what the mayor said of each thing then. */
function walk(g: Game, item: string, t: number, said: Map<string, string>, seen: string[] = []): Verdict[] {
  const { orders } = g, sheet = nearest(g.sheets, t), shop = nearest(g.shops, t);
  if (!sheet || !shop) return [of(item, said.get(item))];
  if (["research", "spent"].includes(said.get(item) ?? "")) return [of(item, said.get(item))];
  const makers = rules.builds.filter((b) => outs(b, item) > 0), recipe = rules.recipes.find((r) => r.out.id === item);
  if (!makers.length && !recipe) return [{ item, from: "Ressource", note: "à ramasser" }];
  const standing = [...new Set(makers.map(tradeOf))].flatMap((k) => shop.metiers[k] ? [{ def: makers.find((b) => tradeOf(b) === k)!, ...shop.metiers[k] }] : []);
  const def = standing.sort((a, b) => b.n - a.n)[0]?.def ?? makers[0];
  const inputs = def?.workshop?.in ?? recipe?.in ?? [];
  if (!standing.length && makers.length) {
    const waited = orders.some((o) => o.t <= t && o.quoi === "commande" && makers.some((b) => rules.builds.find((g) => g.id === o.build)?.grows?.kinds.find((k) => k.id === o.kind)?.gives?.work?.build === b.id));
    return [{ item, from: "Ateliers", note: `${waited ? "commandé, pas bâti" : "aucun atelier debout"} : ${buildName(def.id)}` }];
  }
  const sum = (f: (m: typeof standing[number]) => number) => standing.reduce((n, m) => n + f(m), 0);
  const gens = sum((m) => m.gens), places = sum((m) => m.places), works = standing.length ? sum((m) => m.travail * m.gens) / Math.max(1, gens) : 0;
  const waits = (...codes: string[]) => sum((m) => codes.reduce((n, c) => n + (m.attend?.[c] ?? 0), 0) * m.gens) / Math.max(1, gens);
  if (standing.length && waits("no_power") > 0.3) return [{ item, from: "Courant", note: `${Math.round(100 * waits("no_power"))} % sans courant` }];
  // an input lacks at the workshop: elsewhere in the city (to carry), or nowhere (go up)
  const short = inputs.filter((c) => (sheet.articles[c.id]?.e ?? 0) < c.n * Math.max(1, sum((m) => m.n))).map((c) => {
    const a = sheet.articles[c.id] ?? {};
    return { id: c.id, away: (a.r ?? 0) + (a.s ?? 0) + (a.l ?? 0), a };
  });
  const starved = !standing.length || waits("input_empty", "reserve_not_linked", "no_relay") > 0.2;
  const none = short.filter((c) => c.away < HELD && !seen.includes(c.id)).sort((a, b) => a.away - b.away)[0];
  if (starved && none) return [{ item, from: "Ressource", note: `manque ${itemName(none.id)}`, input: none.id }, ...walk(g, none.id, t, said, [...seen, item])];
  // the workshops say their reserve does not reach them, and a heap far away holds what they take
  const heap = inputs.map((c) => ({ id: c.id, a: sheet.articles[c.id] ?? {} })).filter(({ a }) => (a.l ?? 0) >= 200 && (a.l ?? 0) > (a.r ?? 0)).sort((x, y) => (y.a.l ?? 0) - (x.a.l ?? 0))[0];
  if (heap && waits("reserve_not_linked", "no_relay") > 0.2) return [{ item, from: "Transport", note: `${itemName(heap.id)} au loin, non relié (réserves ${heap.a.r ?? 0}, au loin ${heap.a.l})`, input: heap.id }];
  const there = short.sort((a, b) => b.away - a.away)[0];
  if (starved && there && standing.length) {
    const { r = 0, s = 0, l = 0 } = there.a;
    return [{ item, from: "Transport", note: `${itemName(there.id)} pas à l'atelier (réserves ${r}, sorties ${s}, au loin ${l})`, input: there.id }];
  }
  if (!standing.length) return [of(item, said.get(item))];
  if (waits("reserve_full", "store_kind_full", "store_age_full") > 0.3 || (waits("output_full") > 0.3 && !sheet.articles[item]?.room)) return [{ item, from: "Place", note: "plus de place en réserve" }];
  if (waits("output_full") > 0.3) return [{ item, from: "Transport", note: "sorties pleines, à emporter" }];
  if (gens < 0.7 * places) return [{ item, from: "Monde", note: `${gens} personnes pour ${places} places (${sum((m) => m.voulus)} voulues${sum((m) => m.off ?? 0) ? `, ${sum((m) => m.off ?? 0)} éteints` : ""})` }];
  if (said.get(item) === "enough") return [of(item, "enough")];
  return [{ item, from: "Ateliers", note: `trop peu : ${sum((m) => m.n)} atelier(s), ${Math.round(100 * works)} % du temps au travail` }];
}

/** The verdicts of one wait: what lacks most often in it, then down to the first cause. */
function why(g: Game, from: number, to: number, quest?: string): { item: string; verdicts: Verdict[] } {
  const { suivi, sheets, shops } = g, lines = suivi.filter((l) => l.t > from && l.t <= to);
  // a quest that wants a thing no workshop makes yet: that is the block, whatever else is slow meanwhile
  const when = rules.objectives.find((o) => o.id === quest)?.when, own = when?.type === "produced" || when?.type === "rate" ? when.item : undefined, half = lines[Math.floor(lines.length / 2)];
  if (own && half) {
    const verdicts = walk(g, own, half.t, new Map((half.chaine ?? []).map((c) => [c.item, c.cause])));
    if (verdicts[0].from === "Recherche" || /atelier|pas bâti/.test(verdicts[0].note)) return { item: own, verdicts };
  }
  const item = most(lines.flatMap((l) => l.chemin?.[0] ?? l.chaine?.[0]?.item ?? []));
  if (!item) return { item: most(lines.flatMap((l) => l.manque || [])) ?? "—", verdicts: [] };
  const mine = lines.filter((l) => (l.chemin?.[0] ?? l.chaine?.[0]?.item) === item), mid = mine[Math.floor(mine.length / 2)];
  const path = mid.chemin ?? [item], said = new Map((mid.chaine ?? []).map((c) => [c.item, c.cause]));
  if (mid.cause && path.length) said.set(path.at(-1)!, mid.cause);
  if (sheets.length && shops.length) return { item, verdicts: walk(g, item, mid.t, said) };
  // an older folder: the path says what waits for what, the cause is that of its end
  return { item, verdicts: path.map((x, i) => i < path.length - 1 ? { item: x, from: "Ressource" as From, note: `manque ${itemName(path[i + 1])}` } : of(x, mid.cause)) };
}

export interface Wait {
  age: number;
  from: number;
  to: number;
  step: string;
  item: string;
  verdicts: Verdict[];
  quest?: string;
}
/** The waits of `least` minutes or more of one game. */
export function waitsOf(g: Game, least = 8): Wait[] {
  const { steps, suivi } = g, out: Wait[] = [];
  const add = (age: number, from: number, to: number, step: string, quest?: string) => out.push({ age, from, to, step, quest, ...why(g, from, to, quest) });
  for (const s of steps) if (s.ecart >= least) add(s.age - (s.sort === "age" ? 1 : 0), s.t - s.ecart, s.t, stepName(rules, s), s.sort === "quete" ? s.id : undefined);
  const end = suivi.at(-1), lastStep = steps.at(-1)?.t ?? suivi[0]?.t ?? 0;
  if (end && end.t - lastStep >= least) add(end.age, lastStep, end.t, endName(rules, end.quete), end.quete);
  return out;
}

function print(folder: string, least: number): void {
const g = load(folder), { suivi, sheets, shops } = g;
const rows = new Map<number, string[]>();
for (const { age, from, to, step, quest, item, verdicts } of waitsOf(g, least)) {
  const [first, ...before] = verdicts;
  const said = most(suivi.filter((l) => l.t > from && l.t <= to).flatMap((l) => (l.refus ?? []).filter((r) => r.item === item || (!!quest && r.pour === quest)).map((r) => r.dit)));
  const cell = (s: string) => s.replaceAll("|", "/");
  const list = rows.get(age) ?? [];
  rows.set(age, list);
  list.push(`| ${Math.round(to - from)} min | ${cell(step)} | ${cell(itemName(item))} | ${first ? cell(`${first.from} : ${first.note}`) : "—"} | ${cell(before.map((v) => `${itemName(v.item)} : ${v.from}, ${v.note}`).join(" ← ")) || "—"} | ${said ? cell(said) : "—"} |`);
}

console.log(`Attentes de ${least} min ou plus, ${folder}${sheets.length && shops.length ? "" : " (dossier sans reserves.jsonl / ateliers.jsonl : moins de détail)"}`);
for (const [age, list] of [...rows].sort((a, b) => a[0] - b[0])) {
  console.log(`\n## Âge ${age}\n\n| Durée | Étape | Il manque | Ça vient de | Et avant | Écarté parce que |\n|---|---|---|---|---|---|\n${list.join("\n")}`);
}
if (!rows.size) console.log("\nAucune attente aussi longue.");
// seconds of thinking in each half day of the game (12 minutes), by age
const halves = new Map<string, { age: number; from: number; to: number }>();
for (const l of suivi) {
  if (l.pense === undefined) continue;
  const key = `${l.age} ${Math.floor(l.t / 12)}`, had = halves.get(key);
  if (had) had.to = l.pense;
  else halves.set(key, { age: l.age, from: [...halves.values()].at(-1)?.to ?? 0, to: l.pense });
}
for (const age of new Set([...halves.values()].map((h) => h.age))) {
  const list = [...halves.values()].filter((h) => h.age === age).map((h) => Math.max(0, h.to - h.from));
  console.log(`Âge ${age}, réflexion par demi-journée : ${Math.round(list.reduce((a, b) => a + b, 0) / list.length)} s en moyenne, ${Math.round(Math.max(...list))} s au plus`);
}
}

if (import.meta.main) {
  const folder = Deno.args.find((a) => !a.startsWith("--"));
  if (!folder) throw new Error("waits.ts <folder> [--least=8]");
  print(folder, Number(Deno.args.find((a) => a.startsWith("--least="))?.slice(8) ?? 8));
}

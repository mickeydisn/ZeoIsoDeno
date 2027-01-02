/**
 * How long each construction takes, order to end, and what it waits for, in French (constructions.jsonl of longGame.ts).
 *
 *   deno run -A --no-check agent-tools/mayor/read/buildTimes.ts <town folder or round folder>... [--json]
 *
 * Tables by sort and by distance to the nearest reserve (minutes of game), seconds lost by cause, the 15 longest.
 */
import { basename, resolve } from "jsr:@std/path";

interface Line {
  id: string;
  quartier: number;
  build: string;
  sorte: string;
  genre: string;
  kind: string;
  age: number;
  mine: boolean;
  commande: number;
  matieres: number | null;
  fin: number | null;
  vu?: number;
  dist: { ville: number | null; tout: number | null; camp: number };
  relie: boolean;
  porteurs: string[];
  attente: Record<string, number>;
  manque: Record<string, number>;
  annule?: true;
  deja?: true;
  ouvert?: true;
  pays: string;
}

const json = Deno.args.includes("--json"), folders = Deno.args.filter((a) => !a.startsWith("--"));
if (!folders.length) throw new Error("buildTimes.ts <town folder or round folder>... [--json]");

function linesOf(dir: string): Line[] | null {
  let text: string;
  try {
    text = Deno.readTextFileSync(`${dir}/constructions.jsonl`);
  } catch {
    return null;
  }
  // the last line of an id holds; a line cut by a timeout is left out
  const byId = new Map<string, Line>();
  for (const row of text.split("\n")) {
    try {
      const line = JSON.parse(row);
      byId.set(line.id, { ...line, pays: basename(resolve(dir)) });
    } catch { /* empty or cut */ }
  }
  return [...byId.values()];
}

const all = folders.flatMap((f) => linesOf(f) ?? [...Deno.readDirSync(f)].filter((e) => e.isDirectory).flatMap((e) => linesOf(`${f}/${e.name}`) ?? []));
const ended = all.filter((l) => l.fin !== null && !l.annule && !l.deja), open = all.filter((l) => l.ouvert && !l.annule), dropped = all.filter((l) => l.annule);

const FAMILIES: Record<string, string> = { home: "maisons", craft: "ateliers", workshop: "ateliers", store: "stockage", depot: "stockage", research: "recherche", harvest: "récolte", farm: "ferme", niveau: "niveaux", quartier: "nouveaux quartiers", mine: "mines" };
const sortOf = (l: Line) => FAMILIES[l.sorte] ?? l.sorte;
const BANDS: [string, number][] = [["0-15", 15], ["15-30", 30], ["30-60", 60], ["60+", Infinity]];
const bandOf = (l: Line) => l.dist.tout === null ? "sans réserve" : BANDS.find(([, top]) => l.dist.tout! < top)![0];

const min = (s: number) => Math.round(s / 6) / 10;
const at = (list: number[], share: number) => list.length ? min([...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(share * list.length) - 1)]) : "-";
const three = (list: number[]) => `${at(list, .5)} / ${at(list, .9)} / ${at(list, 1)}`;

/** One row of times: total, then the wait for goods and the rest (not for works in stages). */
function times(list: Line[]) {
  const split = list.filter((l) => l.matieres !== null);
  return { n: list.length, total: three(list.map((l) => l.fin! - l.commande)), matieres: three(split.map((l) => l.matieres! - l.commande)), pousse: three(split.map((l) => l.fin! - l.matieres!)) };
}
const grouped = (list: Line[], key: (l: Line) => string, order?: string[]) => {
  const groups = Map.groupBy(list, key);
  const keys = order ? order.filter((k) => groups.has(k)) : [...groups.keys()].sort();
  return Object.fromEntries(keys.map((k) => [k, times(groups.get(k)!)]));
};
const bandNames = [...BANDS.map(([name]) => name), "sans réserve"];

const causes = (list: Line[]) => {
  const sum: Record<string, number> = {};
  for (const l of list) for (const [k, v] of Object.entries(l.attente)) sum[k] = (sum[k] ?? 0) + v;
  return Object.fromEntries(Object.entries(sum).sort((a, b) => b[1] - a[1]));
};
const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "-";
const age = (l: Line) => (l.fin ?? l.vu ?? l.commande) - l.commande;
const longest = [...ended, ...open].sort((a, b) => age(b) - age(a)).slice(0, 15).map((l) => ({
  pays: l.pays, quartier: `${l.build} #${l.quartier}`, quoi: l.kind, min: min(age(l)), fini: l.fin !== null ? "oui" : "non",
  dist: l.dist.tout ?? "-", relie: l.relie ? "oui" : "non", cause: top(l.attente), manque: top(l.manque),
}));

const mines = (l: Line) => l.mine;
const result = {
  finies: ended.length, ouvertes: open.length, abandonnees: dropped.length,
  parSorte: grouped(ended, sortOf),
  parDistance: grouped(ended, bandOf, bandNames),
  minesParDistance: grouped(ended.filter(mines), bandOf, bandNames),
  secondesPerdues: { mines: causes(all.filter(mines)), reste: causes(all.filter((l) => !l.mine)) },
  pluslongues: longest,
  jamaisFinies: Object.fromEntries([...Map.groupBy(open, sortOf)].map(([k, v]) => [k, { n: v.length, median: at(v.map(age), .5), max: at(v.map(age), 1), cause: top(causes(v)) }])),
};

if (json) console.log(JSON.stringify(result));
else if (!all.length) console.log("Aucun constructions.jsonl dans ces dossiers.");
else {
  const table = (title: string, first: string, rows: Record<string, ReturnType<typeof times>>) => {
    console.log(`\n${title} (minutes : médiane / 90 % / max)\n| ${first} | nb | commande → fin | attente des matières | construction / pousse |\n|---|---|---|---|---|`);
    for (const [k, r] of Object.entries(rows)) console.log(`| ${k} | ${r.n} | ${r.total} | ${r.matieres} | ${r.pousse} |`);
  };
  console.log(`${result.finies} constructions finies, ${result.ouvertes} jamais finies, ${result.abandonnees} abandonnées.`);
  table("Par sorte", "sorte", result.parSorte);
  table("Par distance à la réserve la plus proche (cases)", "cases", result.parDistance);
  table("Mines par distance", "cases", result.minesParDistance);
  const { mines: m, reste } = result.secondesPerdues, keys = [...new Set([...Object.keys(m), ...Object.keys(reste)])].sort((a, b) => (m[b] ?? 0) + (reste[b] ?? 0) - (m[a] ?? 0) - (reste[a] ?? 0));
  console.log("\nSecondes par cause (de la commande à la fin, ouvertes comprises)\n| cause | mines | reste |\n|---|---|---|");
  for (const k of keys) console.log(`| ${k} | ${m[k] ?? 0} | ${reste[k] ?? 0} |`);
  console.log("\nLes 15 plus longues\n| pays | quartier | quoi | min | finie | cases | reliée | cause principale | manque |\n|---|---|---|---|---|---|---|---|---|");
  for (const r of longest) console.log(`| ${Object.values(r).join(" | ")} |`);
  console.log("\nJamais finies\n| sorte | nb | âge médian (min) | max | cause principale |\n|---|---|---|---|---|");
  for (const [k, r] of Object.entries(result.jamaisFinies)) console.log(`| ${k} | ${r.n} | ${r.median} | ${r.max} | ${r.cause} |`);
}

/**
 * The report table of a full round (skills/update-mayor.md, phase 4), in French, one column a city, the last round in
 * brackets; "–" for a figure that is not in the journals.
 *
 *   deno run -A --no-check agent-tools/mayor/read/roundTable.ts <round folder> [<last round folder>]
 * Also imported by roundReport.ts (`roundTable`).
 */
import { basename, resolve } from "jsr:@std/path";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { townFolders } from "../common.ts";
import { endName, itemName, read, type Step, stepName } from "../journals.ts";

interface Line {
  t: number;
  age: number;
  hab: number;
  libre: number;
  quetes: number;
  rech: number;
  reel?: number;
  pense?: number;
  quete?: string;
  maire?: string;
  bati?: number;
  trains?: { lignes: number; trains: number; livre: Record<string, number> };
  fin?: string;
  rows?: { buildings: number }[];
}
type City = string[];

const rules = await playRules();
const bases = new Set(rules.builds.flatMap((b) => b.extractor?.item ?? []));
const NONE = "–", DAY = 24;
const cut = (s: string) => {
  const short = s.split(",")[0].slice(0, 40).trimEnd();
  return short === s ? s : `${short}…`;
};
const brief = { ...rules, objectives: rules.objectives.map((o) => ({ ...o, text: cut(o.text) })) };
const CITIES: [string, string, string[]][] = [["vallee", "Vallée", ["vallee"]], ["montagne", "Montagne", ["montagne"]], ["mer", "Bord de mer", ["mer", "bord-de-mer"]]];

const num = (n: number | undefined, digits = 0) => n === undefined ? NONE : n.toFixed(digits).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const span = (s: number | undefined) => s === undefined ? NONE : s < 60 ? `${Math.round(s)} s` : `${Math.floor(Math.round(s) / 60)} min ${String(Math.round(s) % 60).padStart(2, "0")}`;
const text = (file: string) => {
  try {
    return Deno.readTextFileSync(file).trim();
  } catch {
    return "";
  }
};

/** The sum of a counter that starts again when a game is taken up again. */
const total = (list: Line[], key: "reel" | "pense") => {
  let sum = 0, was: number | undefined;
  for (const l of list) {
    const v = l[key];
    if (v === undefined) continue;
    if (was !== undefined && v < was) sum += was;
    was = v;
  }
  return was === undefined ? undefined : sum + was;
};

/** The folders of the cities of a round: the three known first, then any other. */
function cities(folder: string): { key: string; name: string; dir: string }[] {
  const dirs = townFolders(folder);
  const known = CITIES.flatMap(([key, name, as]) => as.filter((d) => dirs.includes(d)).slice(0, 1).map((d) => ({ key, name, dir: d })));
  return [...known, ...dirs.filter((d) => !CITIES.some((c) => c[2].includes(d))).map((d) => ({ key: d, name: d, dir: d }))];
}

/** Why the game ended: the line it told in the channel, when its journal is closed. */
function ending(folder: string, dir: string, closed: Line | undefined): string {
  if (!closed) return "en cours (ou coupée)";
  const told = text(`${folder}/canal.log`).split("\n").findLast((l) => l.startsWith(`[${dir}] ARRET`) || l.startsWith(`[${dir}] FIN`))?.slice(dir.length + 3);
  if (closed.fin?.startsWith("stopped after age")) return "objectif atteint";
  if (!told) return closed.fin ?? NONE;
  return told.startsWith("FIN") ? "fin" : told.split(" à ")[0].replace("ARRET", "arrêt").replace(/(\d)\.(\d)/, "$1,$2");
}

/** The cells of one city, one for each row of the table. */
function figures(folder: string, dir: string): City {
  const at = `${folder}/${dir}`, all = read<Line>(`${at}/suivi.jsonl`), list = all.filter((l) => typeof l.hab === "number"), end = list.at(-1);
  if (!end) return ROWS.map(() => NONE);
  const closed = all.at(-1)?.fin !== undefined ? all.at(-1) : undefined, steps = read<Step>(`${at}/etapes.jsonl`);

  const goods = read<{ matieres: Record<string, number[]> }>(`${at}/matieres.jsonl`).at(-1)?.matieres;
  const made = Object.entries(goods ?? {}).map(([id, v]) => [id, v[0]] as const), sum = (l: typeof made) => l.reduce((n, [, v]) => n + v, 0);
  const base = made.filter(([id]) => bases.has(id)).sort((a, b) => b[1] - a[1]);

  const done = new Map<string, number>();
  for (const o of read<{ quoi: string }>(`${at}/commandes.jsonl`)) done.set(o.quoi, (done.get(o.quoi) ?? 0) + 1);
  const acts = ([["commande", "commandes"], ["payee", "paiements"], ["chantier", "chantiers"], ["rendue", "rendus"]] as const).map(([k, name]) => [done.get(k) ?? 0, name] as const);

  const rail = list.findLast((l) => l.trains)?.trains;
  const carried = list.reduce((n, l) => n + Object.values(l.trains?.livre ?? {}).reduce((a, b) => a + b, 0), 0);

  const waits = steps.map((s) => ({ min: s.ecart, what: stepName(brief, s) }));
  waits.push({ min: end.t - (steps.at(-1)?.t ?? 0), what: endName(brief, end.quete) });
  const long = waits.sort((a, b) => b.min - a.min)[0];

  return [
    `${Math.max(end.age, ...steps.filter((s) => s.sort === "age").map((s) => Number(s.id)))}, ${ending(folder, dir, closed)}`,
    `${num(end.t / DAY, 1)} j, ${num(end.t)} min`,
    `${span(total(list, "reel"))}, dont maire ${span(total(list, "pense"))}`,
    [2, 3, 4, 5, 6, 7].map((a) => num(steps.find((s) => s.sort === "age" && Number(s.id) === a)?.t)).join(" / "),
    `${num(end.hab)}, dont ${num(end.libre)} sans travail`,
    num(end.bati ?? closed?.rows?.at(-1)?.buildings),
    goods ? `${num(sum(base))} : ${base.slice(0, 5).map(([id, n]) => `${itemName(rules, id)} ${num(n)}`).join(", ")}` : NONE,
    goods ? num(sum(made.filter(([id]) => !bases.has(id)))) : NONE,
    done.size ? `${num(acts.reduce((n, [v]) => n + v, 0))} : ${acts.map(([v, name]) => `${num(v)} ${name}`).join(", ")}` : NONE,
    `${num(end.quetes)} quêtes, ${num(end.rech)} recherches`,
    rail ? `${rail.lignes} lignes, ${rail.trains} trains, ${num(carried)} objets portés` : "aucun",
    `${num(long.min)} min, ${long.what.replaceAll("|", "/")}`,
  ];
}

const ROWS = ["Âge atteint", "Jours de jeu", "Temps réel", "Arrivée aux âges 2 à 7 (min)", "Habitants", "Bâtiments", "Ressources de base collectées", "Objets fabriqués", "Actions du maire", "Quêtes et recherches", "Trains", "Plus longue attente"];

/** The table in Markdown, its heading line first. */
export function roundTable(round: string, last?: string): string {
  const now = cities(round), before = last ? cities(last) : [];
  const columns = now.map((c) => {
    const mine = figures(round, c.dir), old = before.find((b) => b.key === c.key), was = old && figures(last!, old.dir);
    return was ? mine.map((v, i) => `${v} (${was[i]})`) : mine;
  });
  const head = (folder: string) => [basename(folder), text(`${folder}/commit.txt`).slice(0, 9)].filter(Boolean).join(" ");
  const mayors = [...new Set(now.flatMap((c) => read<Line>(`${round}/${c.dir}/suivi.jsonl`).flatMap((l) => l.maire ?? [])))];
  return [
    `${head(round)}${last ? ` (entre parenthèses : ${head(last)})` : ""}, maire : ${mayors.join(", ") || NONE}`,
    "",
    `| | ${now.map((c) => c.name).join(" | ")} |`,
    `|---|${now.map(() => "---|").join("")}`,
    ...ROWS.map((r, i) => `| ${r} | ${columns.map((c) => c[i]).join(" | ")} |`),
  ].join("\n");
}

if (import.meta.main) {
  const [round, last] = Deno.args.map((a) => resolve(a));
  if (!round) throw new Error("roundTable.ts <round folder> [<last round folder>]");
  console.log(roundTable(round, last));
}

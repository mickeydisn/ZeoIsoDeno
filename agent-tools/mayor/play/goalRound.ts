/**
 * The goal round: one full game of the mayor on each land, how many reach age 7 (`--read`: table of a played folder, no game).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/play/goalRound.ts <lands.json> <folder> [at once] [--minutes=1000] | --read <folder>
 * At once: games played together, by default the cores less 4 (at least 1) and no more than the lands.
 * Writes the report page (read/roundReport.ts), cartes.json, commit.txt, resultats.jsonl and one folder per land; prints a line per game, then "ÂGE 7 : n / 12".
 */
import { flag, positional, readState } from "../common.ts";
import { read } from "../journals.ts";
import { roundReport } from "../read/roundReport.ts";

interface Result {
  nom: string;
  carte: string;
  ages: Record<string, number | string>;
  fin: number | null;
  habitants: number | null;
  calcul: number;
  erreur: string;
}

const REPO = new URL("../../../", import.meta.url).pathname;
const reached = (r: Result) => "7" in r.ages;
const total = (list: Result[], n: number) => console.log(`ÂGE 7 : ${list.filter(reached).length} / ${n}`);

/** The last thing a game said it was waiting for, in the channel of the round. */
function waited(folder: string, name: string): string {
  let text = "";
  try {
    text = Deno.readTextFileSync(`${folder}/canal.log`);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  const last = text.split("\n").findLast((l) => l.startsWith(`[${name}]`) && l.includes("attend "));
  return last?.slice(last.indexOf("attend ")).split(" ; réserves")[0] ?? "?";
}

function table(folder: string) {
  const lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${folder}/cartes.json`));
  const results = new Map(read<Result>(`${folder}/resultats.jsonl`).map((r) => [r.nom, r]));
  const rows = Object.keys(lands).map((name) => ({ name, r: results.get(name) }));
  const ok = (r?: Result) => !!r && reached(r);
  rows.sort((a, b) => Number(ok(a.r)) - Number(ok(b.r)));
  const ages = ["2", "3", "4", "5", "6", "7"];
  console.log(`| Carte | Âge atteint | ${ages.map((a) => `Âge ${a} (min)`).join(" | ")} | Habitants | Calcul (min) | Dernière attente |`);
  console.log(`|${" --- |".repeat(ages.length + 5)}`);
  for (const { name, r } of rows) {
    const age = r ? Math.max(1, ...Object.keys(r.ages).map(Number).filter(Number.isFinite)) : "pas fini";
    const cells = [name, age, ...ages.map((a) => r?.ages[a] ?? "-"), r?.habitants ?? "-", r ? Math.round(r.calcul / 60) : "-", ok(r) ? "" : waited(folder, name)];
    console.log(`| ${cells.join(" | ")} |`);
  }
  total([...results.values()], rows.length);
}

async function game(folder: string, [name, code]: [string, string]): Promise<Result> {
  const dir = `${folder}/${name}`, t = performance.now();
  Deno.mkdirSync(dir, { recursive: true });
  const options = ["--mayor=builder", "--blocked=0", "--stuck=3", "--lastAge=6", `--minutes=${flag("minutes") ?? 1000}`];
  const p = await new Deno.Command("nice", {
    args: ["deno", "run", "-A", "--no-check", "agent-tools/mayor/play/longGame.ts", code, dir, ...options],
    cwd: REPO,
    stdout: "piped",
    stderr: "piped",
  }).output();
  let ages: Result["ages"] = {}, fin: number | null = null, habitants: number | null = null;
  try {
    const s = readState(`${dir}/fin.json`)!;
    fin = Math.round(s.time / 60), habitants = s.citizens.length;
    s.history!.events.filter((e) => e[1] === "age").forEach((e, i) => ages[String(i + 2)] = Math.round(e[0] / 60));
  } catch (e) {
    ages = { erreur: String(e).slice(0, 120) };
  }
  const erreur = p.success ? "" : new TextDecoder().decode(p.stderr).slice(-400);
  const r: Result = { nom: name, carte: code, ages, fin, habitants, calcul: Math.round((performance.now() - t) / 1000), erreur };
  console.log(JSON.stringify(r));
  Deno.writeTextFileSync(`${folder}/resultats.jsonl`, JSON.stringify(r) + "\n", { append: true });
  return r;
}

async function play(file: string, out: string, asked?: number) {
  const lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(file));
  Deno.mkdirSync(out, { recursive: true });
  const folder = Deno.realPathSync(out);
  Deno.writeTextFileSync(`${folder}/cartes.json`, JSON.stringify(lands));
  const commit = new Deno.Command("git", { args: ["log", "-1", "--format=%h"], cwd: REPO }).outputSync();
  Deno.writeTextFileSync(`${folder}/commit.txt`, new TextDecoder().decode(commit.stdout));
  const todo = Object.entries(lands), done: Result[] = [];
  const atOnce = asked ?? Math.min(Math.max(1, navigator.hardwareConcurrency - 4), todo.length);
  const worker = async () => {
    for (let next = todo.shift(); next; next = todo.shift()) done.push(await game(folder, next));
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  total(done, done.length);
  // the round is on disk: a page that fails must not look like a lost round
  await roundReport(folder).catch((e) => console.error(`rapport non écrit (le refaire : read/roundReport.ts ${folder}) : ${e}`));
}

const [first, second, third] = positional();
if (Deno.args.includes("--read") && first) table(first);
else if (first && second) await play(first, second, third ? Number(third) : undefined);
else throw new Error("goalRound.ts <lands.json> <folder> [at once] [--minutes=] | --read <folder>");

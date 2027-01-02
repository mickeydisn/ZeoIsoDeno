/**
 * The report page of a round: how many reach age 7, the minutes of each age, the full table, and the words of the agent.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/roundReport.ts <round folder> [<last round>] [--notes=<file.md>]
 * Output: agent-tools/notebook/rounds/<round>.html (French), the older round page to archive/. Run by goalRound.ts at the end of a round.
 */
import { basename, resolve } from "jsr:@std/path";
import { analysis, esc, markdown, n0, publish, table, tiles } from "../../notebook/page.ts";
import { read } from "../journals.ts";
import { roundTable } from "./roundTable.ts";

interface Result {
  nom: string;
  carte: string;
  ages: Record<string, number | string>;
  habitants: number | null;
  erreur: string;
}

const AGES = ["2", "3", "4", "5", "6", "7"];

export async function roundReport(folder: string, last?: string, notes?: string): Promise<string> {
  const name = basename(folder), lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${folder}/cartes.json`));
  const results = read<Result>(`${folder}/resultats.jsonl`), done = results.filter((r) => "7" in r.ages);
  const median = (l: number[]) => l.length ? n0([...l].sort((a, b) => a - b)[l.length >> 1]) : "–";
  const rows = Object.keys(lands).map((land) => {
    const r = results.find((x) => x.nom === land);
    return [land, lands[land], ...AGES.map((a) => r?.ages[a] ?? "–"), r?.habitants ?? "–", !r ? "pas fini" : "7" in r.ages ? "arrivée" : "arrêtée"];
  });
  const commit = await Deno.readTextFile(`${folder}/commit.txt`).then((t) => t.trim(), () => "–");
  return await publish(`rounds/${name}.html`, `Tournée ${name}`, [
    `<h1>Tournée ${esc(name)}</h1>`,
    tiles([
      ["Villes à l'âge 7", `${done.length} / ${rows.length}`, "sans aide"],
      ["Arrivée à l'âge 7", `${median(done.map((r) => Number(r.ages["7"])))} min`, "médiane des villes arrivées"],
      ["Code joué", esc(commit), "commit du lancement"],
    ]),
    await analysis(notes),
    "<h2>Les villes, minute d'arrivée à chaque âge</h2>",
    table(["Ville", "Carte", ...AGES.map((a) => `Âge ${a}`), "Habitants", "Fin"], rows),
    "<h2>Le détail</h2>",
    markdown(roundTable(folder, last)),
  ].join("\n"));
}

if (import.meta.main) {
  const [folder, last] = Deno.args.filter((a) => !a.startsWith("--")).map((a) => resolve(a));
  if (!folder) throw new Error("roundReport.ts <round folder> [<last round>] [--notes=<file.md>]");
  await roundReport(folder, last, Deno.args.find((a) => a.startsWith("--notes="))?.slice(8));
}

/**
 * The report page of a town council: the map of the town, the before / after table, the words of the agent and of the inhabitants.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/councilReport.ts <folder> [--against=<other folder>] [--notes=<file.md>]
 * Output: agent-tools/notebook/council/conseil.html and carte.png (French, not in Git). Run by council.ts at each barrier.
 */
import { analysis, markdown, publish } from "../../notebook/page.ts";

type Sheet = Record<string, unknown>;
const LINES: [string, string][] = [
  ["Temps de jeu à la barrière (min)", "minutes"], ["Âge", "age"], ["Habitants", "people"], ["Bâtiments", "buildings"], ["Recherches", "research"],
  ["Étapes de monuments", "stages"], ["Objets produits", "made"], ["Travail (%)", "work"], ["Marche (%)", "walk"], ["Attente (%)", "wait"], ["Sans métier (%)", "free"], ["Humeur", "mood"],
];

/** The figures of one play, or of two side by side, in Markdown (also printed by council.ts). */
export const councilTable = (before: Sheet | null, after: Sheet): string =>
  [`| | ${before ? "avant | " : ""}après |`, `|---|${before ? "---|" : ""}---|`, ...LINES.map(([name, k]) => `| ${name} | ${before ? `${before[k]} | ` : ""}${after[k]} |`)].join("\n");

export async function councilReport(folder: string, against?: string, notes?: string): Promise<string> {
  const sheet = async (dir: string): Promise<Sheet> => JSON.parse(await Deno.readTextFile(`${dir}/bilan.json`));
  const now = await sheet(folder), out = new URL("../../notebook/council/", import.meta.url);
  await Deno.mkdir(out, { recursive: true });
  await Deno.copyFile(`${folder}/carte.png`, new URL("carte.png", out));
  return await publish("council/conseil.html", "Conseil de ville", [
    "<h1>Conseil de ville</h1>",
    await analysis(notes),
    "<h2>La ville</h2>",
    '<p><a href="carte.png"><img src="carte.png" alt="carte de la ville"></a></p>',
    "<h2>Les chiffres</h2>",
    markdown(councilTable(against ? await sheet(against) : null, now)),
    "<h2>Ce que disent les habitants</h2>",
    `<details><summary>Le rapport de la barrière</summary>${markdown(await Deno.readTextFile(`${folder}/rapport.md`))}</details>`,
  ].join("\n"));
}

if (import.meta.main) {
  const flag = (n: string) => Deno.args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
  const folder = Deno.args.find((a) => !a.startsWith("--"));
  if (!folder) throw new Error("councilReport.ts <folder> [--against=<other folder>] [--notes=<file.md>]");
  await councilReport(folder, flag("against"), flag("notes"));
}

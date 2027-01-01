/**
 * The report page of the speed measures: the late pictures of lag.ts, and apart the words and before / after tables of the agent.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/display/speedReport.ts <notes.md> [--lag=<folder of lag.ts>]
 * Output: agent-tools/notebook/speed/fluidite.html (French), the only one: it is replaced.
 */
import { basename } from "jsr:@std/path";
import { analysis, n0, publish, table } from "../notebook/page.ts";

const notes = Deno.args.find((a) => !a.startsWith("--")), lag = Deno.args.find((a) => a.startsWith("--lag="))?.slice(6);
if (!notes) throw new Error("speedReport.ts <notes.md> [--lag=<folder>]");

const parts = ["<h1>Fluidité du jeu</h1>"];
if (lag) {
  const rows: (string | number)[][] = [];
  for await (const e of Deno.readDir(lag)) {
    if (!e.name.endsWith(".json")) continue;
    const r: { late?: { gap: number }[]; limit?: number } = JSON.parse(await Deno.readTextFile(`${lag}/${e.name}`));
    if (r.late) rows.push([basename(e.name, ".json"), r.limit ?? "–", r.late.length, n0(Math.max(0, ...r.late.map((x) => x.gap)))]);
  }
  rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  parts.push("<h2>Images en retard</h2>", table(["Cas", "Seuil (ms)", "Images en retard", "La pire (ms)"], rows));
}
parts.push(await analysis(notes));
await publish("speed/fluidite.html", "Fluidité du jeu", parts.join("\n"));

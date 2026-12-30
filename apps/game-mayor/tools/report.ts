/**
 * The report of a game from the command line, the same as the button of the app "Parties et maire".
 *
 *   deno run -A --no-lock --no-check apps/game-mayor/tools/report.ts <save file name> [--observe]
 *
 * `--observe` first puts the mayor before a copy of the game (seconds to 3 minutes).
 */
import { makeReport } from "../server/makeReport.ts";
import { start } from "../server/runs.ts";
import { listSaves } from "../server/saves.ts";

const [file, flag] = Deno.args;
if (!file) {
  console.log(`Parties : ${(await listSaves()).map((s) => s.file).join(", ")}`);
  Deno.exit(2);
}
if (flag === "--observe") {
  const { running } = await import("../server/runs.ts");
  await start("observe", file, 0);
  while (running()) await new Promise((ok) => setTimeout(ok, 500));
}
const { path, text } = await makeReport(file);
console.log(text);
console.error(`\nÉcrit dans ${path}`);

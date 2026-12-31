/**
 * The report of a journal (robot/journal.ts), made again from its lines: for a run that was cut before its end.
 *
 *   deno run -A --no-lock --no-check agent-tools/maire-equilibre/journal.ts <folder>
 */
import { writeReport } from "../../apps/game-rules/tools/robot/journal.ts";

const [dir] = Deno.args;
if (!dir) throw new Error("a folder is needed");
writeReport(dir);
console.log(`${dir}/suivi.md`);

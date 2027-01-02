/**
 * The report of the analysis: deno task rules:analyze [folder] [--json] [--all]
 * The roots are listed; the issues that only follow from them are counted, and listed with --all.
 * Exits with 1 when there is an error.
 */
import { analyzeFiles } from "../../../libs/server/rules/analysisFiles.ts";
import { STEPS } from "../../../libs/web/gameUi/messages/tutorial.ts";

const json = Deno.args.includes("--json");
const report = await analyzeFiles(Deno.args.find((a) => !a.startsWith("--")), { tutorial: STEPS });
if (json) console.log(JSON.stringify(report, null, 2));
else {
  const all = Deno.args.includes("--all");
  for (const i of report.issues) {
    if (i.causedBy && !all) continue;
    console.log(`${i.severity.padEnd(7)} ${i.code}${i.age ? ` [age ${i.age}]` : ""}: ${i.message}${i.causedBy ? ` (follows from ${i.causedBy.join(", ")})` : ""}`);
  }
  if (report.stats.consequences && !all) console.log(`
${report.stats.consequences} more issues follow from the ones above (--all to list them)`);
  console.log("\n" + Object.entries(report.stats).map(([k, v]) => `${k}=${v}`).join("  "));
}
Deno.exit(report.ok ? 0 : 1);

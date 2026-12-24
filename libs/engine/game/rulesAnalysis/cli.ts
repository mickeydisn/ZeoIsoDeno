/**
 * The report of the analysis: deno task rules:analyze [folder] [--json]
 * Exits with 1 when there is an error.
 */
import { analyzeFiles } from "./files.ts";

const json = Deno.args.includes("--json");
const report = await analyzeFiles(Deno.args.find((a) => !a.startsWith("--")));
if (json) console.log(JSON.stringify(report, null, 2));
else {
  for (const i of report.issues) console.log(`${i.severity.padEnd(7)} ${i.code}${i.age ? ` [age ${i.age}]` : ""}: ${i.message}`);
  console.log("\n" + Object.entries(report.stats).map(([k, v]) => `${k}=${v}`).join("  "));
}
Deno.exit(report.ok ? 0 : 1);

/**
 * The objectives of the rules on disk, against the composed buildings:
 *   deno run -A agent-tools/mayor/rules/objectivesReport.ts
 * Each objective (age, condition, next, what it needs), the steps on a building a quarter has, the duplicates, the
 * analysis of the chains, the quarters of each age no objective speaks of, and the texts that do not name what they ask.
 */
import { analyzeFiles } from "../../../libs/server/rules/analysisFiles.ts";
import { STEPS } from "../../../libs/web/gameUi/messages/tutorial.ts";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { conditionAge, minuteSteps, orderedObjectives, partsBeforeQuarter, partsFor, quartersOf, soloSteps, walk } from "@iso-engine/game/rulesAnalysis/quarters.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { ObjectiveDef, Stack } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText()));
const bare = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’]/g, "'").replace(/^(le |la |les |l')/, "");
const ages = new Map(minuteSteps(rules).map((s) => [s.o.id, s.age]));
const ageOf = (o: ObjectiveDef) => ages.get(o.id) ?? conditionAge(rules, o.when);
const list = (s: Stack[]) => s.map((x) => `${x.n} ${x.id}`).join(", ");
const research = (id: string): string => {
  const u = unlockOf(rules, id)!;
  return `${id}(${list(u.cost)}${u.needs ? `; after ${u.needs}` : ""}${u.needsBuilds ? `; with ${u.needsAny ? "one of " : ""}${u.needsBuilds}` : ""})`;
};
function needs(o: ObjectiveDef): string {
  const c = o.when;
  if (c.type === "unlocked") return research(c.unlock);
  if (c.type !== "built" && c.type !== "grown" && c.type !== "stage") return "";
  const b = rules.builds.find((x) => x.id === c.build)!, kind = c.type === "grown" ? b.grows?.kinds.find((k) => k.id === c.kind) : undefined;
  const gates = [...rules.unlocks.filter((u) => u.effects.builds?.includes(b.id)).map((u) => u.id), ...(kind?.unlock ? [kind.unlock] : [])];
  return [`cost ${list(kind?.cost ?? b.cost)}`, ...gates.map(research)].join(" | ");
}

const all = orderedObjectives(rules);
console.log(`problems: ${problems.length} ${problems.join("; ")}`);
const count = new Map<string, number>();
for (const o of all) count.set(`age ${ageOf(o)} ${o.line}`, (count.get(`age ${ageOf(o)} ${o.line}`) ?? 0) + 1);
console.log(`objectives: ${all.length} of ${rules.objectives.length}\n`, [...count].sort().map(([k, n]) => `${k}: ${n}`).join("\n "));

console.log("\n## objectives");
for (const o of all) console.log(`${ageOf(o)} ${o.line} ${o.id} -> ${o.next ?? "-"} ${JSON.stringify(o.when)}\n    ${o.text}\n    ${needs(o)}`);

console.log("\n## solo building although a quarter has it (taught: the first steps by hand, before the quarter)");
const taught = new Set(STEPS.flatMap((s) => s.quest ? [s.quest] : []));
for (const s of soloSteps(rules, taught)) console.log(`${s.taught ? "taught  " : "LEFTOVER"} ${s.id} (age ${s.age}) ${s.build}: ${s.parts.map((p) => `${p.quarter.id}/${p.kind.id}`).join(" ")}`);
const stuck = walk(rules);
console.log("\n## the line played with only what it asked for:", stuck.length ? "\n" + stuck.join("\n") : "every step can be done");
console.log("\n## part asked before its quarter is put down:", partsBeforeQuarter(rules).join(" ") || "none");

const same = new Map<string, string[]>();
for (const o of all) same.set(JSON.stringify(o.when), [...(same.get(JSON.stringify(o.when)) ?? []), o.id]);
console.log("## duplicates:", [...same.values()].filter((l) => l.length > 1).map((l) => l.join("=")).join(" ") || "none");
console.log("## not reached by any chain (cycle or orphan):", rules.objectives.filter((o) => !o.planet && !all.includes(o)).map((o) => o.id).join(" ") || "none");

console.log("\n## analysis (goal_*)");
const report = await analyzeFiles(undefined, { tutorial: STEPS });
for (const i of report.issues.filter((i) => i.code.startsWith("goal") || i.code.startsWith("tutorial"))) console.log(`${i.severity} ${i.code}: ${i.message}`);

console.log("\n## quarters of an age no objective speaks of");
const spoken = new Set(all.flatMap((o) => "build" in o.when ? [o.when.build] : []));
for (const q of quartersOf(rules)) if (!spoken.has(q.id)) console.log(`age ${q.age} ${q.id} ${q.name}`);

console.log("\n## texts that do not name what they ask");
for (const o of all) {
  const c = o.when;
  if (c.type !== "built" && c.type !== "grown") continue;
  const b = rules.builds.find((x) => x.id === c.build)!, k = c.type === "grown" ? b.grows?.kinds.find((x) => x.id === c.kind) : undefined;
  const lack = [b.name, ...(k ? [k.name] : [])].filter((n) => !bare(o.text).includes(bare(n)));
  if (lack.length) console.log(`${o.id}: ${lack.join(" + ")} <- ${o.text}`);
}

console.log("\n## texts (research, help, tutorial) naming a building a quarter has");
const solos = rules.builds.filter((b) => !b.hidden && !b.tableOf && partsFor(rules, b.id).length);
const merged = mergePhases({ all: JSON.parse(await readGameText()) }).value as { texts: Record<string, string> };
for (const [id, t] of [...rules.unlocks.map((u) => [`unlock ${u.id}`, u.text ?? ""]), ...Object.entries(merged.texts)]) {
  const hit = solos.filter((b) => new RegExp(`(?<![a-z])${bare(b.name).replace(/[()]/g, "\\$&")}(?![a-z])`).test(bare(t)));
  if (hit.length) console.log(`${id} [${hit.map((b) => b.name)}] ${t}`);
}

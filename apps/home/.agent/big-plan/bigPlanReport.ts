/**
 * Prints the big plan for the refresh-big-plan skill (step 2): what the owner
 * said (review.json) section by section, grouped by area, with the
 * dependencies; then the new ideas and the problems of plan.json.
 *   deno run --allow-read apps/home/.agent/big-plan/bigPlanReport.ts
 */
import { loadPlan, loadReview } from "../../bigPlan.ts";
import { AREA_ORDER, AREAS, neededBy, ownerOrder, planProblems, STATUSES, unanswered } from "../../web/big-plan/model.ts";

const plan = await loadPlan();
const review = await loadReview();
const ordered = ownerOrder(plan.sections, review.order);
const users = neededBy(plan.sections);

console.log(`Plan refreshed ${plan.refreshedAt || "never"} at ${plan.gitHead || "?"} · ${plan.sections.length} sections`);
console.log(`Owner order set: ${review.order.length ? "yes" : "no"}`);

for (const area of AREA_ORDER) {
  const list = ordered.filter((s) => s.area === area);
  if (!list.length) continue;
  console.log(`\n## ${AREAS[area].label} (${area}: ${AREAS[area].paths})`);
  for (const [i, s] of list.entries()) {
    const it = review.items[s.id];
    const tag = it?.status ? STATUSES[it.status].toUpperCase() : "—";
    const wait = unanswered(it, s.agentNote) ? "  ← NEW COMMENT, answer it" : "";
    console.log(`${String(i + 1).padStart(2)}. [${tag}] ${s.id} (score ${s.score})${wait}`);
    if (s.dependsOn.length) console.log(`    depends on: ${s.dependsOn.join(", ")}`);
    if (users.get(s.id)?.length) console.log(`    needed by:  ${users.get(s.id)!.join(", ")}`);
    if (it?.comment?.trim()) console.log(`    comment (${it.updatedAt ?? "?"}): ${it.comment.trim().replace(/\n/g, "\n    ")}`);
  }
}

const orphans = Object.keys(review.items).filter((id) => !plan.sections.some((s) => s.id === id));
if (orphans.length) console.log(`\nReview entries with no section (renamed or removed ids!): ${orphans.join(", ")}`);

console.log(`\nNew ideas: ${review.newIdeas.length || "none"}`);
for (const idea of review.newIdeas) console.log(`- [${idea.id}] ${idea.text}`);

const problems = planProblems(plan);
console.log(`\nplan.json problems: ${problems.length ? "\n- " + problems.join("\n- ") : "none"}`);

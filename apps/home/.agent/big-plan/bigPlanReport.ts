/**
 * Prints what the owner said on the big plan page (review.json), section by
 * section, for the refresh-big-plan skill (step 2).
 *   deno run --allow-read apps/home/.agent/big-plan/bigPlanReport.ts
 */
import { loadPlan, loadReview } from "../../bigPlan.ts";
import { ownerOrder, STATUSES, unanswered } from "../../web/big-plan/model.ts";

const plan = await loadPlan();
const review = await loadReview();
const ordered = ownerOrder(plan.sections, review.order);

console.log(`Plan refreshed ${plan.refreshedAt || "never"} at ${plan.gitHead || "?"} · ${plan.sections.length} sections`);
console.log(`Owner order set: ${review.order.length ? "yes" : "no"}\n`);

for (const [i, s] of ordered.entries()) {
  const it = review.items[s.id];
  const tag = it?.status ? STATUSES[it.status].toUpperCase() : "—";
  const wait = unanswered(it, s.agentNote) ? "  ← NEW COMMENT, answer it" : "";
  console.log(`${String(i + 1).padStart(2)}. [${tag}] ${s.id} (score ${s.score})${wait}`);
  if (it?.comment?.trim()) console.log(`    comment (${it.updatedAt ?? "?"}): ${it.comment.trim().replace(/\n/g, "\n    ")}`);
}

const orphans = Object.keys(review.items).filter((id) => !plan.sections.some((s) => s.id === id));
if (orphans.length) console.log(`\nReview entries with no section (renamed or removed ids!): ${orphans.join(", ")}`);

console.log(`\nNew ideas: ${review.newIdeas.length || "none"}`);
for (const idea of review.newIdeas) console.log(`- [${idea.id}] ${idea.text}`);

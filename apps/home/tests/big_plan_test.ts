/**
 * The big plan stays readable by its page: plan.json and review.json are valid,
 * and every path a section names exists.
 */
import { assertEquals } from "@std/assert";
import { loadPlan, loadReview } from "../bigPlan.ts";
import { ownerOrder, planProblems, reviewProblems, unanswered } from "../web/big-plan/model.ts";

const ROOT = new URL("../../../", import.meta.url);

Deno.test("plan.json is valid", async () => {
  assertEquals(planProblems(await loadPlan()), []);
});

Deno.test("review.json is valid", async () => {
  assertEquals(reviewProblems(await loadReview()), []);
});

Deno.test("every path of the plan exists", async () => {
  const missing: string[] = [];
  for (const s of (await loadPlan()).sections) {
    for (const p of s.where) {
      try {
        await Deno.stat(new URL(p, ROOT));
      } catch {
        missing.push(`${s.id}: ${p}`);
      }
    }
  }
  assertEquals(missing, []);
});

Deno.test("owner order and unanswered comments", () => {
  const s = (id: string, score: number) => ({ id, score }) as never;
  assertEquals(ownerOrder([s("a", 10), s("b", 90), s("c", 50)], ["c"]).map((x: { id: string }) => x.id), ["c", "b", "a"]);
  assertEquals(unanswered({ comment: "x", updatedAt: "2026-12-21" }, { at: "2026-12-20", text: "ok" }), true);
  assertEquals(unanswered({ comment: "x", updatedAt: "2026-12-19" }, { at: "2026-12-20", text: "ok" }), false);
  assertEquals(unanswered({ comment: " " }, undefined), false);
});

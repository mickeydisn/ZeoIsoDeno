/**
 * The big plan stays readable by its page: plan.json and review.json are valid,
 * and every path a section or a task names exists.
 */
import { assertEquals } from "@std/assert";
import { loadPlan, loadReview } from "../bigPlan.ts";
import {
  dependencyAllowed,
  dependencyOrder,
  findCycle,
  ownerOrder,
  type PlanSection,
  planProblems,
  reviewProblems,
  unanswered,
} from "../web/big-plan/model.ts";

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
    for (const p of [...s.where, ...(s.tasks ?? []).flatMap((t) => t.where ?? [])]) {
      try {
        // realPath gives the letters of the disk: Windows forgives a wrong capital, Linux does not
        const real = (await Deno.realPath(new URL(p, ROOT))).replaceAll("\\", "/");
        if (!real.endsWith(p.replace(/\/+$/, ""))) missing.push(`${s.id}: ${p} (capitals: ${real})`);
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

Deno.test("dependencies: cycles, direction, order", () => {
  const s = (id: string, score: number, dependsOn: string[] = []) => ({ id, score, dependsOn }) as PlanSection;
  assertEquals(findCycle([s("a", 1, ["b"]), s("b", 1, ["c"]), s("c", 1, ["a"])]), ["a", "b", "c", "a"]);
  assertEquals(findCycle([s("a", 1, ["b"]), s("b", 1)]), null);
  assertEquals(dependencyOrder([s("a", 90, ["b"]), s("b", 10), s("c", 50)]).map((x) => x.id), ["c", "b", "a"]);
  assertEquals(dependencyAllowed("iso-game", "libs"), true);
  assertEquals(dependencyAllowed("libs", "iso-game"), false);
  assertEquals(dependencyAllowed("iso-game", "game-3d"), false);
  assertEquals(dependencyAllowed("apps", "game-iso"), false);
  assertEquals(dependencyAllowed("libs", "project"), true);
  assertEquals(dependencyAllowed("project", "game-3d"), true);
});

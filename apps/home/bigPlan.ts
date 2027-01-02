/**
 * Server side of the big plan pages: reads plan.json and review.json of a plan
 * (apps/home/.agent/<plan id>/, see PLANS) and saves review.json from the page.
 * Types and checks: web/big-plan/model.ts.
 */
import { emptyPlan, emptyReview, type Plan, type PlanId, type Review, reviewProblems } from "./web/big-plan/model.ts";

const fileOf = (id: PlanId, name: "plan.json" | "review.json") => new URL(`./.agent/${id}/${name}`, import.meta.url);

async function readJson<T>(file: URL, fallback: () => T): Promise<T> {
  try {
    return { ...fallback(), ...JSON.parse(await Deno.readTextFile(file)) };
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return fallback();
    throw error;
  }
}

export const loadPlan = (id: PlanId): Promise<Plan> => readJson(fileOf(id, "plan.json"), emptyPlan);
export const loadReview = (id: PlanId): Promise<Review> => readJson(fileOf(id, "review.json"), emptyReview);

/** Saves the owner's review; throws the problems when it is not valid. */
export async function saveReview(id: PlanId, value: unknown): Promise<Review> {
  const review = { ...emptyReview(), ...(value as Partial<Review>) };
  const problems = reviewProblems(review);
  if (problems.length) throw new Error(problems.join("; "));
  const clean: Review = { order: review.order, items: review.items, newIdeas: review.newIdeas };
  await Deno.writeTextFile(fileOf(id, "review.json"), JSON.stringify(clean, null, 2) + "\n");
  return clean;
}

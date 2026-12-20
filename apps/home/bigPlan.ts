/**
 * Server side of the big plan page: reads plan.json and review.json
 * (apps/home/.agent/big-plan/) and saves review.json from the page.
 * Types and checks: web/big-plan/model.ts.
 */
import { emptyPlan, emptyReview, type Plan, type Review, reviewProblems } from "./web/big-plan/model.ts";

const DIR = new URL("./.agent/big-plan/", import.meta.url);
export const PLAN_FILE = new URL("plan.json", DIR);
export const REVIEW_FILE = new URL("review.json", DIR);

async function readJson<T>(file: URL, fallback: () => T): Promise<T> {
  try {
    return { ...fallback(), ...JSON.parse(await Deno.readTextFile(file)) };
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return fallback();
    throw error;
  }
}

export const loadPlan = (): Promise<Plan> => readJson(PLAN_FILE, emptyPlan);
export const loadReview = (): Promise<Review> => readJson(REVIEW_FILE, emptyReview);

/** Saves the owner's review; throws the problems when it is not valid. */
export async function saveReview(value: unknown): Promise<Review> {
  const review = { ...emptyReview(), ...(value as Partial<Review>) };
  const problems = reviewProblems(review);
  if (problems.length) throw new Error(problems.join("; "));
  const clean: Review = { order: review.order, items: review.items, newIdeas: review.newIdeas };
  await Deno.writeTextFile(REVIEW_FILE, JSON.stringify(clean, null, 2) + "\n");
  return clean;
}

/** Reading back the save fields of the life systems (all optional: an old save has none). */
import { isObject } from "../core/json.ts";
import type { LifePlaced, LifeState, QuarterPlan } from "./lifeTypes.ts";
import type { Point, Stack } from "./types.ts";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const stacks = (v: unknown): Stack[] =>
  (Array.isArray(v) ? v : []).filter((e) => isObject(e) && typeof e.id === "string" && isNum(e.n) && e.n > 0).map((e) => ({ id: e.id as string, n: Math.floor(e.n as number) }));
const points = (v: unknown): Point[] => (Array.isArray(v) ? v : []).filter((p): p is Point => isObject(p) && isNum(p.x) && isNum(p.y));

export function savedSite(e: Record<string, unknown>): LifePlaced {
  const due = stacks(e.due);
  return { ...(due.length ? { due } : {}), ...(isNum(e.costFactor) && e.costFactor > 0 ? { costFactor: e.costFactor } : {}) };
}

export function savedLife(r: Record<string, unknown>): LifeState {
  const out: LifeState = {};
  if (r.difficulty === "easy" || r.difficulty === "normal" || r.difficulty === "hard" || r.difficulty === "expert") out.difficulty = r.difficulty;
  const n = r.needs;
  if (isObject(n) && isNum(n.food) && isNum(n.sleep) && isNum(n.warmth) && isNum(n.at)) {
    out.needs = { food: n.food, sleep: n.sleep, warmth: n.warmth, at: n.at, ...(isNum(n.leaveAt) ? { leaveAt: n.leaveAt } : {}) };
  }
  if (Array.isArray(r.plans)) {
    const plans: QuarterPlan[] = [];
    for (const p of r.plans) {
      if (!isObject(p) || typeof p.name !== "string" || !Array.isArray(p.builds)) continue;
      const builds = p.builds.filter((b) => isObject(b) && typeof b.build === "string" && isNum(b.dx) && isNum(b.dy))
        .map((b) => ({ build: b.build as string, r: isNum(b.r) ? b.r : 0, dx: b.dx as number, dy: b.dy as number, cells: points(b.cells) }));
      plans.push({ name: p.name, builds, paths: points(p.paths) });
    }
    if (plans.length) out.plans = plans;
  }
  return out;
}

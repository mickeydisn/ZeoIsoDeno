/** Reading back the save fields of the life systems (all optional: an old save has none). */
import { isObject, isNum } from "../core/json.ts";
import type { LifePlaced, LifeState, QuarterPlan } from "./lifeTypes.ts";
import type { Point, Rise, Stack } from "./types.ts";

const stacks = (v: unknown): Stack[] =>
  (Array.isArray(v) ? v : []).filter((e) => isObject(e) && typeof e.id === "string" && isNum(e.n) && e.n > 0).map((e) => ({ id: e.id as string, n: Math.floor(e.n as number) }));
const points = (v: unknown): Point[] => (Array.isArray(v) ? v : []).filter((p): p is Point => isObject(p) && isNum(p.x) && isNum(p.y));

/** An improvement that waits for its materials (rise.ts). */
function savedRise(v: unknown): { rise?: Rise } {
  if (!isObject(v) || (v.kind !== "level" && v.kind !== "upgrade" && v.kind !== "reconvert" && v.kind !== "equip")) return {};
  const cells = points(v.cells), back = stacks(v.back);
  return {
    rise: {
      kind: v.kind,
      ...(v.level === 2 || v.level === 3 ? { level: v.level } : {}),
      ...(typeof v.into === "string" ? { into: v.into } : {}),
      ...(typeof v.tool === "string" ? { tool: v.tool } : {}),
      ...(cells.length ? { cells } : {}),
      ...(back.length ? { back } : {}),
      due: stacks(v.due),
      got: stacks(v.got),
    },
  };
}

export function savedSite(e: Record<string, unknown>): LifePlaced {
  const due = stacks(e.due);
  return { ...savedRise(e.rise), ...(due.length ? { due } : {}), ...(e.first === true && e.built !== true ? { first: true as const } : {}), ...(isNum(e.costFactor) && e.costFactor > 0 ? { costFactor: e.costFactor } : {}) };
}

export function savedLife(r: Record<string, unknown>): LifeState {
  const out: LifeState = {};
  if (r.difficulty === "easy" || r.difficulty === "normal" || r.difficulty === "hard" || r.difficulty === "expert") out.difficulty = r.difficulty;
  if (typeof r.skill === "string") out.skill = r.skill;
  if (r.calm === true) out.calm = true;
  const w = r.wolves;
  if (isObject(w) && isNum(w.day) && isNum(w.pen)) out.wolves = { day: w.day, pen: w.pen, ...(w.done === true ? { done: true } : {}) };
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

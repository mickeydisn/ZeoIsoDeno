/**
 * Prefabs (`rules.prefabs`) and saved quarter plans (`state.plans`): a group of buildings and paths
 * laid at once. The buildings are ghost sites: builders bring their pieces.
 */
import { baseCells } from "./growing.ts";
import type { Ctx } from "./ctx.ts";
import { tileKey } from "./graph.ts";
import type { PathPoint, PrefabDef, QuarterPlan } from "./lifeTypes.ts";
import { kindOf } from "./roads.ts";
import type { Placed, Point, Rules } from "./types.ts";

export const MAX_PLANS = 12;

/** What state.ts lends: one building site, a few path tiles, a refusal. */
export interface LayHooks {
  place(build: string, x: number, y: number, r: number, cells: Point[]): number;
  paths(tiles: Point[], kind: "earth" | "planks" | "stone"): void;
  refuse(code: string, vars?: Record<string, string | number>): never;
}

/** The buildings a prefab puts down at (x, y), with their cells. */
export function prefabSites(p: PrefabDef, x: number, y: number) {
  return p.builds.map((b) => {
    const cells: Point[] = [];
    for (let i = 0; i < (b.w ?? 1); i++) for (let j = 0; j < (b.h ?? 1); j++) cells.push({ x: x + b.dx + i, y: y + b.dy + j });
    return { build: b.build, x: x + b.dx, y: y + b.dy, r: b.r ?? 0, cells };
  });
}

/** Lays buildings then paths. Everything or nothing (a refusal gives back the state as it was). */
function lay(c: Ctx, sites: { build: string; x: number; y: number; r: number; cells: Point[] }[], paths: PathPoint[], hooks: LayHooks) {
  const reach = c.rules.settings.placeReach * 2;
  const near = [...sites, ...paths];
  if (c.s.player && near.length && !near.some((p) => Math.hypot(p.x - c.s.player!.x, p.y - c.s.player!.y) <= reach)) hooks.refuse("far", { n: reach });
  const ids = sites.map((b) => hooks.place(b.build, b.x, b.y, b.r, b.cells));
  const taken = new Set(c.s.placed.flatMap((p) => p.cells.map((k) => tileKey(k.x, k.y))));
  for (const kind of ["earth", "planks", "stone"] as const) {
    const tiles = paths.filter((t) => (t.kind ?? "earth") === kind && !taken.has(tileKey(t.x, t.y)) && !c.s.paths[tileKey(t.x, t.y)]);
    if (tiles.length) hooks.paths(tiles.map((t) => ({ x: t.x, y: t.y })), kind);
  }
  if (ids.length) c.events.push({ type: "stamped", ids });
}

export function usePrefab(c: Ctx, id: string, x: number, y: number, hooks: LayHooks) {
  const p = c.rules.prefabs?.find((f) => f.id === id);
  if (!p || !Number.isFinite(x) || !Number.isFinite(y)) hooks.refuse("unknown");
  if ((p.age ?? 1) > c.s.age || (p.needs && !c.s.unlocks.includes(p.needs))) hooks.refuse("need_plan");
  lay(c, prefabSites(p, x, y), p.paths.map((t) => ({ ...t, x: x + t.x, y: y + t.y })), hooks);
}

const planUnlocked = (c: Ctx) => c.s.unlocks.some((id) => c.rules.unlocks.find((u) => u.id === id)?.effects.stamp);

/** Keeps the buildings `ids` and the paths around them under a name (the same name replaces). */
export function savePlan(c: Ctx, name: string, ids: number[], hooks: LayHooks) {
  if (!planUnlocked(c)) hooks.refuse("need_plan");
  const title = typeof name === "string" ? name.trim().slice(0, 30) : "";
  const src = Array.isArray(ids) ? [...new Set(ids)].map((id) => c.s.placed.find((p) => p.id === id)).filter((p) => !p?.part) : [];
  if (!title || !src.length || src.length > 60 || src.some((p) => !p || !p.built)) hooks.refuse("unknown");
  const list = src as Placed[];
  const xs = list.flatMap((p) => p.cells.map((k) => k.x)), ys = list.flatMap((p) => p.cells.map((k) => k.y));
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const paths: PathPoint[] = [];
  for (const [k, tile] of Object.entries(c.s.paths)) {
    const [x, y] = k.split(",").map(Number);
    if (x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2) paths.push({ x: x - x0, y: y - y0, kind: kindOf(tile) });
  }
  const plan: QuarterPlan = {
    name: title,
    builds: list.map((p) => ({ build: p.build, r: p.r, dx: p.x - x0, dy: p.y - y0, cells: baseCells(p).map((k) => ({ x: k.x - x0, y: k.y - y0 })) })),
    paths,
  };
  const others = (c.s.plans ?? []).filter((q) => q.name !== title);
  if (others.length >= MAX_PLANS) hooks.refuse("plans_full", { n: MAX_PLANS });
  c.s.plans = [...others, plan];
}

export function deletePlan(c: Ctx, name: string, hooks: LayHooks) {
  if (!c.s.plans?.some((p) => p.name === name)) hooks.refuse("unknown");
  c.s.plans = c.s.plans!.filter((p) => p.name !== name);
}

export function usePlan(c: Ctx, name: string, x: number, y: number, hooks: LayHooks) {
  const plan = c.s.plans?.find((p) => p.name === name);
  if (!plan || !Number.isFinite(x) || !Number.isFinite(y)) hooks.refuse("unknown");
  const ox = Math.round(x), oy = Math.round(y);
  lay(
    c,
    plan.builds.map((b) => ({ build: b.build, x: ox + b.dx, y: oy + b.dy, r: b.r, cells: b.cells.map((k) => ({ x: ox + k.x, y: oy + k.y })) })),
    plan.paths.map((t) => ({ ...t, x: ox + t.x, y: oy + t.y })),
    hooks,
  );
}

/** The prefabs the player may lay now. */
export const prefabsOpen = (age: number, unlocks: readonly string[], rules: Rules) =>
  (rules.prefabs ?? []).filter((p) => (p.age ?? 1) <= age && (!p.needs || unlocks.includes(p.needs)));

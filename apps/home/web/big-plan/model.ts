/**
 * The plans (big-plan.html, big-plan-iso.html, big-plan-equilibre.html): their two files and their checks.
 * Labels here are English (the page UI); the text of plan.json is French.
 * plan.json is written by the refresh-big-plan skill, review.json by the page
 * (the owner's status, comment and order per section, and new ideas).
 * Pure TS: used by the page, the server (bigPlan.ts) and the tests.
 */

/** The plans: the id is the page, the API path and the folder of its two files (apps/home/.agent/<id>/). */
export const PLANS = {
  "big-plan": { label: "The big plan" },
  "big-plan-iso": { label: "The big plan ISO" },
  "big-plan-equilibre": { label: "The big plan balance" },
} as const satisfies Record<string, { label: string }>;
export type PlanId = keyof typeof PLANS;
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];
export const isPlanId = (id: string | undefined): id is PlanId => id !== undefined && Object.hasOwn(PLANS, id);

/**
 * The areas of the plan, bottom to top, as in .agent/cleaner/SKILL-clean-structure.md.
 * Every section lives in one area. `rank` gives the import direction: a code
 * section depends only on sections of the same or a lower rank. `project`
 * (design, release, structure) has no rank: it may depend on and be needed by any area.
 */
export const AREAS = {
  libs: { label: "Engine & libs", paths: "libs/engine, libs/web, libs/server", rank: 0 },
  "iso-game": { label: "Iso game engine", paths: "iso-game/", rank: 1 },
  apps: { label: "Tools (apps)", paths: "apps/* editors and generators", rank: 2 },
  "game-iso": { label: "Game iso (2D)", paths: "removed: the first 2D game", rank: 2 },
  "game-iso2": { label: "Game iso 2 (2D)", paths: "apps/game-iso2", rank: 2 },
  "game-3d": { label: "Game 3D", paths: "removed: the 3D game (iso-game/3d, libs/3d stay for the editors)", rank: 3 },
  project: { label: "Project", paths: "game design, structure, release", rank: null },
} as const satisfies Record<string, { label: string; paths: string; rank: number | null }>;
export type AreaId = keyof typeof AREAS;
export const AREA_ORDER = Object.keys(AREAS) as AreaId[];

/** The topic tags a section can carry (the area already says where it lives). */
export const TAGS = {
  interface: "Interface",
  tools: "Tools",
  gameplay: "Gameplay",
  content: "Content",
  generators: "Generators",
  infra: "Infra",
  quality: "Quality",
  business: "Release",
} as const;
export type TagId = keyof typeof TAGS;

export type Effort = "S" | "M" | "L";
export const EFFORTS: Record<Effort, string> = { S: "one session", M: "a few days", L: "weeks" };

/** Where a task stands in the code, set by the refresh from the explorers' reports. */
export type TaskState = "todo" | "doing" | "done";
export const TASK_STATES: Record<TaskState, string> = { todo: "To do", doing: "In progress", done: "Done" };

/** A sub-section of a section: one backlog item, about one session to a few days. */
export interface PlanTask {
  /** Kebab-case, unique inside its section. Its review key is `<section id>/<task id>`. */
  id: string;
  title: string;
  state: TaskState;
  detail?: string;
  effort?: Effort;
  where?: string[];
}

/** The review.json key of a task. */
export const taskKey = (sectionId: string, taskId: string) => `${sectionId}/${taskId}`;

/** Done / in progress / total tasks of some sections. */
export function progress(sections: PlanSection[]): { done: number; doing: number; total: number } {
  const tasks = sections.flatMap((s) => s.tasks ?? []);
  return {
    done: tasks.filter((t) => t.state === "done").length,
    doing: tasks.filter((t) => t.state === "doing").length,
    total: tasks.length,
  };
}

export interface AgentNote {
  /** ISO date of the answer: a comment saved after it is still unanswered. */
  at: string;
  text: string;
}

export interface PlanSection {
  /** Stable kebab-case id: review.json is keyed by it. */
  id: string;
  title: string;
  area: AreaId;
  tags: TagId[];
  /** Ids of the sections that must be done before this one. */
  dependsOn: string[];
  /** 0–100: how much it should be next. */
  score: number;
  scoreWhy: string;
  effort: Effort;
  why: string;
  /** What exists today. */
  state: string;
  ideas: string[];
  nextStep: string;
  /** Files or folders to open first. */
  where: string[];
  /** The backlog items of the section, in the order to do them. */
  tasks: PlanTask[];
  agentNote?: AgentNote;
  /** Made from an idea the owner wrote on the page. */
  fromOwner?: boolean;
}

export interface Plan {
  refreshedAt: string;
  gitHead: string;
  summary: string;
  sections: PlanSection[];
}

export type Status = "validate" | "refine" | "rejected";
export const STATUSES: Record<Status, string> = { validate: "Validated", refine: "To refine", rejected: "Rejected" };

/** A section, or a task (`<section id>/<task id>`), keyed in review.items. */
export interface ReviewItem {
  status?: Status;
  comment?: string;
  /** ISO date of the last change of status or comment. */
  updatedAt?: string;
}

export interface NewIdea {
  id: string;
  text: string;
  at: string;
}

export interface Review {
  /** The owner's order of the section ids (unknown ids are ignored, missing ones go last). */
  order: string[];
  /** Keyed by section id, or `<section id>/<task id>` for a task. */
  items: Record<string, ReviewItem>;
  newIdeas: NewIdea[];
}

export const emptyReview = (): Review => ({ order: [], items: {}, newIdeas: [] });

export const emptyPlan = (): Plan => ({ refreshedAt: "", gitHead: "", summary: "", sections: [] });

/** A dependency cycle among the sections (ids, first repeated at the end), or null. */
export function findCycle(sections: PlanSection[]): string[] | null {
  const deps = new Map(sections.map((s) => [s.id, s.dependsOn ?? []]));
  const state = new Map<string, 1 | 2>(); // 1 = on the path, 2 = done
  const path: string[] = [];
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 2) return null;
    if (state.get(id) === 1) return [...path.slice(path.indexOf(id)), id];
    state.set(id, 1);
    path.push(id);
    for (const d of deps.get(id) ?? []) {
      const cycle = deps.has(d) ? visit(d) : null;
      if (cycle) return cycle;
    }
    path.pop();
    state.set(id, 2);
    return null;
  };
  for (const s of sections) {
    const cycle = visit(s.id);
    if (cycle) return cycle;
  }
  return null;
}

/** The problems of a plan (empty when it is valid). */
export function planProblems(plan: Plan): string[] {
  const out: string[] = [];
  if (!Array.isArray(plan.sections)) return ["sections is not a list"];
  const byId = new Map<string, PlanSection>();
  for (const s of plan.sections) {
    const at = `section "${s.id}"`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id ?? "")) out.push(`${at}: id must be kebab-case`);
    if (byId.has(s.id)) out.push(`${at}: duplicate id`);
    byId.set(s.id, s);
    if (!s.title) out.push(`${at}: no title`);
    if (!(s.area in AREAS)) out.push(`${at}: unknown area "${s.area}"`);
    if (!Array.isArray(s.tags) || s.tags.length > 3) out.push(`${at}: 0 to 3 tags`);
    for (const t of s.tags ?? []) if (!(t in TAGS)) out.push(`${at}: unknown tag "${t}"`);
    if (!Array.isArray(s.dependsOn)) out.push(`${at}: dependsOn must be a list`);
    if (!Number.isInteger(s.score) || s.score < 0 || s.score > 100) out.push(`${at}: score must be an integer 0–100`);
    if (!(s.effort in EFFORTS)) out.push(`${at}: effort must be S, M or L`);
    if (!Array.isArray(s.ideas) || !Array.isArray(s.where)) out.push(`${at}: ideas and where must be lists`);
    if (s.agentNote && (!s.agentNote.at || !s.agentNote.text)) out.push(`${at}: agentNote needs at and text`);
    if (!Array.isArray(s.tasks)) out.push(`${at}: tasks must be a list`);
    const taskIds = new Set<string>();
    for (const t of s.tasks ?? []) {
      const tat = `${at} task "${t.id}"`;
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id ?? "")) out.push(`${tat}: id must be kebab-case`);
      if (taskIds.has(t.id)) out.push(`${tat}: duplicate id`);
      taskIds.add(t.id);
      if (!t.title) out.push(`${tat}: no title`);
      if (!(t.state in TASK_STATES)) out.push(`${tat}: state must be todo, doing or done`);
      if (t.effort !== undefined && !(t.effort in EFFORTS)) out.push(`${tat}: effort must be S, M or L`);
      if (t.where !== undefined && !Array.isArray(t.where)) out.push(`${tat}: where must be a list`);
    }
  }
  for (const s of plan.sections) {
    for (const d of s.dependsOn ?? []) {
      const dep = byId.get(d);
      if (!dep) out.push(`section "${s.id}": depends on unknown "${d}"`);
      else if (d === s.id) out.push(`section "${s.id}": depends on itself`);
      else if (!dependencyAllowed(s.area, dep.area)) {
        out.push(`section "${s.id}" (${s.area}) depends on "${d}" (${dep.area}): against the import direction`);
      }
    }
  }
  const cycle = findCycle(plan.sections);
  if (cycle) out.push(`dependency cycle: ${cycle.join(" → ")}`);
  return out;
}

/** The rank of the 2D apps: areas side by side, never linked to each other. */
const APP_RANK = AREAS.apps.rank;

/** May a section of area `from` depend on one of area `to`? (same direction as the imports) */
export function dependencyAllowed(from: AreaId, to: AreaId): boolean {
  const a = AREAS[from]?.rank, b = AREAS[to]?.rank;
  if (a === null || b === null || a === undefined || b === undefined) return true;
  if (a === APP_RANK && b === APP_RANK) return from === to; // an app never imports another app
  return b <= a;
}

/** The problems of a review (empty when it is valid). */
export function reviewProblems(review: Review): string[] {
  const out: string[] = [];
  if (!Array.isArray(review.order) || review.order.some((id) => typeof id !== "string")) out.push("order must be a list of ids");
  if (!review.items || typeof review.items !== "object") out.push("items must be an object");
  for (const [id, item] of Object.entries(review.items ?? {})) {
    if (item.status !== undefined && !(item.status in STATUSES)) out.push(`item "${id}": unknown status`);
    if (item.comment !== undefined && typeof item.comment !== "string") out.push(`item "${id}": comment must be text`);
  }
  if (!Array.isArray(review.newIdeas) || review.newIdeas.some((i) => !i.id || typeof i.text !== "string")) {
    out.push("newIdeas must be a list of { id, text, at }");
  }
  return out;
}

/** The sections in the owner's order: ordered ids first, the others after, by score. */
export function ownerOrder(sections: PlanSection[], order: string[]): PlanSection[] {
  const rank = new Map(order.map((id, i) => [id, i]));
  return [...sections].sort((a, b) => {
    const ra = rank.get(a.id) ?? Infinity, rb = rank.get(b.id) ?? Infinity;
    return ra !== rb ? ra - rb : b.score - a.score;
  });
}

/** For each section id, the ids of the sections that depend on it. */
export function neededBy(sections: PlanSection[]): Map<string, string[]> {
  const out = new Map<string, string[]>(sections.map((s) => [s.id, []]));
  for (const s of sections) for (const d of s.dependsOn ?? []) out.get(d)?.push(s.id);
  return out;
}

/**
 * The sections so that each comes after what it depends on (dependencies
 * outside `sections` are ignored); among the ready ones, the best score first.
 */
export function dependencyOrder(sections: PlanSection[]): PlanSection[] {
  const ids = new Set(sections.map((s) => s.id));
  const left = new Map(sections.map((s) => [s.id, (s.dependsOn ?? []).filter((d) => ids.has(d) && d !== s.id).length]));
  const users = neededBy(sections);
  const byId = new Map(sections.map((s) => [s.id, s]));
  const out: PlanSection[] = [];
  const ready = sections.filter((s) => left.get(s.id) === 0);
  while (ready.length) {
    ready.sort((a, b) => b.score - a.score);
    const s = ready.shift()!;
    out.push(s);
    for (const u of users.get(s.id) ?? []) {
      const n = left.get(u)! - 1;
      left.set(u, n);
      if (n === 0) ready.push(byId.get(u)!);
    }
  }
  // A cycle (refused by planProblems) would leave sections out: add them last.
  for (const s of sections) if (!out.includes(s)) out.push(s);
  return out;
}

/** True when the owner wrote a comment after the agent's last answer. */
export const unanswered = (item: ReviewItem | undefined, note: AgentNote | undefined): boolean =>
  !!item?.comment?.trim() && (!note || (item.updatedAt ?? "") > note.at);

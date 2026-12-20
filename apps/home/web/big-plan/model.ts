/**
 * The big plan (big-plan.html): its two files and their checks.
 * Labels here are English (the page UI); the text of plan.json is French.
 * plan.json is written by the refresh-big-plan skill, review.json by the page
 * (the owner's status, comment and order per section, and new ideas).
 * Pure TS: used by the page, the server (bigPlan.ts) and the tests.
 */

/** The tags a section can carry, with their label. */
export const TAGS = {
  interface: "Interface",
  tools: "Tools",
  engine: "Engine",
  "iso-game-engine": "Iso game engine",
  gameplay: "Gameplay",
  content: "Content",
  generators: "Generators",
  "3d": "3D",
  infra: "Infra",
  quality: "Quality",
  business: "Release",
} as const;
export type TagId = keyof typeof TAGS;

export type Effort = "S" | "M" | "L";
export const EFFORTS: Record<Effort, string> = { S: "one session", M: "a few days", L: "weeks" };

export interface AgentNote {
  /** ISO date of the answer: a comment saved after it is still unanswered. */
  at: string;
  text: string;
}

export interface PlanSection {
  /** Stable kebab-case id: review.json is keyed by it. */
  id: string;
  title: string;
  tags: TagId[];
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
  items: Record<string, ReviewItem>;
  newIdeas: NewIdea[];
}

export const emptyReview = (): Review => ({ order: [], items: {}, newIdeas: [] });

export const emptyPlan = (): Plan => ({ refreshedAt: "", gitHead: "", summary: "", sections: [] });

/** The problems of a plan (empty when it is valid). */
export function planProblems(plan: Plan): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  if (!Array.isArray(plan.sections)) return ["sections is not a list"];
  for (const s of plan.sections) {
    const at = `section "${s.id}"`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id ?? "")) out.push(`${at}: id must be kebab-case`);
    if (ids.has(s.id)) out.push(`${at}: duplicate id`);
    ids.add(s.id);
    if (!s.title) out.push(`${at}: no title`);
    if (!Array.isArray(s.tags) || s.tags.length < 1 || s.tags.length > 3) out.push(`${at}: 1 to 3 tags`);
    for (const t of s.tags ?? []) if (!(t in TAGS)) out.push(`${at}: unknown tag "${t}"`);
    if (!Number.isInteger(s.score) || s.score < 0 || s.score > 100) out.push(`${at}: score must be an integer 0–100`);
    if (!(s.effort in EFFORTS)) out.push(`${at}: effort must be S, M or L`);
    if (!Array.isArray(s.ideas) || !Array.isArray(s.where)) out.push(`${at}: ideas and where must be lists`);
    if (s.agentNote && (!s.agentNote.at || !s.agentNote.text)) out.push(`${at}: agentNote needs at and text`);
  }
  return out;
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

/** True when the owner wrote a comment after the agent's last answer. */
export const unanswered = (item: ReviewItem | undefined, note: AgentNote | undefined): boolean =>
  !!item?.comment?.trim() && (!note || (item.updatedAt ?? "") > note.at);

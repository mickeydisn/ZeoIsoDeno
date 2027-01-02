/**
 * What a building site waits for, who works at it, and why nothing moves: what the tooltip and the window of a site
 * say, asked to the rules of the builders (builders.ts, siteHelp.ts, building.ts) so the words never lie. Also the
 * action `siteBring`: the bag gives what it can. Pure.
 */
import { buildOn, priceFactor, reservesNear, stageLack, waitingStage } from "./building.ts";
import { coming, depotsOf, haulerReaches, payFromBag } from "./builders.ts";
import { placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { scaleCost } from "../day/difficulty.ts";
import { stockOf } from "../roads/roads.ts";
import { centerOf } from "../roads/graph.ts";
import { count } from "../goods/inventory.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { feteAsked } from "../roads/street.ts";
import { callFirst, siteReach } from "./siteHelp.ts";
import { amountIn } from "../goods/piles.ts";
import { routeBetween } from "../roads/links.ts";
import type { BuildDef, Citizen, GameState, Placed, Rules, Stack } from "../types.ts";

export interface SiteHelper {
  id: number;
  name: string;
  /** `wait`: there, for the materials of a stage that are not to be had. */
  doing: "fetch" | "haul" | "walk" | "build" | "wait";
  item?: string;
  n?: number;
}

export interface SiteMaterial {
  id: string;
  need: number;
  /** Already on the site (a stage is paid at once: nothing before). */
  brought: number;
  inBag: number;
  /** In the reserves that may serve this site. */
  inReserves: number;
  /** In the hands of those who come, or what they go to fetch. */
  onWay: number;
}

/**
 * building, coming (a builder walks there), supplying (materials on their way), missing (in no reserve), ready (one will
 * come), then why nobody comes: empty (no inhabitant), nobody (all have a job), busy (at other sites), far; fete.
 */
export type SiteState = "building" | "coming" | "supplying" | "missing" | "ready" | "empty" | "nobody" | "busy" | "far" | "fete";

export interface SiteStatus {
  progress: number;
  /** A monument in stages: the one that is paid for or built, of how many. */
  stage?: { n: number; of: number };
  /** The materials are those of a stage: all or nothing, taken when somebody works there. */
  staged: boolean;
  materials: SiteMaterial[];
  /** What no reserve holds (nor the bag, for a stage). */
  short: Stack[];
  /** A stage that waits for the town to grow. */
  people?: { have: number; need: number };
  helpers: SiteHelper[];
  state: SiteState;
}

const isSite = (rules: Rules, p: Placed): BuildDef | null => {
  const def = p.built ? undefined : buildOf(rules, p.build);
  return def && !def.salvage ? def : null;
};

/** What changes what is said of a site: asked again only when this does (at most once a game second for the rest). */
export function siteKey(s: GameState, p: Placed): string {
  const there = s.citizens.map((z) => z.at === p.id || z.trip?.work === p.id ? `${z.id}${z.phase}${z.carry?.n ?? ""}` : z.job === null ? "-" : "").join("");
  return JSON.stringify([p.id, p.built, p.first, Math.floor(s.time), Math.round(p.progress * 100), p.stage, p.due, s.inventory, there, s.placed.length]);
}

/** Null for a building that stands, and for a wreck. */
export function siteStatus(s: GameState, rules: Rules, p: Placed): SiteStatus | null {
  const def = isSite(rules, p);
  if (!def) return null;
  const c: Ctx = { s, rules, events: [] };
  const stages = def.stages?.length ?? 0, staged = waitingStage(def, p) && !p.due;
  const paying = staged ? def.stages![p.stage!].cost : stages ? def.stages![0].cost : def.cost;
  const near = staged ? reservesNear(s, p) : depotsOf(c);
  const materials = scaleCost(paying, p.costFactor).filter((x) => x.n > 0).map((x): SiteMaterial => ({
    id: x.id,
    need: x.n,
    brought: staged ? 0 : Math.max(0, x.n - (p.due?.find((d) => d.id === x.id)?.n ?? 0)),
    inBag: count(s.inventory, x.id),
    inReserves: amountIn(near, x.id),
    onWay: staged ? 0 : coming(c, p.id, x.id),
  }));
  const lack = staged ? stageLack(s, rules, p) : null;
  const short = lack?.items ?? materials.map((m) => ({ id: m.id, n: m.inReserves > 0 ? 0 : m.need - m.brought - m.onWay })).filter((x) => x.n > 0);
  const helpers: SiteHelper[] = [];
  for (const z of s.citizens) {
    const who = { id: z.id, name: z.name };
    if (z.trip?.work === p.id && (z.phase === "fetch" || z.phase === "haul")) helpers.push({ ...who, doing: z.phase, item: z.trip.item ?? undefined, ...(z.phase === "haul" ? { n: z.carry?.n ?? 0 } : {}) });
    else if (z.at === p.id && (z.phase === "toSite" || z.phase === "build")) helpers.push({ ...who, doing: z.phase === "toSite" ? "walk" : staged && short.length ? "wait" : "build" });
  }
  return {
    progress: p.progress,
    ...(stages && p.stage !== undefined ? { stage: { n: Math.min(stages, staged ? p.stage + 1 : p.stage), of: stages } } : {}),
    staged,
    materials,
    short,
    ...(lack?.people ? { people: lack.people } : {}),
    helpers,
    state: lack?.people ? "missing" : stateOf(c, p, staged, materials, short, helpers),
  };
}

function stateOf(c: Ctx, p: Placed, staged: boolean, materials: SiteMaterial[], short: Stack[], helpers: SiteHelper[]): SiteState {
  const { s, rules } = c, fete = feteAsked(s, rules);
  if (fete?.p.id === p.id && fete.have < fete.need && p.progress >= 0.99 - 1e-9) return "fete";
  if (staged && short.length) return "missing";
  const does = (...list: SiteHelper["doing"][]) => helpers.some((h) => list.includes(h.doing));
  if (does("build")) return "building";
  if (does("walk")) return "coming";
  if (does("fetch", "haul")) return "supplying";
  const due = !!p.due?.length;
  // nothing to fetch anywhere: every piece still to find is in no reserve
  if (due && materials.every((m) => m.need - m.brought - m.onWay <= 0 || m.inReserves <= 0)) return "missing";
  if (!s.citizens.length) return "empty";
  const jobless = s.citizens.filter((z) => z.job === null);
  if (!jobless.length) return "nobody";
  // (for a site put first, one who has nothing in hands leaves a site that is not)
  const first = (id?: number | null) => !!(id != null && placedOf(s, id)?.first);
  const leaves = (z: Citizen) => !!p.first && z.phase !== "haul" && !first(z.phase === "fetch" ? z.trip?.work : z.at);
  const free = jobless.filter((z) => !["fetch", "haul", "toSite", "build"].includes(z.phase) || leaves(z));
  if (!free.length) return "busy";
  const reach = siteReach(c), to = centerOf(p);
  const can = (z: Citizen) => due ? haulerReaches(c, z, p) : Math.hypot(to.x - z.x, to.y - z.y) <= reach || !!routeBetween(c, z.home, p.id);
  return free.some(can) ? "ready" : "far";
}

/** What the bag would give now: what is still to bring of the first price, or a whole stage (the bag first, then the reserves near). */
export function siteGift(st: SiteStatus): Stack[] {
  if (st.staged) return st.short.length ? [] : st.materials.map((m) => ({ id: m.id, n: Math.min(m.need, m.inBag) })).filter((x) => x.n > 0);
  return st.materials.map((m) => ({ id: m.id, n: Math.min(m.need - m.brought, m.inBag) })).filter((x) => x.n > 0);
}

/**
 * The action `siteBring`: the bag gives what it can to the site. A stage of a monument is paid whole or not at all, as
 * when one works there. Like `riseBring`, from anywhere.
 */
export function bringSite(c: Ctx, id: number): void {
  const p = placedOf(c.s, id), def = p && isSite(c.rules, p);
  if (!p || !def) throw new Refusal("unknown");
  const lacks = (st: Stack) => new Refusal("waiting_pieces", { item: nameOf(c.rules, st.id), n: st.n });
  if (p.due?.length) {
    if (!p.due.some((x) => count(c.s.inventory, x.id) > 0)) throw lacks(p.due[0]);
    return payFromBag(c, p);
  }
  if (!waitingStage(def, p)) throw new Refusal("unknown");
  const st = siteStatus(c.s, c.rules, p)!;
  if (st.short.length) throw lacks(st.short[0]);
  // the least work there is: it pays the stage, by the rule of the builders
  buildOn(c, p, def, 1e-6);
}

/** The action `siteFirst`: this site comes before the others for those without a job, or no more. */
export function firstSite(c: Ctx, id: number, on: boolean): void {
  const p = placedOf(c.s, id);
  if (!p || !isSite(c.rules, p)) throw new Refusal("unknown");
  if (!on) return void delete p.first;
  p.first = true;
  callFirst(c);
}

/**
 * What the next stage of a monument asks, and how much of it is at hand: the site's own count once it stands (`st`),
 * else (`st` null) the first stage's price against the bag and the reserves.
 */
export function stagePrice(s: GameState, rules: Rules, def: BuildDef, st: SiteStatus | null): (Stack & { have: number })[] {
  return st ? st.materials.map((m) => ({ id: m.id, n: m.need, have: m.inBag + m.inReserves }))
    : scaleCost(def.stages![0].cost, priceFactor(s, rules)).map((c) => ({ ...c, have: stockOf(s, rules, c.id) }));
}

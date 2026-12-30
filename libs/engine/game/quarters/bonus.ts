/**
 * What the blocks of a quarter give (bonuses) and what their absence takes (lacks), and the choices of the monuments
 * on the same figures (`settings.quarters`, quarters/types.ts). Pure; without the settings everything is neutral.
 *
 *   workshops, harvest, mine, farm, storage: speed, yield, carry, capacity for the parts of the same quarter
 *   homes: walk, work, food for those who live there; a centre of knowledge: the same and research, harvest and
 *   workshops for the whole town, once for each kind of block
 *
 * A quarter is looked at again only when its blocks change; the town (its people, its centres of knowledge) once a
 * game second.
 */
import { chosen } from "../goals/choices.ts";
import { placedOf } from "../kinds.ts";
import { overUnlocks } from "../research/overUnlocks.ts";
import { buildOf, tradeAge } from "../rules/lookup.ts";
import type { GrowKind, GrowsDef } from "../growing/types.ts";
import type { BonusOn, KindBonus, QuarterSettings } from "./types.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

const LAND = new Set(["harvest", "mine", "farm"]);

/** What a quarter is, from its blocks alone. */
interface Facts {
  g: GrowsDef;
  useful: number;
  decor: number;
  /** Places to sit of its blocks of rest. */
  seats: number;
  /** The bonuses, each kind of block once, with its name. */
  bonus: (KindBonus & { name: string; kind: string })[];
  /** The branch it has most useful blocks of. */
  main?: string;
  /** The age of a home in it: the quarter's, or that of the latest block with beds. */
  age: number;
}

const FACTS = new WeakMap<object, { key: string; rules: Rules; facts: Facts }>();

function factsOf(rules: Rules, p: Placed): Facts | null {
  const def = buildOf(rules, p.build), g = def?.grows;
  if (!g || !p.grow) return null;
  const done = p.grow.done, key = `${p.build} ${done.length} ${done.reduce((n, d) => n + d.n, 0)}`, was = FACTS.get(done);
  if (was && was.key === key && was.rules === rules) return was.facts;
  const facts: Facts = { g, useful: 0, decor: 0, seats: 0, bonus: [], age: def.age ?? 1 };
  const branches = new Map<string, number>(), seen = new Set<string>();
  for (const d of done) {
    const k = g.kinds.find((x) => x.id === d.kind);
    if (!k) continue;
    if (k.role === "decor") facts.decor += d.n;
    if (k.role === "rest") facts.seats += seatsOf(rules, k) * d.n;
    if (!k.role && !k.way) {
      facts.useful += d.n;
      if (k.branch) branches.set(k.branch, (branches.get(k.branch) ?? 0) + d.n);
    }
    if (k.gives?.beds) facts.age = Math.max(facts.age, k.gives.dwellerAge ?? 1);
    if (k.bonus && !seen.has(k.id)) {
      seen.add(k.id);
      facts.bonus.push(...k.bonus.map((b) => ({ ...b, name: k.name, kind: k.id })));
    }
  }
  facts.main = [...branches].sort((a, b) => b[1] - a[1])[0]?.[0];
  FACTS.set(done, { key, rules, facts });
  return facts;
}

const seatsOf = (rules: Rules, k: GrowKind): number => k.seats?.n ?? (k.gives?.work ? buildOf(rules, k.gives.work.build)?.seats?.n ?? 0 : 0);

/** The quarter of a building: itself when it grows, else the one it is a part of. */
export function quarterOfPlaced(s: GameState, p: Placed | undefined): Placed | undefined {
  if (!p) return undefined;
  return p.part ? placedOf(s, p.part.of) : p.grow ? p : undefined;
}

/** The settings once the bonuses and the lacks are awake, else null. */
export function comfortOf(s: GameState, rules: Rules): QuarterSettings | null {
  const q = rules.settings.quarters;
  return q && s.age >= q.from.comfort ? q : null;
}

/** The town at one moment: the bonuses of its centres of knowledge, and the people of each quarter. */
interface Town {
  sec: number;
  placed: Placed[];
  age: number;
  research: Map<BonusOn, number>;
  people: Map<number, number>;
  /** Asked for each person at each step: each quarter is read once. */
  facts: Map<number, Facts | null>;
  missing: Map<number, { decor: number; rest: number }>;
}
const TOWNS = new WeakMap<GameState, Town>();

function townOf(s: GameState, rules: Rules): Town {
  const sec = Math.floor(s.time), was = TOWNS.get(s);
  if (was && was.sec === sec && was.age === s.age && was.placed === s.placed) return was;
  const town: Town = { sec, placed: s.placed, age: s.age, research: new Map(), people: new Map(), facts: new Map(), missing: new Map() };
  const once = new Set<string>();
  for (const p of s.placed) {
    if (!p.grow || !p.built) continue;
    const f = factsOf(rules, p);
    if (f?.g.family !== "research") continue;
    for (const b of f.bonus) {
      if (once.has(`${b.kind} ${b.on}`)) continue;
      once.add(`${b.kind} ${b.on}`);
      town.research.set(b.on, (town.research.get(b.on) ?? 0) + b.n);
    }
  }
  const count = (id: number | null | undefined) => {
    const q = id == null ? undefined : quarterOfPlaced(s, placedOf(s, id));
    if (q) town.people.set(q.id, (town.people.get(q.id) ?? 0) + 1);
  };
  for (const z of s.citizens) count(z.home), count(z.job);
  TOWNS.set(s, town);
  return town;
}

function quarterFacts(town: Town, rules: Rules, q: Placed): Facts | null {
  let f = town.facts.get(q.id);
  if (f === undefined) town.facts.set(q.id, f = factsOf(rules, q));
  return f;
}

/**
 * Whether the bonuses of the blocks `kind` leave with a demolition that keeps only the units `rest` of `p`: a kind counts
 * once in its quarter, and once in the town for a centre of knowledge.
 */
export function bonusGone(s: GameState, rules: Rules, p: Placed, rest: readonly string[], kind: string): boolean {
  const holds = (f: Facts | null) => !!f?.bonus.some((b) => b.kind === kind);
  const after = factsOf(rules, { ...p, grow: { ...p.grow!, done: rest.map((k) => ({ kind: k, n: 1 })) } });
  if (holds(after)) return false;
  if (after?.g.family !== "research") return true;
  return !s.placed.some((q) => q.id !== p.id && q.built && factsOf(rules, q)?.g.family === "research" && holds(factsOf(rules, q)));
}

/**
 * Whether a new block of `kind` adds nothing on its bonuses, because they already count: the quarter of `p` holds them
 * (a kind counts once in its quarter), or, for a centre of knowledge, another one of the town does.
 */
export function bonusHeld(s: GameState, rules: Rules, p: Placed, kind: string): boolean {
  const holds = (f: Facts | null) => !!f?.bonus.some((b) => b.kind === kind);
  const now = factsOf(rules, p);
  if (holds(now)) return true;
  if (now?.g.family !== "research") return false;
  return s.placed.some((q) => q.id !== p.id && q.built && factsOf(rules, q)?.g.family === "research" && holds(factsOf(rules, q)));
}

/** The bonus of the centres of knowledge on `on`, in %. */
const townN = (s: GameState, rules: Rules, on: BonusOn) => comfortOf(s, rules) ? townOf(s, rules).research.get(on) ?? 0 : 0;

/** The blocks of the home quarter of `z` that give `on`, in %. */
function homeN(s: GameState, rules: Rules, z: Citizen, on: BonusOn): number {
  const q = quarterOfPlaced(s, placedOf(s, z.home)), f = q && quarterFacts(townOf(s, rules), rules, q);
  if (!f || f.g.family !== "home") return 0;
  let n = 0;
  for (const b of f.bonus) if (b.on === on) n += b.n;
  return n;
}

const branchOf = (f: Facts, p: Placed) => f.g.kinds.find((k) => k.id === p.part?.kind)?.branch;
const holds = (f: Facts, b: KindBonus, p: Placed) => {
  if (!b.for) return true;
  const own = branchOf(f, p);
  return !!own && (b.for.includes(own) || (b.for.includes("main") && own === f.main));
};

/** What the blocks of its quarter add on `on` to the part `p` (0.15: +15 %), capped. */
export function partBonus(s: GameState, rules: Rules, p: Placed, on: "speed" | "yield" | "carry" | "capacity"): number {
  // a storage that grows holds its goods itself: the bonus of capacity is for the quarter as well as for its parts
  const set = comfortOf(s, rules), q = set && (p.part || on === "capacity") ? quarterOfPlaced(s, p) : undefined, f = q && quarterFacts(townOf(s, rules), rules, q);
  if (!set || !f || f.g.family === "home" || f.g.family === "research") return 0;
  let n = 0;
  for (const b of f.bonus) if (b.on === on && holds(f, b, p)) n += b.n;
  return Math.min(n, LAND.has(f.g.family ?? "") ? set.caps.land : set.caps.bonus) / 100;
}

/** How much more a storage holds thanks to its quarter (1.2: a fifth more). For stacks and levels to read. */
export const capacityFactor = (s: GameState, rules: Rules, p: Placed): number => 1 + partBonus(s, rules, p, "capacity");

// ---------- the lacks ----------

/** One lack of a citizen: how much of it is missing (0 to 1, or ages of delay). */
export interface Lack {
  id: QuarterSettings["lacks"][number]["id"];
  much: number;
}

/** The share of decor and rest the quarter `q` lacks. */
function missing(set: QuarterSettings, town: Town, rules: Rules, q: Placed): { decor: number; rest: number } {
  let m = town.missing.get(q.id);
  if (m) return m;
  const f = quarterFacts(town, rules, q);
  const decor = f?.g.family ? Math.floor(f.useful / set.decorPer) : 0, seats = f?.g.family ? Math.floor((town.people.get(q.id) ?? 0) / set.restPer) : 0;
  town.missing.set(q.id, m = { decor: decor ? Math.max(0, 1 - f!.decor / decor) : 0, rest: seats ? Math.max(0, 1 - f!.seats / seats) : 0 });
  return m;
}

/** The share of decor and of rest the quarter `q` lacks (0 to 1): what a mayor looks at before he adds some. */
export function quarterLacks(s: GameState, rules: Rules, q: Placed): { decor: number; rest: number } {
  const set = comfortOf(s, rules);
  return set && q.grow ? missing(set, townOf(s, rules), rules, q) : { decor: 0, rest: 0 };
}

/** What `z` lacks, at home and at work. */
export function lacksOf(s: GameState, rules: Rules, z: Citizen): Lack[] {
  const set = comfortOf(s, rules);
  if (!set || z.robot) return [];
  const town = townOf(s, rules), out: Lack[] = [];
  const home = placedOf(s, z.home), job = z.job === null ? undefined : placedOf(s, z.job);
  const hq = quarterOfPlaced(s, home), wq = quarterOfPlaced(s, job);
  if (home && job) {
    const age = tradeAge(rules, job.build), homeAge = hq ? quarterFacts(town, rules, hq)?.age : buildOf(rules, home.build)?.age ?? 1;
    const late = age === null || homeAge === undefined ? 0 : Math.min(3, age - homeAge);
    if (late > 0) out.push({ id: "old_home", much: late });
  }
  if (hq) {
    const m = missing(set, town, rules, hq);
    if (m.decor) out.push({ id: "home_decor", much: m.decor });
    if (m.rest) out.push({ id: "home_rest", much: m.rest });
  }
  if (wq) {
    const m = missing(set, town, rules, wq);
    if (m.decor) out.push({ id: "work_decor", much: m.decor });
    if (m.rest) out.push({ id: "work_rest", much: m.rest });
  }
  return out;
}

/** The lacks of `z` added up, in %: work and walk taken off, food added, each capped. */
function penalty(set: QuarterSettings, lacks: Lack[]): { work: number; walk: number; food: number } {
  let work = 0, walk = 0, food = 0;
  for (const l of lacks) {
    const d = set.lacks.find((x) => x.id === l.id);
    if (d) work += d.work * l.much, walk += d.walk * l.much, food += d.food * l.much;
  }
  return { work: Math.max(work, -set.caps.lack), walk: Math.max(walk, -set.caps.lack), food: Math.min(food, set.caps.food) };
}

// ---------- what a person does ----------

function ofPerson(s: GameState, rules: Rules, z: Citizen, on: "work" | "walk"): number {
  const chosenShare = chosen(s, rules, on), set = comfortOf(s, rules);
  if (!set || z.robot) return 1 + chosenShare;
  const bonus = Math.min(townN(s, rules, on) + homeN(s, rules, z, on), set.caps.bonus);
  return Math.max(0.1, 1 + (bonus + penalty(set, lacksOf(s, rules, z))[on]) / 100) * (1 + chosenShare);
}

/** How fast `z` works, from where it lives and works (1: as usual). */
export const workFactor = (s: GameState, rules: Rules, z: Citizen): number => rules.settings.quarters ? ofPerson(s, rules, z, "work") : 1;

/** How fast `z` walks (1: as usual). */
export const walkFactor = (s: GameState, rules: Rules, z: Citizen): number => rules.settings.quarters ? ofPerson(s, rules, z, "walk") : 1;

const APPETITE = new WeakMap<GameState, { sec: number; n: number }>();

/** What the village eats at a meal, as a share of the usual: the food bonuses, the lacks and the choices. */
export function foodFactor(s: GameState, rules: Rules): number {
  if (!rules.settings.quarters) return 1;
  const sec = Math.floor(s.time), was = APPETITE.get(s);
  if (was?.sec === sec) return was.n;
  const set = comfortOf(s, rules);
  let sum = 0;
  if (set) {
    const town = townN(s, rules, "food");
    for (const z of s.citizens) {
      sum += penalty(set, lacksOf(s, rules, z)).food - Math.min(town + homeN(s, rules, z, "food"), set.caps.bonus);
    }
  }
  const n = (1 + (s.citizens.length ? sum / s.citizens.length : 0) / 100) * (1 + chosen(s, rules, "food"));
  APPETITE.set(s, { sec, n });
  return n;
}

// ---------- the pace of the buildings ----------

/** The vials of the last age (7): what its researches cost. */
const vials = (s: GameState, rules: Rules) => overUnlocks(s, rules, "vials7", () => new Set(rules.unlocks.filter((u) => (u.age ?? 1) >= 7).flatMap((u) => u.cost.map((c) => c.id))));

/**
 * How much faster the work at `p` goes: the blocks of its quarter, the centres of knowledge, the choices, and how its
 * people (`among`: where to look for them; `one`: the only one asked, whatever it is doing) live. 1 without the settings.
 */
export function paceFactor(s: GameState, rules: Rules, p: Placed, among: readonly Citizen[] = s.citizens, one?: Citizen): number {
  if (!rules.settings.quarters) return 1;
  const def = buildOf(rules, p.build);
  let sum = one ? workFactor(s, rules, one) : 0, n = one ? 1 : 0;
  if (!one) for (const z of among) if (z.job === p.id && z.phase === "work") sum += workFactor(s, rules, z), n++;
  // nobody there: only the player or the choice for all
  let f = (1 + partBonus(s, rules, p, "speed")) * (n ? sum / n : 1 + chosen(s, rules, "work"));
  const family = quarterOfPlaced(s, p) && buildOf(rules, quarterOfPlaced(s, p)!.build)?.grows?.family;
  const cap = rules.settings.quarters.caps.bonus, town = (on: BonusOn) => Math.min(townN(s, rules, on), cap) / 100;
  if (def?.extractor) f *= 1 + town("harvest");
  if (def?.extractor || LAND.has(family ?? "")) f *= 1 + chosen(s, rules, "land");
  if (def?.workshop) {
    f *= (1 + town("workshops")) * (1 + chosen(s, rules, "workshops"));
    if (def.workshop.out.some((o) => vials(s, rules).has(o.id))) f *= 1 + chosen(s, rules, "vials");
  }
  if (def?.school) f *= researchFactor(s, rules);
  return f;
}

/** How much faster lessons are learnt. */
export const researchFactor = (s: GameState, rules: Rules): number =>
  rules.settings.quarters ? (1 + Math.min(townN(s, rules, "research"), rules.settings.quarters.caps.bonus) / 100) * (1 + chosen(s, rules, "research")) : 1;

/**
 * The pieces more that `n` pieces taken or made at `p` give (the yield bonus): whole ones, the rest is kept on the
 * building (`Placed.bits`).
 */
export function yieldExtra(s: GameState, rules: Rules, p: Placed, n: number): number {
  const share = partBonus(s, rules, p, "yield");
  if (share <= 0) return 0;
  const all = (p.bits ?? 0) + n * share, whole = Math.floor(all + 1e-9);
  p.bits = Math.max(0, all - whole);
  return whole;
}

// ---------- what the windows say ----------

export interface Reason {
  reason: string;
  /** In %, as it counts: a gain above 0, a loss below (food: above 0, more is eaten). */
  n: number;
}

const ON_TEXT: Record<BonusOn, string> = { speed: "Vitesse", yield: "Production", carry: "Charge des porteurs", capacity: "Capacité", food: "Nourriture mangée", walk: "Marche", work: "Travail", research: "Recherche", harvest: "Récolte", workshops: "Ateliers" };
const LACK_TEXT: Record<Lack["id"], string> = { old_home: "Maison en retard sur le métier", home_decor: "Il manque du décor à la maison", work_decor: "Il manque du décor au travail", home_rest: "Il manque des places de repos à la maison", work_rest: "Il manque des places de repos au travail" };

/** Why the quarter or the part `id` goes faster or slower: its bonuses, then what its people lack (on the average). */
export function explain(s: GameState, rules: Rules, id: number): Reason[] {
  const set = comfortOf(s, rules), p = placedOf(s, id), q = quarterOfPlaced(s, p), f = q && factsOf(rules, q);
  if (!set || !p || !q || !f) return [];
  const out: Reason[] = [];
  const part = p.part ? p : undefined;
  for (const b of f.bonus) {
    if (part && !holds(f, b, part)) continue;
    const scope = b.for && !part ? ` (${b.for.map((x) => x === "main" ? "branche principale" : set.branches[f.g.family!]?.[x] ?? x).join(", ")})` : "";
    out.push({ reason: `${b.name} : ${ON_TEXT[b.on].toLowerCase()}${scope}`, n: b.on === "food" ? -b.n : b.n });
  }
  const mine = s.citizens.filter((z) => {
    const at = f.g.family === "home" && !part ? z.home : z.job;
    return at !== null && (part ? at === p.id : quarterOfPlaced(s, placedOf(s, at))?.id === q.id);
  });
  const sums = new Map<Lack["id"], number>();
  for (const z of mine) for (const l of lacksOf(s, rules, z)) sums.set(l.id, (sums.get(l.id) ?? 0) + l.much / mine.length);
  for (const [lack, much] of sums) {
    const d = set.lacks.find((x) => x.id === lack);
    if (!d) continue;
    for (const [n, what] of [[d.work, "travail"], [d.walk, "marche"], [d.food, "nourriture"]] as const) {
      const v = Math.round(n * much);
      if (v) out.push({ reason: `${LACK_TEXT[lack]} : ${what}`, n: v });
    }
  }
  return out;
}

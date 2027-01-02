/**
 * Which inhabitant lives in which piece of a home. The rules say it (`dweller`, `dwellerAge`: on a build for its own
 * beds, on a kind of growth for the beds of that piece); nothing here names a building.
 *
 *   beds of a home -> `bedGroups`: its own, then those of each kind of piece, with who lives there and of what age
 *   -> once a game second `settleBeds` gives each inhabitant a bed of their home and keeps it (`Citizen.lives`)
 *   -> everything else reads `lives`: counts, needs, ranks, `homeSpeed`.
 *
 * Closed beds (`conf.beds`): those of the oldest age are closed first, so the villagers before the townsmen.
 * An inhabitant works faster at a trade of the age of their home when their kind is content. Never slower, but with
 * `settings.ageWork`: the shares are then its own (`workGift`), given whether content or not, a far age costs, and no
 * bed forbids the job held. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { growsOf } from "../growing/lookup.ts";
import { buildOf } from "../rules/lookup.ts";
import { ageWorkOf, workGift } from "../rules/ageBands.ts";
import { placedOf } from "../kinds.ts";
import { ageAllows, placeAge } from "./ageJobs.ts";
import type { BuildDef, Citizen, Dweller, GameState, Lives, Placed, Rules } from "../types.ts";
import { bedsOf } from "../research/effects.ts";

/** Faster at a trade of the same age as the home, and of the age just before or after. */
export const HOME_SPEED = [0.15, 0.075];
const LEVEL: Record<Dweller, number> = { villager: 0, craftsman: 1, townsman: 2 };

export interface BedGroup {
  /** The kind of growth, "" for the beds of the building itself. */
  piece: string;
  name: string;
  kind: Dweller;
  age: number;
  /** Beds left open, and all of them. */
  beds: number;
  all: number;
}

const own = (def: BuildDef): Pick<BedGroup, "kind" | "age"> => ({ kind: def.dweller ?? "villager", age: def.dwellerAge ?? def.age ?? 1 });

/** Who lives in the beds of a build itself, or in a piece of this kind; null: it gives no bed. */
export function dwellerOf(def: BuildDef, piece = ""): Pick<BedGroup, "kind" | "age"> | null {
  if (!piece) return def.houses ? own(def) : null;
  const gives = def.grows?.kinds.find((k) => k.id === piece)?.gives;
  if (!gives?.beds) return null;
  const base = own(def);
  return { kind: gives.dweller ?? base.kind, age: gives.dwellerAge ?? base.age };
}

/** The beds of a home by piece, its own first; empty: nobody can live there. */
export function bedGroups(s: GameState, rules: Rules, p: Placed): BedGroup[] {
  const def = buildOf(rules, p.build), total = def?.houses ? bedsOf(s, rules, p, true) : 0;
  if (!def || !total) return [];
  const grown = new Map<string, number>(), g = growsOf(rules, p);
  for (const u of g ? p.grow?.done ?? [] : []) grown.set(u.kind, (grown.get(u.kind) ?? 0) + u.n);
  const out: BedGroup[] = [];
  let left = total;
  for (const k of g?.kinds ?? []) {
    const n = (grown.get(k.id) ?? 0) * (k.gives?.beds ?? 0);
    if (!n) continue;
    out.push({ piece: k.id, name: k.name, ...dwellerOf(def, k.id)!, beds: n, all: n });
    left -= n;
  }
  // the research, the level and the market add their beds to those of the building itself
  out.unshift({ piece: "", name: def.name, ...own(def), beds: left, all: left });
  let shut = total - bedsOf(s, rules, p);
  if (shut > 0) {
    for (const b of closing(out)) {
      const n = Math.min(b.beds, shut);
      b.beds -= n, shut -= n;
    }
  }
  return out;
}

/** The groups in the order their beds are closed: the oldest age first, in it the last pieces first. */
export const closing = (list: BedGroup[]): BedGroup[] => [...list].reverse().sort((a, b) => a.age - b.age || LEVEL[a.kind] - LEVEL[b.kind]);

/** The beds that change between two moments of a home, by kind of inhabitant (never 0). */
export function bedsByKind(list: BedGroup[], open = true): { kind: Dweller; n: number }[] {
  const n = { villager: 0, craftsman: 0, townsman: 0 };
  for (const b of list) n[b.kind] += open ? b.beds : b.all;
  return (Object.keys(n) as Dweller[]).filter((k) => n[k]).map((kind) => ({ kind, n: n[kind] }));
}

/** Where `z` lives, when it is still true. */
const livesNow = (z: Citizen): Lives | null => z.lives && z.lives.home === z.home ? z.lives : null;

/** May `z` sleep in a bed of an age `homeAge` and keep its job? */
export function bedAllows(s: GameState, rules: Rules, z: Citizen, homeAge: number): boolean {
  const p = z.job === null || !ageWorkOf(rules) ? undefined : placedOf(s, z.job);
  return !p || ageAllows(s, rules, homeAge, p);
}

/**
 * Gives each inhabitant a bed of their home. Who has one keeps it; a new one, or one whose piece is gone or closed,
 * takes the best free bed. Returns, by home, those who have none (they go out first, homes.ts); they keep their kind.
 */
export function settleBeds(s: GameState, rules: Rules): Map<number, Citizen[]> {
  const homes = new Map<number, Citizen[]>(), out = new Map<number, Citizen[]>();
  for (const z of s.citizens) if (!z.robot && z.homeless === undefined) homes.get(z.home)?.push(z) ?? homes.set(z.home, [z]);
  if (!homes.size) return out;
  for (const p of s.placed) {
    const people = homes.get(p.id);
    if (!people) continue;
    const groups = bedGroups(s, rules, p), free = new Map(groups.map((g) => [g.piece, g.beds])), rest: Citizen[] = [];
    const take = (z: Citizen, g: BedGroup) => {
      free.set(g.piece, free.get(g.piece)! - 1);
      const l = livesNow(z);
      if (l?.piece !== g.piece || l.kind !== g.kind || l.age !== g.age) z.lives = { home: p.id, piece: g.piece, kind: g.kind, age: g.age };
    };
    // when a piece has too many people, those with a work and the first ones that came stay
    for (const z of people.sort((a, b) => Number(a.job === null) - Number(b.job === null) || a.id - b.id)) {
      const l = livesNow(z), g = l && groups.find((q) => q.piece === l.piece);
      if (g && free.get(g.piece)! > 0) take(z, g);
      else rest.push(z);
    }
    const best = closing(groups).reverse();
    for (const z of rest) {
      // one that keeps its job first; with no such bed left in its home, it takes another and gives up the job
      const g = best.find((q) => free.get(q.piece)! > 0 && bedAllows(s, rules, z, q.age)) ?? best.find((q) => free.get(q.piece)! > 0);
      if (g) take(z, g);
      else out.get(p.id)?.push(z) ?? out.set(p.id, [z]);
    }
  }
  return out;
}

/** The ages of the homes of the rules, going up. */
const AGES = new WeakMap<Rules, number[]>();
function homeAges(rules: Rules): number[] {
  let ages = AGES.get(rules);
  if (!ages) {
    const all = rules.builds.flatMap((b) => b.houses ? [own(b).age, ...b.grows?.kinds.flatMap((k) => dwellerOf(b, k.id)?.age ?? []) ?? []] : []);
    AGES.set(rules, ages = [...new Set(all)].sort((a, b) => a - b));
  }
  return ages;
}

/** The ages of the trades a home of this age is made for: its own, and the next ones until a newer home exists. */
export function agesOf(rules: Rules, homeAge: number): [from: number, to: number] {
  const next = homeAges(rules).find((a) => a > homeAge);
  return [homeAge, next === undefined ? Infinity : next - 1];
}

/** How far a trade is from the home, in ages: 0 the same, 1 just before or after... */
export function ageGap(rules: Rules, homeAge: number, tradeAge: number): number {
  const [from, to] = agesOf(rules, homeAge);
  return tradeAge < from ? from - tradeAge : Math.max(0, tradeAge - to);
}

/** What the home of `z` gives at a trade of this age, once its kind is content (0.15: 15 % faster). */
export function homeGift(rules: Rules, z: Citizen, tradeAge: number | null): number {
  if (!z.lives || tradeAge === null) return 0;
  return ageWorkOf(rules) ? workGift(rules, z.lives.age, tradeAge) : HOME_SPEED[ageGap(rules, z.lives.age, tradeAge)] ?? 0;
}

/** The same as things stand: a gain counts only while the kind lacks nothing; with `ageWork`, gain and cost always. */
export function homeSpeed(s: GameState, rules: Rules, z: Citizen, tradeAge: number | null): number {
  const gift = homeGift(rules, z, tradeAge);
  return ageWorkOf(rules) || z.lives && s.city?.content?.includes(z.lives.kind) ? gift : 0;
}

/** The mean of `homeSpeed` of the people of `p`: for a work that counts no grade (a school). */
export function crewHome(s: GameState, rules: Rules, p: Placed): number {
  const age = placeAge(s, rules, p);
  let sum = 0, n = 0;
  for (const z of s.citizens) if (z.job === p.id) sum += homeSpeed(s, rules, z, age), n++;
  return 1 + (n ? sum / n : 0);
}

/** Homes rise: one inhabitant a second takes a free bed of a better kind (hut, then half-timbered house, then block). Nobody takes one that would suit their work less, or forbid it. */
export function rise(c: Ctx, smoky: (p: Placed) => boolean, reach: (z: Citizen, home: Placed) => boolean): void {
  const { s, rules } = c, used = new Map<string, number>();
  const movers: { z: Citizen; l: Lives; job?: number }[] = [], jobAge = new Map(s.placed.map((p) => [p.id, placeAge(s, rules, p) ?? undefined]));
  const set = ageWorkOf(rules);
  let low = Infinity;
  for (const z of s.citizens) {
    const l = livesNow(z);
    if (!l || z.homeless !== undefined) continue;
    used.set(`${l.home}:${l.piece}`, (used.get(`${l.home}:${l.piece}`) ?? 0) + 1);
    if (z.phase === "arriving" || LEVEL[l.kind] >= 2) continue;
    low = Math.min(low, LEVEL[l.kind]);
    movers.push({ z, l, ...(z.job === null ? {} : { job: jobAge.get(z.job) }) });
  }
  if (!movers.length) return;
  const free = s.placed.flatMap((p) => bedGroups(s, rules, p).filter((g) => LEVEL[g.kind] > low && g.beds > (used.get(`${p.id}:${g.piece}`) ?? 0)).map((g) => ({ p, g })))
    .sort((a, b) => LEVEL[b.g.kind] - LEVEL[a.g.kind]);
  for (const { p, g } of free) {
    const smoke = smoky(p);
    let best: Citizen | null = null, most = -Infinity;
    for (const { z, l, job } of movers) {
      // nobody comes from elsewhere to live in the smoke
      if (LEVEL[l.kind] >= LEVEL[g.kind] || (smoke && z.home !== p.id)) continue;
      const gain = job === undefined ? 0 : set ? workGift(rules, g.age, job) - workGift(rules, l.age, job) : ageGap(rules, l.age, job) - ageGap(rules, g.age, job);
      if (gain < 0 || gain <= most || !bedAllows(s, rules, z, g.age) || !reach(z, p)) continue;
      best = z, most = gain;
    }
    if (!best) continue;
    best.home = p.id;
    best.lives = { home: p.id, piece: g.piece, kind: g.kind, age: g.age };
    return;
  }
}

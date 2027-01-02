/**
 * What the inhabitants report to the mayor about work by age (documents/refonte-ages/metiers-par-age.md §6): the places
 * by the age of their trade, the beds and the people by the age of the home, and how many beds of each age the places
 * need. Meant for a game with `settings.ageWork`. Nothing here changes the game. Pure.
 */
import { isOff, wantedOf } from "../conf.ts";
import { mayWork } from "../rules/ageBands.ts";
import { buildOf } from "../rules/lookup.ts";
import type { GameState, Placed, Rules } from "../types.ts";
import { tradeOf } from "./ageJobs.ts";
import { bedGroups, homeGift, homeSpeed } from "./dwellers.ts";
import { jobPosts } from "./jobs.ts";

export interface TradeRow {
  age: number;
  research: boolean;
  wanted: number;
  held: number;
  empty: number;
  /** Of the empty ones, those no inhabitant at all may take, whatever he does now. */
  nobody: number;
}

export interface HomeRow {
  age: number;
  /** Open beds, and those nobody has. */
  beds: number;
  free: number;
  people: number;
  /** People without work. */
  idle: number;
  /** The mean share of speed the homes give those at work (0.05: 5 % faster), and how many gain and lose. */
  speed: number;
  gaining: number;
  losing: number;
}

export interface WorkReport {
  /** By the age of the trade, knowledge apart; youngest first. */
  trades: TradeRow[];
  /** By the age of the home; youngest first. */
  homes: HomeRow[];
  /** Places anyone may hold: carriers, trade. */
  carriers: { wanted: number; held: number };
}

export interface BedsNeeded {
  /** By the age of the home. */
  byAge: Record<number, number>;
  /** Places anyone may hold for which no bed is left: any age will do. */
  anyAge: number;
}

/** What the count of `bedsNeeded` may be given instead of the town as it stands. */
export interface Given {
  report?: WorkReport;
  /** Beds by age of home (closed and ordered ones too, say). */
  beds?: Map<number, number>;
  /** Places about to open. */
  more?: Pick<TradeRow, "age" | "research" | "wanted">[];
  /** False: the places anyone may hold are left out. */
  carriers?: boolean;
}

/** The places somebody is asked for, with those who hold them. */
function placesOf(s: GameState, rules: Rules): { p: Placed; wanted: number; held: number }[] {
  const crew = new Map<number, number>();
  for (const z of s.citizens) if (z.job !== null && !z.stuck) crew.set(z.job, (crew.get(z.job) ?? 0) + 1);
  return jobPosts(s, rules).flatMap((p) => {
    // a post with nothing left around it and nobody there asks for no one
    if (isOff(p) || p.empty && !crew.has(p.id)) return [];
    const wanted = wantedOf(buildOf(rules, p.build)!, p);
    return [{ p, wanted, held: Math.min(wanted, crew.get(p.id) ?? 0) }];
  });
}

export function workReport(s: GameState, rules: Rules): WorkReport {
  const trades = new Map<string, TradeRow>(), homes = new Map<number, HomeRow>(), carriers = { wanted: 0, held: 0 };
  const home = (age: number) => {
    let row = homes.get(age);
    if (!row) homes.set(age, row = { age, beds: 0, free: 0, people: 0, idle: 0, speed: 0, gaining: 0, losing: 0 });
    return row;
  };
  const people = s.citizens.filter((z) => !z.robot);
  for (const { p, wanted, held } of placesOf(s, rules)) {
    const { age, research } = tradeOf(s, rules, p);
    if (age === null) {
      carriers.wanted += wanted, carriers.held += held;
      continue;
    }
    const key = `${age} ${research}`;
    let row = trades.get(key);
    if (!row) trades.set(key, row = { age, research, wanted: 0, held: 0, empty: 0, nobody: 0 });
    row.wanted += wanted, row.held += held, row.empty += wanted - held;
    if (!people.some((z) => z.lives && mayWork(rules, z.lives.age, age, research))) row.nobody += wanted - held;
  }
  const lodged = new Map<string, number>();
  for (const z of people) if (z.homeless === undefined && z.lives?.home === z.home) lodged.set(`${z.home}:${z.lives.piece}`, (lodged.get(`${z.home}:${z.lives.piece}`) ?? 0) + 1);
  for (const p of s.placed) {
    if (!p.built) continue;
    for (const g of bedGroups(s, rules, p)) {
      const row = home(g.age);
      row.beds += g.beds, row.free += Math.max(0, g.beds - (lodged.get(`${p.id}:${g.piece}`) ?? 0));
    }
  }
  const placed = new Map(s.placed.map((p) => [p.id, p])), working = new Map<number, number>();
  for (const z of people) {
    if (!z.lives) continue;
    const row = home(z.lives.age), job = z.job === null ? undefined : placed.get(z.job);
    row.people++;
    if (z.job === null) row.idle++;
    if (!job) continue;
    const age = tradeOf(s, rules, job).age, now = homeSpeed(s, rules, z, age);
    // (a gain counts only for those who lack nothing; a cost always)
    working.set(row.age, (working.get(row.age) ?? 0) + 1);
    row.speed += now;
    if (now > 0) row.gaining++;
    else if (homeGift(rules, z, age) < 0) row.losing++;
  }
  for (const row of homes.values()) row.speed /= working.get(row.age) || 1;
  return {
    trades: [...trades.values()].sort((a, b) => a.age - b.age || Number(a.research) - Number(b.research)),
    homes: [...homes.values()].sort((a, b) => a.age - b.age),
    carriers,
  };
}

/**
 * How many people of each home age the wanted places need at best: knowledge takes its own age; elsewhere the homes
 * of the same age first, then those of another permitted age that stand, then new ones of the same age. The carriers
 * take the beds left, from anyone.
 */
export function bedsNeeded(s: GameState, rules: Rules, given: Given = {}): BedsNeeded {
  const report = given.report ?? workReport(s, rules), byAge: Record<number, number> = {};
  const left = new Map(given.beds ?? report.homes.map((h) => [h.age, h.beds]));
  const ages = [...left.keys()].sort((a, b) => a - b);
  const use = (age: number, n: number) => {
    if (n > 0) byAge[age] = (byAge[age] ?? 0) + n;
    return n;
  };
  const fromBeds = (age: number, want: number) => {
    const n = Math.min(want, left.get(age) ?? 0);
    left.set(age, (left.get(age) ?? 0) - n);
    return use(age, n);
  };
  // knowledge first: it has no choice
  const rows = [...report.trades, ...given.more ?? []].sort((a, b) => Number(b.research) - Number(a.research) || a.age - b.age);
  const todo = rows.map((t) => ({ t, n: t.wanted }));
  for (const x of todo) {
    x.n -= fromBeds(x.t.age, x.n);
    if (x.t.research) x.n -= use(x.t.age, x.n);
  }
  for (const x of todo) {
    // youngest home first: the older trades have fewer others to fill them
    for (const age of ages) if (x.n > 0 && mayWork(rules, age, x.t.age, x.t.research)) x.n -= fromBeds(age, x.n);
    use(x.t.age, x.n);
  }
  let anyAge = given.carriers === false ? 0 : report.carriers.wanted;
  for (const age of ages) anyAge -= fromBeds(age, anyAge);
  return { byAge, anyAge };
}

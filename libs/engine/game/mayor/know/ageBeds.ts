/**
 * Beds by the age of the home (`settings.ageWork`, documents/refonte-ages/metiers-par-age.md §6): those the places need,
 * the places about to open counted too, against those the town has and the people in them. Nothing here changes the game.
 */
import { placesOf } from "../../conf.ts";
import { growsOf, kindOf } from "../../growing/lookup.ts";
import { bedGroups, dwellerOf } from "../../people/dwellers.ts";
import { bedsNeeded, type Given, workReport, type WorkReport } from "../../people/workReport.ts";
import { familyOf } from "../../rules/family.ts";
import { bandOf, kindAge, mayWork, workAge } from "../../rules/ageBands.ts";
import { buildOf } from "../../rules/lookup.ts";
import type { GameState, Rules } from "../../types.ts";
import { AGE_BEDS, HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";

export interface AgeBeds {
  report: WorkReport;
  /** By age of home: beds the places need (carriers apart, they may be anyone), and the people there are. */
  need: Map<number, number>;
  people: Map<number, number>;
  /** Beds that lack, closed and ordered ones counted: to be built. */
  lack: Map<number, number>;
  /** People that lack: as many free beds of this age are to be open. */
  short: Map<number, number>;
  /** Ages with a place, here or about to open, that nobody who lives here may hold. */
  nobody: Set<number>;
}

type Place = NonNullable<Given["more"]>[number];

const add = (map: Map<number, number>, age: number, n: number) => map.set(age, (map.get(age) ?? 0) + n);

/** The ages for which the rules have a home. */
const homeAges = (rules: Rules): Set<number> =>
  new Set(rules.builds.flatMap((b) => [dwellerOf(b)?.age ?? [], b.grows?.kinds.flatMap((k) => dwellerOf(b, k.id)?.age ?? []) ?? []].flat()));

/** All the beds by age of home, closed ones, sites and orders counted. */
export function bedsByAge(s: GameState, rules: Rules): Map<number, number> {
  const out = new Map<number, number>();
  for (const p of s.placed) {
    const def = buildOf(rules, p.build)!;
    if (p.built) for (const g of bedGroups(s, rules, p)) add(out, g.age, g.all);
    else if (def.houses) add(out, dwellerOf(def)!.age, def.houses);
    for (const u of growsOf(rules, p) ? p.grow?.order?.units ?? [] : []) {
      const beds = kindOf(def.grows!, u.kind)?.gives?.beds;
      if (beds) add(out, dwellerOf(def, u.kind)!.age, u.n * beds);
    }
  }
  return out;
}

/** Places ordered or being built, and those of the knowledge of this age while there is none. */
function coming(s: GameState, rules: Rules, report: WorkReport): Place[] {
  const out: Place[] = [], research = (build: string) => {
    const def = buildOf(rules, build)!;
    return !!def.grows && familyOf(def, rules.builds) === "research";
  };
  for (const p of s.placed) {
    const def = buildOf(rules, p.build)!;
    const age = p.built || p.part ? null : workAge(s, rules, p);
    if (age !== null) out.push({ age, research: false, wanted: placesOf(def, p) });
    for (const u of growsOf(rules, p) ? p.grow?.order?.units ?? [] : []) {
      const kind = kindOf(def.grows!, u.kind), work = kind?.gives?.work && buildOf(rules, kind.gives.work.build);
      // (what is not a trade has no age of its own: anyone holds it)
      if (work && (work.workshop || work.school || ["post", "workshop", "school", "nursery"].includes(work.role ?? ""))) {
        out.push({ age: kindAge(rules, def, kind!), research: research(p.build), wanted: u.n * placesOf(work) });
      }
    }
  }
  const now = s.age, known = [...report.trades, ...out].some((t) => t.research && t.age === now);
  const studies = rules.builds.some((b) =>
    b.grows && (b.age ?? 1) <= now && bandOf(rules, b)[1] >= now && research(b.id) && b.grows.kinds.some((k) => k.gives?.work && kindAge(rules, b, k) === now)
  );
  if (!known && studies && now > 1) out.push({ age: now, research: true, wanted: AGE_BEDS.study });
  return out;
}

export function countAges(s: GameState, rules: Rules, unfed = false): AgeBeds {
  const report = workReport(s, rules), more = coming(s, rules, report), beds = bedsByAge(s, rules), homes = homeAges(rules);
  const need = new Map(Object.entries(bedsNeeded(s, rules, { report, more, beds, carriers: false }).byAge).map(([a, n]) => [Number(a), n]));
  const people = new Map(report.homes.map((h) => [h.age, h.people]));
  const held = (age: number, research: boolean) => [...people].some(([h, n]) => n > 0 && (research ? h === age : mayWork(rules, h, age, false)));
  const nobody = new Set([...report.trades, ...more].filter((t) => t.wanted > 0 && !held(t.age, t.research)).map((t) => t.age));
  const lack = new Map<number, number>(), short = new Map<number, number>();
  for (const [age, n] of need) {
    if (!homes.has(age)) continue;
    if (n > (beds.get(age) ?? 0)) lack.set(age, n - (beds.get(age) ?? 0));
    // no more mouths while the food would not last, but for a place nobody may hold
    if (n > (people.get(age) ?? 0) && (!unfed || nobody.has(age))) short.set(age, n - (people.get(age) ?? 0));
  }
  return { report, need, people, lack, short, nobody };
}

const counts = new WeakMap<Knowledge, AgeBeds & { at: number; state: GameState }>();

/** The same, kept a few game seconds. */
export function ageBeds(k: Knowledge): AgeBeds {
  const { s, rules } = k.p, kept = counts.get(k);
  if (kept && kept.state === s && s.time >= kept.at && s.time - kept.at < AGE_BEDS.kept) return kept;
  const out = { ...countAges(s, rules, k.daily.larder().share > HABITS.know.unfedMost), at: s.time, state: s };
  counts.set(k, out);
  return out;
}

/** The ages that lack beds: first those whose places nobody may hold, then the most lacked. */
export const lackedAges = ({ lack, nobody }: AgeBeds): number[] =>
  [...lack].sort(([a, n], [b, m]) => Number(nobody.has(b)) - Number(nobody.has(a)) || m - n || b - a).map(([age]) => age);

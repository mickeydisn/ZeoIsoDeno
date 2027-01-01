/**
 * What a whole city will need, from the rules alone: work blocks by age and the flows between them.
 * Imported by page.ts (no command of its own); no game is played.
 * Gives `need(rules)`: units (a block of a quarter, the age it is first wanted, what it makes and takes) and people by age.
 */
import { placesOf } from "../../../libs/engine/game/conf.ts";
import { loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import { idealOf, sources, wantsOfMonument, wantsOfStudy } from "../../../libs/engine/game/mayor/know/ideal.ts";
import { studyAge } from "../../../libs/engine/game/mayor/place/gates.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";

/** People of a town in the middle of each age, as the games of the mayor show it (rules/needs.ts). */
export const PEOPLE = [0, 25, 40, 80, 140, 210, 310, 400];

export interface Unit {
  /** The building the block gives. */
  def: string;
  name: string;
  /** The quarter that grows it (`grow_craft2`...), or "" when no quarter does. */
  sort: string;
  age: number;
  places: number;
  makes: string[];
  /** What it takes, in pieces a minute for this block. */
  takes: { item: string; w: number }[];
  /** For a block that digs or gathers: what it must stand on. */
  ground?: string;
}

export function need(rules: Rules): { units: Unit[]; missing: string[] } {
  loadHabits(rules);
  const def = new Map(rules.builds.map((b) => [b.id, b]));
  const host = (id: string) => rules.builds.filter((b) => b.grows?.kinds.some((k) => k.gives?.work?.build === id)).sort((a, b) => a.age - b.age)[0];
  const count = new Map<string, number>(), units: Unit[] = [], flow = new Map<string, number>(), missing = new Set<string>();
  for (let age = 1; age <= 7; age++) {
    const wants = [
      ...rules.unlocks.filter((u) => !u.auto && u.cost.length && studyAge(rules, u) === age).flatMap((u) => wantsOfStudy(rules, u.id)),
      ...rules.builds.filter((b) => b.ageUp === age + 1).flatMap((b) => wantsOfMonument(b)),
    ];
    const ideal = idealOf(wants, { people: PEOPLE[age], source: sources(rules, age) });
    const people = new Map<string, number>(), taken = new Map<string, number>(), first = new Map<string, string>();
    for (const s of ideal.shares.values()) {
      const d = s.source.def;
      if (!d) continue;
      const id = d.tableOf ?? d.id;
      people.set(id, (people.get(id) ?? 0) + s.people);
      first.set(id, s.item);
      for (const t of s.source.takes) taken.set(`${id}|${t.id}`, (taken.get(`${id}|${t.id}`) ?? 0) + s.perMin * t.n);
    }
    for (const [k, v] of taken) flow.set(k, Math.max(flow.get(k) ?? 0, v));
    for (const [id, n] of people) {
      const d = def.get(id)!, grow = host(id);
      if (!grow) {
        missing.add(d.name);
        continue;
      }
      const places = Math.max(1, placesOf(d)), wanted = Math.max(1, Math.ceil(n / places));
      for (let i = count.get(id) ?? 0; i < wanted; i++) {
        const makes = d.extractor ? [d.extractor.item].flat() : [...new Set([...d.workshop?.out.map((o) => o.id) ?? [], first.get(id)!])];
        const ground = d.extractor ? [d.extractor.item].flat()[0] : undefined;
        units.push({ def: id, name: d.name, sort: grow.id, age, places, makes, takes: [], ...(ground ? { ground } : {}) });
      }
      count.set(id, Math.max(count.get(id) ?? 0, wanted));
    }
  }
  for (const u of units) {
    u.takes = [...flow].filter(([k]) => k.startsWith(`${u.def}|`)).map(([k, v]) => ({ item: k.split("|")[1], w: v / count.get(u.def)! })).filter((t) => t.w > 0);
  }
  return { units, missing: [...missing] };
}

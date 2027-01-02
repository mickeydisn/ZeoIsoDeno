/**
 * Beds open age by age (`settings.ageWork`): free beds of the ages that lack people, then up to the people the city wants;
 * the others are closed. When the town is full and an age still lacks, one idle person whose age nobody needs leaves
 * room, one at a time. The only writer of the beds of homes, as `welcome` of upkeep.ts without the setting.
 */
import { bedGroups, closing } from "../../people/dwellers.ts";
import { mayWork } from "../../rules/ageBands.ts";
import { bedsOf } from "../../research/effects.ts";
import type { Citizen, Placed } from "../../types.ts";
import { ageBeds, type AgeBeds } from "../know/ageBeds.ts";
import { AGE_BEDS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";

interface Home {
  q: Placed;
  /** Its beds in the order they are open (dwellers.ts closes from the end): the age, and is somebody in it. */
  beds: { age: number; taken: boolean }[];
  /** The beds that stay open whatever is wanted, so that nobody changes bed. */
  open: number;
}

export function welcomeByAge(k: Knowledge): void {
  const { p } = k, note = k.daily.note, ages = ageBeds(k), homes: Home[] = [];
  for (const q of p.s.placed) {
    const all = bedsOf(p.s, p.rules, q, true), shut = note.shut[q.id];
    // (beds somebody else closed stay as they are)
    if (!all || !q.built || p.land.isOutpost(q) || (q.conf?.beds !== undefined && q.conf.beds !== shut)) continue;
    const living = p.s.citizens.filter((z) => z.home === q.id && z.homeless === undefined);
    const taken = new Map<string, number>();
    for (const z of living) if (z.lives?.home === q.id) taken.set(z.lives.piece, (taken.get(z.lives.piece) ?? 0) + 1);
    const beds: Home["beds"] = [];
    for (const g of closing(bedGroups(p.s, p.rules, q)).reverse()) {
      let there = taken.get(g.piece) ?? 0;
      for (let i = 0; i < g.all; i++) beds.push({ age: g.age, taken: there-- > 0 });
    }
    homes.push({ q, beds, open: Math.max(Math.min(all, living.length), beds.findLastIndex((b) => b.taken) + 1) });
  }
  const short = new Map(ages.short);
  let left = Math.max(0, k.demand.wanted() - k.people()), lacked = 0;
  const count = (age: number) => {
    left--;
    const n = short.get(age) ?? 0;
    if (n > 0) short.set(age, n - 1), lacked++;
  };
  for (const h of homes) for (const b of h.beds.slice(0, h.open)) if (!b.taken) count(b.age);
  for (const h of homes) {
    for (let i = h.open; i < h.beds.length; i++) {
      if ((short.get(h.beds[i].age) ?? 0) <= 0) continue;
      while (h.open <= i) count(h.beds[h.open++].age);
    }
  }
  for (const h of homes) while (left > 0 && h.open < h.beds.length) count(h.beds[h.open++].age);
  for (const { q, beds, open } of homes) {
    if (open >= beds.length) {
      if (note.shut[q.id] !== undefined && q.conf?.beds !== undefined) p.send({ type: "configure", id: q.id, set: { beds: null } });
      delete note.shut[q.id];
    } else if (q.conf?.beds !== open) {
      p.send({ type: "configure", id: q.id, set: { beds: open } });
      note.shut[q.id] = open;
    }
  }
  if (lacked && k.people() + lacked > k.demand.wanted()) makeRoom(k, ages, homes);
}

/** May an age nobody needs give up this person? Idle, and no empty place would take them. */
function useless(k: Knowledge, { report, need, people }: AgeBeds, z: Citizen): boolean {
  const age = z.lives?.age;
  if (z.robot || z.job !== null || z.homeless !== undefined || age === undefined) return false;
  if ((people.get(age) ?? 0) <= (need.get(age) ?? 0) || report.carriers.held < report.carriers.wanted) return false;
  return !report.trades.some((t) => t.empty > 0 && mayWork(k.p.rules, age, t.age, t.research));
}

/** One such person goes (to a free bed elsewhere when there is one), and the bed is closed behind. */
function makeRoom(k: Knowledge, ages: AgeBeds, homes: Home[]): void {
  const { p, memory } = k;
  // never under the people the posts are wanted for
  if (memory.rests("bed of another age", AGE_BEDS.between) || k.people() <= k.posts.people) return;
  for (const { q } of homes) {
    const open = bedGroups(p.s, p.rules, q).filter((g) => g.beds > 0);
    for (const z of p.s.citizens) {
      // (a home of one age only: what is closed behind is then of that age)
      if (z.home !== q.id || !useless(k, ages, z) || open.some((g) => g.age !== z.lives!.age)) continue;
      // (the game sends the last come without work of this kind)
      if (p.send({ type: "sendAway", id: q.id, kind: z.lives!.kind, n: 1 }).some((e) => e.type === "refused")) continue;
      const now = p.at(q.id)?.conf?.beds;
      if (now !== undefined) k.daily.note.shut[q.id] = now;
      memory.mark("bed of another age");
      return;
    }
  }
}

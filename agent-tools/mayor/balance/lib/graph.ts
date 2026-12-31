/**
 * The graph of a `Rules` object: the final uses of each age, and what they take down to the gathered goods, with where each
 * basic good goes. No file is read and no game played.
 * Imported by the sums of balance/ (times.ts, uses.ts, trades.ts, lib/...); prints nothing.
 */
import { idealOf, sources, wantsOfMonument, wantsOfQuest, wantsOfStudy } from "../../../../libs/engine/game/mayor/know/ideal.ts";
import { studyAge } from "../../../../libs/engine/game/mayor/place/gates.ts";
import { kindOf } from "../../../../libs/engine/game/growing/lookup.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";

export const AGES = [1, 2, 3, 4, 5, 6, 7];
export const SORTES = ["recherche", "quete", "monument", "quartier", "repas"] as const;
export type Sorte = typeof SORTES[number];
export interface But {
  id: string;
  sorte: Sorte;
  age: number;
  wants: Stack[];
}
/** Pieces built in each age: `quarter.kind` (a unit grown), `build` (a building placed), `build@level` (a level raised). */
export interface Pieces {
  pieces: Record<number, Record<string, number>>;
  /** Mean number of units of the same kind already in the quarter (for the kinds that grow dearer). */
  rang: Record<number, Record<string, number>>;
}

/** The price of one piece in these rules; undefined when they no longer have it. */
export function prix(rules: Rules, key: string, rang = 0): Stack[] | undefined {
  const [head, level] = key.split("@"), [build, kind] = head.split(".");
  const def = rules.builds.find((b) => b.id === build);
  if (!def) return undefined;
  if (level) return def.levels?.find((l) => l.level === Number(level))?.cost;
  if (!kind) return def.cost;
  const k = def.grows && kindOf(def.grows, kind);
  // (a monument is paid by its stages, counted apart)
  if (k?.role === "monument" && k.gives?.work && rules.builds.find((b) => b.id === k.gives!.work!.build)?.stages) return [];
  return k?.cost.map((c) => ({ id: c.id, n: c.n * (1 + (k.dearer ?? 0) * rang) }));
}

/** The pieces built in the games that these rules no longer price. */
export const sansPrix = (rules: Rules, villes: Pieces): string[] => [...new Set(AGES.flatMap((a) => Object.keys(villes.pieces[a] ?? {}).filter((k) => !prix(rules, k))))];

/** Researches, quests and monuments of each age; with `villes`, the buildings too. Quests that ask to build are left to the buildings. */
export function butsDe(rules: Rules, villes?: Pieces): But[] {
  const buts: But[] = rules.unlocks.filter((u) => !u.auto && u.cost.length).map((u) => ({ id: u.id, sorte: "recherche", age: studyAge(rules, u), wants: wantsOfStudy(rules, u.id) }));
  for (const b of rules.builds) if ((b.ageUp || b.stages) && !b.planet) buts.push({ id: b.id, sorte: "monument", age: b.ageUp ? b.ageUp - 1 : b.age, wants: wantsOfMonument(b) });
  // the quests follow the ages of the monuments they pass
  let age = 1;
  const next = new Map(rules.objectives.map((o) => [o.id, o])), led = new Set(rules.objectives.map((o) => o.next));
  for (let o = rules.objectives.find((x) => x.line === "minute" && !x.planet && !led.has(x.id)); o; o = next.get(o.next ?? "")) {
    const w = o.when as { type: string; n?: number; age?: number; build?: string };
    if (w.type === "age") age = Math.max(age, w.age ?? w.n ?? age);
    if (w.type === "built" || w.type === "grown") age = Math.max(age, rules.builds.find((b) => b.id === w.build)?.age ?? age);
    else if (w.type !== "unlocked") {
      const wants = wantsOfQuest(rules, o);
      if (wants.length) buts.push({ id: o.id, sorte: "quete", age, wants });
    }
  }
  for (const a of AGES) {
    for (const [key, n] of Object.entries(villes?.pieces[a] ?? {})) {
      const cost = prix(rules, key, villes!.rang[a]?.[key]);
      if (cost?.length) buts.push({ id: key, sorte: "quartier", age: a, wants: cost.map((c) => ({ id: c.id, n: c.n * n })) });
    }
  }
  return buts.filter((b) => AGES.includes(b.age));
}

type Parts = Record<string, Record<string, number>>;

/** What `wants` takes at this age. `parParent`: share of each good taken by each recipe (or `direct`); `parFinal`: share that ends in each asked good. */
export function deplier(rules: Rules, wants: Stack[], age: number) {
  const source = sources(rules, age);
  const { work, shares } = idealOf(wants, { people: 1, minutes: 1, source });
  const need = new Map([...shares].map(([id, x]) => [id, x.need]));
  /** Pieces made by a workshop or by hand: what fell beside another one is left out. */
  const done = new Map([...shares].map(([id, x]) => [id, x.source.minutes ? x.people / x.source.minutes : 0]));
  const uses = new Map<string, Map<string, number>>();
  const add = (item: string, by: string, n: number) => {
    const m = uses.get(item) ?? uses.set(item, new Map()).get(item)!;
    m.set(by, (m.get(by) ?? 0) + n);
  };
  for (const c of wants) add(c.id, "direct", c.n);
  for (const [id, n] of done) if (n > 1e-9) for (const c of shares.get(id)!.source.takes) add(c.id, id, c.n * n);
  let ends = new Map<string, Map<string, number>>();
  for (let round = 0; round < 24; round++) {
    const out = new Map<string, Map<string, number>>();
    for (const [item, m] of uses) {
      const to = new Map<string, number>(), all = [...m.values()].reduce((a, b) => a + b, 0);
      for (const [by, n] of m) {
        const from: [string, number][] = by === "direct" ? [[item, 1]] : [...ends.get(by) ?? [[by, 1]]];
        for (const [f, share] of from) to.set(f, (to.get(f) ?? 0) + share * n / all);
      }
      out.set(item, to);
    }
    ends = out;
  }
  const parParent: Parts = {}, parFinal: Parts = {};
  for (const [item, m] of uses) {
    const all = [...m.values()].reduce((a, b) => a + b, 0);
    parParent[item] = Object.fromEntries([...m].map(([by, n]) => [by, n / all]));
    parFinal[item] = Object.fromEntries(ends.get(item)!);
  }
  return { work, shares, need, done, parParent, parFinal };
}

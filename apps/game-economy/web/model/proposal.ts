/**
 * The reusable parts of the proposal: the consumption tables of the ages (food, household goods, upkeep, vials), the
 * pyramid of the people per age, the makers of an item, the tier assignment and the resource plan. Pure.
 * The simulation of the cities is in network.ts; the rules of the game are NOT changed here.
 */
import { ageOf } from "../../../../libs/engine/game/research.ts";
import { harvestRuleFor } from "../../../../libs/engine/game/rules.ts";
import type { BuildDef, Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { resourceRows, type ResourceRow } from "./resources.ts";
import { isCountedBuild } from "./village.ts";

/** The food of each tier (index = tier). */
export const FOOD_OF: Record<number, string> = { 1: "root", 2: "cooked_meat", 3: "bread", 4: "bread", 5: "cheese", 6: "canned_food", 7: "ration" };
/** The household good of each tier from 2. */
export const GOODS_OF: Record<number, string> = { 2: "lamp", 3: "pot", 4: "cloth", 5: "glass", 6: "bulb", 7: "battery" };
/** The upkeep piece of the workplaces of each age from 2. */
export const UPKEEP_OF: Record<number, string> = { 2: "thatch", 3: "plank", 4: "beam", 5: "steel", 6: "gear", 7: "wire" };
/** The vials of the school of each age (one of each colour). */
export const VIALS_OF: Record<number, string[]> = { 1: ["tablet"], 2: ["bark", "soot"], 3: ["scroll"], 4: ["book"], 5: ["chart", "blueprint"], 6: ["dispatch", "tape"], 7: ["chip"] };
/** Beds a home holds at its max, by age (index = age - 1). */
export const HOME_MAX = [4, 5, 6, 6, 8, 8, 8];

/** The people of each age, by tier (index = age - 1, then tier - 1): the pyramid of the current village. */
export const SPLIT: number[][] = [[7], [22, 11], [26, 11, 8], [38, 19, 4, 5], [45, 29, 8, 11, 10], [44, 46, 9, 13, 5, 16], [40, 45, 14, 13, 6, 13, 13]];

/** Share of each tier in the people of an age (sums to 1). */
export function tierShares(age: number): number[] {
  const row = SPLIT[Math.min(age, SPLIT.length) - 1] ?? [1];
  const sum = row.reduce((t, n) => t + n, 0) || 1;
  return row.map((n) => n / sum);
}

/** A way to make an item: a post, a workshop (its default craft-table part included) or a nursery (no person). */
export interface Maker {
  item: string;
  def: BuildDef;
  kind: "post" | "workshop" | "nursery";
  /** Pieces of the item a minute, one building at full speed. */
  rate: number;
  /** What it takes, pieces a minute per building at full speed. */
  ins: { id: string; perMin: number }[];
  /** A person works here (a post, a workshop). */
  job: boolean;
}

const outsOf = (b: BuildDef): Stack[] => {
  const o = b.workshop?.out;
  return Array.isArray(o) ? o : o ? [o as unknown as Stack] : [];
};

/** The makers of an item at this age, best rate first. Seeds: a cut tree leaves seeds once its research is bought. */
export function makersOf(rules: Rules, item: string, age: number, ticked = true): Maker[] {
  const out: Maker[] = [];
  const counted = (b: BuildDef) => b.age <= age && (ticked || isCountedBuild(rules, b));
  for (const b of rules.builds) {
    if (!counted(b)) continue;
    if (b.extractor?.item === item) out.push({ item, def: b, kind: "post", rate: b.extractor.perMin, ins: [], job: true });
    const w = b.workshop;
    if (w && w.seconds > 0) {
      const o = outsOf(b).find((x) => x.id === item);
      if (o) out.push({ item, def: b, kind: "workshop", rate: (o.n * 60) / w.seconds, ins: (w.in ?? []).map((s) => ({ id: s.id, perMin: (s.n * 60) / w.seconds })), job: true });
    }
    if (b.planter) {
      const rule = harvestRuleFor(rules, b.planter.sheet, b.planter.label);
      if (rule?.gives?.id === item) out.push({ item, def: b, kind: "nursery", rate: b.planter.perMin * rule.gives.n, ins: [{ id: b.planter.item, perMin: b.planter.perMin }], job: false });
    }
  }
  for (const h of rules.harvest) {
    if (!h.bonus || h.bonus.id !== item || !h.gives) continue;
    const research = rules.unlocks.find((u) => u.id === h.bonus!.needs);
    if (!research || ageOf(rules, research) > age) continue;
    const post = rules.builds.filter((b) => counted(b) && b.extractor?.item === h.gives!.id).sort((x, y) => y.extractor!.perMin - x.extractor!.perMin)[0];
    if (post) out.push({ item, def: post, kind: "post", rate: (post.extractor!.perMin * h.bonus.n) / h.gives.n, ins: [], job: true });
  }
  return out.sort((a, b) => b.rate - a.rate);
}

export interface Assignment {
  /** Jobs of each age (index = age) filled by a person of the same tier. */
  matched: number[];
  /** Jobs of each age filled by a person one tier off (the malus). */
  gap: number[];
  /** Jobs of each age with nobody. */
  unfilled: number[];
  /** People used of each tier (index = tier): matched + gap. */
  used: number[];
}

/** Persons of tier T go first to the jobs of age T, then to the jobs one tier off (up to maxGap), the most free tier first. */
export function assignWorkers(jobs: number[], beds: number[], maxGap: number): Assignment {
  const n = beds.length;
  const rem = [0, ...beds];
  const matched = Array(n + 1).fill(0), gap = Array(n + 1).fill(0), left = Array(n + 1).fill(0), usedGap = Array(n + 1).fill(0);
  for (let a = 1; a <= n; a++) {
    const m = Math.min(jobs[a] ?? 0, rem[a]);
    matched[a] = m;
    rem[a] -= m;
    left[a] = (jobs[a] ?? 0) - m;
  }
  for (let a = 1; a <= n; a++) {
    while (left[a] > 0) {
      let best = 0;
      for (let g = 1; g <= maxGap; g++) {
        for (const t of [a - g, a + g]) if (t >= 1 && t <= n && rem[t] > 0 && (!best || rem[t] > rem[best])) best = t;
      }
      if (!best) break;
      rem[best]--;
      usedGap[best]++;
      gap[a]++;
      left[a]--;
    }
  }
  const used = Array.from({ length: n + 1 }, (_, t) => (t === 0 ? 0 : matched[t] + usedGap[t]));
  return { matched, gap, unfilled: left, used };
}

/** One row of the resource rule: today's class, the proposed class and its continuous use (with the source of the use). */
export interface PlanRow {
  id: string;
  name: string;
  age: number;
  today: "Flux continu" | "Une fois" | "Aucun usage";
  proposed: "Flux continu" | "Une fois" | "Sans usage";
  use: string;
  /** "règle": in the proposal's rules; "à valider": a proposed use; "actuel": kept from today; "": none. */
  source: "règle" | "à valider" | "actuel" | "";
  flags: string[];
}

/** One use each, for items the rules of the proposal do not feed; to validate. */
export const ALT_USE: Record<string, string> = {
  preserves: "repas T5 (remplacement du fromage)",
  cutstone: "entretien A3",
  rail: "entretien A6 (gares)",
  sleeper: "entretien A6 (gares)",
  hinge: "entretien A2",
  crate: "entretien A5",
  pulley: "entretien A5",
  bucket: "bien du foyer T2",
  basket: "bien du foyer T2",
  torch: "bien du foyer T2 (pas de bien T1)",
  peg: "bien du foyer T2 (pas de bien T1)",
  dynamo: "entretien A7",
};

/** Items of the rules the proposal reads. Tools and the parts of the relics and the launch are used once. */
const ONCE_ONLY = (id: string, tool: boolean) => tool || /_(fixed|broken)$/.test(id) || ["hull", "engine", "rocket_fuel", "locomotive", "wagon"].includes(id);

/** Every item of the rules: its class today and the proposed one, with its use in the proposal. */
export function resourcePlan(rules: Rules, rows: ResourceRow[] = resourceRows(rules)): PlanRow[] {
  return rows.map((r) => {
    const cont = r.consumers.filter((c) => c.kind === "continuous");
    const once = r.consumers.filter((c) => c.kind === "once");
    const today: PlanRow["today"] = cont.length ? "Flux continu" : once.length ? "Une fois" : "Aucun usage";
    const uses: string[] = [];
    let source: PlanRow["source"] = "";
    for (const t of Object.keys(FOOD_OF).map(Number)) if (FOOD_OF[t] === r.id) uses.push(`repas T${t}`);
    for (const t of Object.keys(GOODS_OF).map(Number)) if (GOODS_OF[t] === r.id) uses.push(`bien du foyer T${t}`);
    for (const a of Object.keys(UPKEEP_OF).map(Number)) if (UPKEEP_OF[a] === r.id) uses.push(`entretien A${a}`);
    for (const a of Object.keys(VIALS_OF).map(Number)) if (VIALS_OF[a].includes(r.id)) uses.push(`école A${a}`);
    if (uses.length) source = "règle";
    if (!uses.length && ALT_USE[r.id]) {
      uses.push(ALT_USE[r.id]);
      source = "à valider";
    }
    if (!uses.length && cont.length) {
      uses.push(...cont.map((c) => c.label));
      source = "actuel";
    }
    const continuous = uses.length > 0;
    const onlyOnce = ONCE_ONLY(r.id, r.tool);
    const proposed: PlanRow["proposed"] = onlyOnce ? "Une fois" : continuous ? "Flux continu" : once.length ? "Une fois" : "Sans usage";
    if (onlyOnce && !uses.length && once.length) uses.push(...once.map((c) => c.label));
    if (!uses.length && proposed === "Une fois") uses.push("une fois (pas de rente)");
    return {
      id: r.id,
      name: r.name,
      age: r.firstAge,
      today,
      proposed,
      use: uses.join(", ") || "—",
      source: uses.length && proposed !== "Une fois" ? source : onlyOnce ? "" : source,
      flags: r.flags,
    };
  });
}

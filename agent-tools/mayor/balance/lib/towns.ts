/**
 * What the games of the reference round did, age by age: pieces built (cached in agent-tools/mayor/balance/donnees/villes.json), people, minutes, goods made.
 * The meals are added to the goals here.
 * Imported by the sums of balance/; prints nothing.
 */
import { mean, readState, townFolders } from "../../common.ts";
import { sources } from "../../../../libs/engine/game/mayor/know/ideal.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";
import { AGES, But, butsDe, Pieces } from "./graph.ts";
import { ICI, RACINE, TOURNEE } from "./rules.ts";

/** Ages the games went through; age 7 borrows from age 6. */
export const JOUES = 6;
export const DONNEES = `${ICI}donnees/`;
export const moyenne = mean;
export const terres = () => townFolders(TOURNEE);
// deno-lint-ignore no-explicit-any
export const lire = (file: string): any => JSON.parse(Deno.readTextFileSync(file));
/** The lines of a journal that must be whole (journals.ts `read` forgives a missing file or a cut line). */
// deno-lint-ignore no-explicit-any
export const lignes = <T = any>(file: string): T[] => Deno.readTextFileSync(file).trim().split("\n").map((l) => JSON.parse(l));
/** The habits of the mayor, without the chore of trade: the engine is dropping it (2026-12-31) and no sum here needs it. */
export function habitudes() {
  const r = JSON.parse(Deno.readTextFileSync(`${RACINE}iso-config/game-rules/mayor.json`));
  delete r.settings.mayor.playerChores.trade;
  return r;
}
export function ecrire(nom: string, data: unknown): void {
  Deno.mkdirSync(DONNEES, { recursive: true });
  Deno.writeTextFileSync(`${DONNEES}${nom}`, JSON.stringify(data));
}

export function villes(): Pieces {
  // (the cache counts for the round it was made from only)
  const round = TOURNEE.split("/").at(-2)!;
  try {
    const kept = JSON.parse(Deno.readTextFileSync(`${DONNEES}villes.json`));
    if (kept.round === round) return { pieces: kept.pieces, rang: kept.rang };
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  const sum: Record<number, Record<string, number>> = {}, ranks: Record<number, Record<string, number>> = {}, lands: Record<number, number> = {};
  for (const land of terres()) {
    let before = new Map<number, { done: Map<string, number>; level: number }>();
    for (let age = 1; age <= JOUES; age++) {
      const now: typeof before = new Map(), out = sum[age] ??= {}, rank = ranks[age] ??= {};
      const add = (key: string, n: number, r = 0) => {
        out[key] = (out[key] ?? 0) + n;
        rank[key] = (rank[key] ?? 0) + r;
      };
      let placed;
      try {
        placed = readState(`${TOURNEE}${land}/age${age + 1}.json`)!.placed;
      } catch (e) {
        if (!(e instanceof Deno.errors.NotFound)) throw e;
        break;
      }
      lands[age] = (lands[age] ?? 0) + 1;
      for (const p of placed) {
        if (p.part) continue;
        const done = new Map<string, number>(), old = before.get(p.id), level = p.level ?? 1;
        for (const u of p.grow?.done ?? []) done.set(u.kind, (done.get(u.kind) ?? 0) + u.n);
        now.set(p.id, { done, level });
        if (!old) add(p.build, 1);
        for (let l = (old?.level ?? 1) + 1; l <= level; l++) add(`${p.build}@${l}`, 1);
        for (const [kind, n] of done) {
          const had = old?.done.get(kind) ?? 0;
          if (n > had) add(`${p.build}.${kind}`, n - had, (n - had) * (had + n - 1) / 2);
        }
      }
      before = now;
    }
  }
  const data: Pieces = { pieces: {}, rang: {} };
  for (let age = 1; age <= JOUES; age++) {
    data.pieces[age] = Object.fromEntries(Object.entries(sum[age]).map(([k, n]) => [k, Math.round(100 * n / lands[age]) / 100]));
    data.rang[age] = Object.fromEntries(Object.entries(ranks[age]).filter(([, r]) => r > 0).map(([k, r]) => [k, Math.round(100 * r / sum[age][k]) / 100]));
  }
  data.pieces[7] = data.pieces[6], data.rang[7] = data.rang[6];
  ecrire("villes.json", { round, ...data });
  return data;
}

export interface Partie {
  terre: string;
  /** By age (1 to 6): real minutes, mean people, pieces made and used of each good, shares of the crew in %. */
  ages: Record<number, { minutes: number; gens: number; fait: Record<string, number>; pris: Record<string, number>; crew: Record<string, number> }>;
}

let lues: Partie[] | undefined;
export function parties(): Partie[] {
  return lues ??= terres().map((terre) => {
    const dir = `${TOURNEE}${terre}/`, steps = lignes(`${dir}etapes.jsonl`).filter((l) => l.sort === "age");
    const suivi = lignes(`${dir}suivi.jsonl`), end = suivi.at(-1), rows = end?.rows ?? [], samples = lignes(`${dir}matieres.jsonl`);
    /** Made or used up to minute `t`, between the two samples around it. */
    const at = (t: number, col: number): Record<string, number> => {
      const i = samples.findIndex((s) => s.t >= t), b = samples[i < 0 ? samples.length - 1 : i], a = samples[Math.max(0, (i < 0 ? samples.length : i) - 1)];
      const k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
      return Object.fromEntries(Object.keys(b.matieres).map((id) => [id, (a.matieres[id]?.[col] ?? 0) * (1 - k) + b.matieres[id][col] * k]));
    };
    // (a game stopped right at its last age did not write that step: its end is the step)
    const last = steps.at(-1);
    if (end?.fin === `stopped after age ${JOUES}` && last.age === JOUES) steps.push({ age: JOUES + 1, t: end.t, dure: end.t - last.t });
    const ages: Partie["ages"] = {};
    let start = 0;
    for (const s of steps) {
      const age = s.age - 1, minus = (col: number) => {
        const from = start ? at(start, col) : {};
        return Object.fromEntries(Object.entries(at(s.t, col)).map(([id, n]) => [id, Math.max(0, n - (from[id] ?? 0))]));
      };
      const crew = rows.find((r: { age: number }) => r.age === age)?.crew ?? "";
      ages[age] = {
        minutes: s.dure,
        gens: moyenne(suivi.filter((l) => l.age === age && typeof l.hab === "number").map((l) => l.hab)),
        fait: minus(0),
        pris: minus(1),
        crew: Object.fromEntries([...crew.matchAll(/(\w+) (\d+) %/g)].map((m) => [m[1], Number(m[2])])),
      };
      start = s.t;
    }
    return { terre, ages };
  });
}

/** Meals of the age, shared between the foods as the games ate them (what recipes took of a food is left out). */
export function repasDe(rules: Rules): But[] {
  const foods = rules.settings.foods ?? [], games = parties();
  return AGES.map((age) => {
    const a = Math.min(age, JOUES), list = games.map((g) => g.ages[a]).filter(Boolean), source = sources(rules, a), eaten = new Map<string, number>();
    for (const g of list) {
      for (const f of foods) {
        const cooked = Object.entries(g.fait).reduce((n, [id, made]) => n + made * (source(id).takes.find((c) => c.id === f)?.n ?? 0), 0);
        eaten.set(f, (eaten.get(f) ?? 0) + Math.max(0, (g.pris[f] ?? 0) - cooked));
      }
    }
    const all = [...eaten.values()].reduce((x, y) => x + y, 0), meals = moyenne(list.map((g) => g.gens * g.minutes)) / (rules.settings.mealSeconds / 60);
    return { id: `repas${age}`, sorte: "repas" as const, age, wants: [...eaten].filter(([, n]) => n > 0).map(([id, n]) => ({ id, n: meals * n / all })) };
  });
}

export const butsComplets = (rules: Rules): But[] => [...butsDe(rules, villes()), ...repasDe(rules)];

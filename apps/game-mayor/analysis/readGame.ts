/** A game read for the app: its numbers, what goes wrong now, and what its save keeps of its past. Pure. */
import { clockOf } from "../../../libs/engine/game/day/clock.ts";
import { inReserve } from "../../../libs/engine/game/towns/cityNeeds.ts";
import { say } from "../../../libs/engine/game/rules.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import type { GameView, JournalEntry, Problem, Severity } from "./types.ts";

/** Codes of a citizen's `why` that are not a fault. */
const CALM = new Set(["enough_stock", "nothing_to_carry", "plants_regrow"]);
const GRAVE = /hungry|no_food|no_home|plants_gone|no_place|no_tool|no_way|cut_off/;
const severityOf = (code: string): Severity => CALM.has(code) ? "info" : GRAVE.test(code) ? "erreur" : "alerte";
const ORDER: Record<Severity, number> = { erreur: 0, alerte: 1, info: 2 };

const DEEDS: Record<string, string> = { d: "a livré", p: "a ramassé", w: "a travaillé à", e: "a mangé", s: "a dormi à", b: "a porté au chantier", q: "a attendu à" };
/** The last actions of the people kept in the journal. */
const MOST_DEEDS = 150;

export function namesOf(rules: Rules): (id: string) => string {
  const names = new Map([
    ...rules.objectives.map((x): [string, string] => [x.id, `« ${x.text} »`]),
    ...[...rules.unlocks, ...rules.items, ...rules.builds].map((x): [string, string] => [x.id, x.name]),
  ]);
  return (id) => names.get(id) ?? names.get(id.split(".")[0]) ?? id;
}

export function readGame(s: GameState, rules: Rules, about: { file: string; name: string; land: string }, repairs: string[] = []): GameView {
  const name = namesOf(rules), day = (t: number) => clockOf(t, rules.settings, s.clockStart).day + 1, today = day(s.time);
  const byCode = new Map<string, Problem>();
  const add = (code: string, text: string, severity: Severity) => {
    const p = byCode.get(code);
    if (p) p.count++;
    else byCode.set(code, { code, text, severity, count: 1 });
  };
  for (const z of s.citizens) if (z.why) add(z.why.code, say(rules, z.why.code, z.why.vars), severityOf(z.why.code));
  for (const z of s.citizens) if (z.homeless !== undefined) add("homeless", "Habitants sans lit", "erreur");
  for (const q of s.placed) if (q.empty) add(`post_${q.empty}_${q.build}`, `Poste arrêté (${name(q.build)}) : ${q.empty === "plants_regrow" ? "les plantes repoussent" : "plus rien à prendre autour"}`, severityOf(q.empty));
  if (s.famine) add("famine", "La dernière cantine a pris une nourriture attendue ailleurs (famine)", "erreur");
  const problems = [...byCode.values()].sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || b.count - a.count);

  const journal: JournalEntry[] = problems.filter((p) => p.severity !== "info").map((p) => ({ kind: "probleme", severity: p.severity, t: s.time, day: today, text: `${p.text} (${p.count})` }));
  const note = (kind: JournalEntry["kind"], t: number, text: string) => journal.push({ kind, severity: "info", t, day: day(t), text });
  for (const [age, t] of Object.entries(s.ageAt ?? {})) note("age", t as number, `Début de l'âge ${age}`);
  // the film of the game keeps, from time to time, what stands: what is new in each picture was built in between
  const seen = new Set<string>();
  for (const frame of s.film ?? []) {
    const fresh = new Map<string, number>();
    for (const [build, x, y] of frame.builds) {
      const key = `${build}@${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      fresh.set(name(build), (fresh.get(name(build)) ?? 0) + 1);
    }
    if (fresh.size) note("construction", frame.t, `Nouveau : ${[...fresh].map(([b, n]) => n > 1 ? `${b} ×${n}` : b).join(", ")}`);
  }
  const building = new Map(s.placed.map((q) => [q.id, q.build]));
  s.citizens.flatMap((z) => (z.past?.a ?? []).map(([code, what, t]) => ({ z, code, what, t })))
    .sort((a, b) => b.t - a.t).slice(0, MOST_DEEDS)
    .forEach(({ z, code, what, t }) => {
      const of = typeof what === "string" ? what : building.get(what) ?? "";
      note("habitant", t, `${z.name} ${DEEDS[code] ?? code} ${of ? name(of) : ""}`.trim());
    });
  for (const e of s.stats.recent ?? []) note("production", e.t, `${e.kind === "in" ? "Produit" : "Consommé"} : ${name(e.item)} ×${e.n}`);
  journal.sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || b.t - a.t);

  const hungry = s.citizens.filter((z) => z.why?.code === "hungry").length;
  return {
    ...about,
    age: s.age,
    day: today,
    minutes: Math.round(s.time / 60),
    difficulty: s.difficulty ?? "normal",
    people: {
      total: s.citizens.length,
      working: s.citizens.filter((z) => z.job !== null).length,
      jobless: s.citizens.filter((z) => z.job === null).length,
      hungry,
      homeless: s.citizens.filter((z) => z.homeless !== undefined).length,
      waiting: s.families ?? 0,
    },
    needs: { food: s.needs?.food ?? 1, sleep: s.needs?.sleep ?? 1, warmth: s.needs?.warmth ?? 1 },
    buildings: s.placed.filter((q) => q.built).length,
    researches: s.unlocks.length,
    goalsDone: s.done.length,
    stocks: rules.items.map((i) => ({ item: i.id, name: i.name, n: Math.round(inReserve(s, rules, i.id)) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n),
    problems,
    journal,
    repairs,
  };
}

/**
 * The journal of a game played by the robot: each minute of game one line of suivi.jsonl says how the city goes, what
 * holds it back and where the real time went. suivi.md is made from these lines alone (`writeReport`), so a run that
 * is cut keeps both.
 */
import { said } from "../../../../libs/engine/game/mayor/know/aside.ts";
import { clockOf } from "../../../../libs/engine/game/day/clock.ts";
import { stateOf } from "../../../../libs/engine/game/people/crewShown.ts";
import type { Brain } from "../../../../libs/engine/game/mayor/brain.ts";
import type { Choice, Link, Outlook } from "../../../../libs/engine/game/mayor/know/outlook.ts";
import { currentObjective } from "../../../../libs/engine/game/goals/objectives.ts";
import { bedsOf } from "../../../../libs/engine/game/research/effects.ts";
import type { Citizen, GameState, Rules } from "../../../../libs/engine/game/types.ts";
import type { Player } from "../../../../libs/server/play/player.ts";

/** Seconds of game between two lines. */
const EVERY = 60;
/** A quest in hand for a day is stuck when one thing alone held it this share of that day; for two days, whatever the cause. */
const HELD = 0.5;

/** What the mayor says of what it foresees and decides; both may be missing. */
type Telling = Brain & { outlook?: Outlook | null; choices?: Choice[] };

type Doing = "work" | "walk" | "wait" | "rest" | "free";

interface Quest {
  id: string;
  text: string;
  /** Minutes it has been in hand. */
  minutes: number;
}

/** The choices of the same kind since the last line, and how many. */
type Said = Pick<Choice, "why" | "what" | "done" | "lack" | "over"> & { n: number };

export interface Line {
  minute: number;
  day: number;
  /** Minutes of game a day lasts. */
  dayMinutes: number;
  age: number;
  /** Minute each age began. */
  ageAt: Record<string, number>;
  people: number;
  beds: number;
  jobless: number;
  /** Percent of the citizens. */
  states: Record<Doing, number>;
  waits: Record<string, number>;
  food: number;
  hungry: number;
  quest: Quest | null;
  /** Quests that left the hand since the last line. */
  finished: Quest[];
  research: string | null;
  monument: { id: string; stage: number; stages: number; people: number } | null;
  buildings: number;
  quarters: number;
  outlook: { best: number; minutes: number; path: string[]; links: Link[]; top: Link | null; root: Link | null } | null;
  lack: string;
  choices: Said[];
  unsure: Record<string, string>;
  /** Real milliseconds since the last line: all, in the rules, in the watchers; the rest is the mayor and the robot. */
  ms: { all: number; engine: number; watch: number };
}

export class Journal {
  private next = 0;
  private wrote = -1;
  private quest: { id: string; text: string; since: number } | null = null;
  private finished: Quest[] = [];
  private seen = new WeakSet<Choice>();
  private said = new Map<string, Said>();
  /** What held the quest in hand, minute after minute, since it came or since its great work last went up. */
  private holds: { key: string; since: number; by: string[] } = { key: "", since: 0, by: [] };
  /** What has kept the game at the same point for more than a day, and why; null while it goes on. */
  stuck: string | null = null;
  private real = performance.now();
  private spent = { engine: 0, watch: 0 };
  private last?: [Player, Telling];

  constructor(private rules: Rules, private dir: string) {
    Deno.writeTextFileSync(`${dir}/suivi.jsonl`, "");
  }

  /** Before each decision of the robot. */
  look(p: Player, brain: Brain): void {
    const b = brain as Telling, s = p.s;
    this.last = [p, b];
    for (const c of b.choices ?? []) {
      if (this.seen.has(c)) continue;
      this.seen.add(c);
      const key = JSON.stringify([c.why, c.what, c.done, c.lack]), had = this.said.get(key);
      if (had) had.n++;
      else this.said.set(key, { why: c.why, what: c.what, done: c.done, lack: c.lack, over: c.over, n: 1 });
    }
    const quest = currentObjective(s, p.rules, "minute");
    if (quest?.id !== this.quest?.id) {
      if (this.quest) this.finished.push(this.inHand(s)!);
      this.quest = quest && { id: quest.id, text: quest.text, since: s.time };
    }
    if (s.time < this.next) return;
    this.next = (Math.floor(s.time / EVERY) + 1) * EVERY;
    this.write(p, b);
  }

  /** The last line, then the report. */
  close(s: GameState): void {
    if (this.last && s.time > this.wrote) this.write(...this.last);
    writeReport(this.dir);
  }

  private hold(l: Line, time: number): void {
    const key = `${l.quest?.id} ${l.monument?.id} ${l.monument?.stage}`, root = l.outlook?.root, day = l.dayMinutes * 60;
    if (key !== this.holds.key) this.holds = { key, since: time, by: [] };
    this.holds.by.push(root ? `${root.item} : ${cause(root)}` : l.lack || "aucune cause connue");
    this.stuck = null;
    if (!l.quest || time - this.holds.since <= day) return;
    const seen = new Map<string, number>(), last = this.holds.by.slice(-l.dayMinutes);
    for (const by of last) add(seen, by, 1);
    const [by, n] = top(seen, 1)[0];
    if (n >= HELD * last.length || time - this.holds.since > 2 * day) this.stuck = `${l.quest.text} (${Math.round((time - this.holds.since) / 60)} min) : ${by}${l.lack ? ` ; il manque ${l.lack}` : ""}`;
  }

  private inHand(s: GameState): Quest | null {
    const q = this.quest;
    return q && { id: q.id, text: q.text, minutes: round((s.time - q.since) / 60) };
  }

  private write(p: Player, b: Telling): void {
    const s = p.s, now = performance.now(), foods = p.rules.settings.foods ?? [];
    const line: Line = {
      minute: round(s.time / 60),
      day: clockOf(s.time, this.rules.settings, s.clockStart).day,
      dayMinutes: this.rules.settings.dayMinutes,
      age: s.age,
      ageAt: Object.fromEntries(Object.entries(s.ageAt ?? {}).map(([age, t]) => [age, round(t / 60)])),
      people: s.citizens.length,
      beds: s.placed.reduce((n, q) => n + bedsOf(s, p.rules, q), 0),
      jobless: s.citizens.filter((z) => z.job === null).length,
      ...crowd(s.citizens),
      food: Math.round(foods.reduce((n, id) => n + p.stored(id) + p.made(id).reduce((k, q) => k + (q.store.find((x) => x.id === id)?.n ?? 0), 0), 0)),
      hungry: s.citizens.filter((z) => z.day?.hungry).length,
      quest: this.inHand(s),
      finished: this.finished,
      research: s.research?.unlock ?? null,
      monument: monumentOf(s, p.rules),
      buildings: s.placed.filter((q) => q.built).length,
      quarters: s.placed.filter((q) => q.grow).length,
      outlook: told(b.outlook),
      lack: b.lack,
      choices: [...this.said.values()],
      unsure: Object.fromEntries(Object.values(b.daily?.note.unsure ?? {}).map((a) => [a.wish, said(a)])),
      ms: { all: Math.round(now - this.real), engine: Math.round(p.ms.engine - this.spent.engine), watch: Math.round(p.ms.watch - this.spent.watch) },
    };
    Deno.writeTextFileSync(`${this.dir}/suivi.jsonl`, JSON.stringify(line) + "\n", { append: true });
    [this.wrote, this.real, this.spent, this.finished] = [s.time, now, { ...p.ms }, []];
    this.said.clear();
    this.hold(line, s.time);
  }
}

const round = (n: number) => Math.round(n * 10) / 10;

/** What the people do (percent, counted as daily.ts does) and why those who wait do so. */
function crowd(all: readonly Citizen[]): { states: Record<Doing, number>; waits: Record<string, number> } {
  const states: Record<Doing, number> = { work: 0, walk: 0, wait: 0, rest: 0, free: 0 }, waits: Record<string, number> = {};
  for (const z of all) {
    const state = stateOf(z);
    const doing: Doing = state === "rest" ? "rest" : z.job === null && state !== "walk" && state !== "work" ? "free" : state === "stuck" ? "wait" : state;
    states[doing]++;
    if (z.why && (doing === "wait" || doing === "free")) waits[z.why.code] = (waits[z.why.code] ?? 0) + 1;
  }
  for (const k of Object.keys(states) as Doing[]) states[k] = round(100 * states[k] / Math.max(1, all.length));
  return { states, waits };
}

/** The great work under way: its stage and the people that stage asks for. */
function monumentOf(s: GameState, rules: Rules): Line["monument"] {
  for (const q of s.placed) {
    const stages = q.built ? undefined : rules.builds.find((d) => d.id === q.build)?.stages;
    if (stages) return { id: q.build, stage: q.stage ?? 0, stages: stages.length, people: stages[q.stage ?? 0]?.people ?? 0 };
  }
  return null;
}

/** The outlook in short: the five slowest links, the first one of the path and the one at its end. */
function told(o: Outlook | null | undefined): Line["outlook"] {
  if (!o) return null;
  const on = o.path.flatMap((item) => o.links.find((l) => l.item === item) ?? []);
  return { best: round(o.best), minutes: round(o.minutes), path: o.path, links: o.links.slice(0, 5), top: on[0] ?? o.links[0] ?? null, root: on.at(-1) ?? o.links[0] ?? null };
}

const CAUSES: Record<Link["cause"], string> = {
  nobody_makes: "personne n'en fait",
  research: "attend une recherche",
  site: "atelier en chantier",
  input: "atelier sans matière",
  power: "sans vapeur ni courant",
  carriers: "porteurs",
  spent: "plus rien à prendre autour",
  cut: "gisement que rien ne relie à la ville",
  hands: "places vides",
  seats: "places laissées vides par le maire",
  places: "trop peu d'ateliers",
  enough: "assez en réserve pour l'instant",
  room: "pas de place en réserve",
};

const cause = (l: Link) => CAUSES[l.cause] + (l.by ? ` (${l.by})` : "");

/** Adds `n` under `key`. */
const add = <K>(m: Map<K, number>, key: K, n: number) => m.set(key, (m.get(key) ?? 0) + n);

const top = <K>(m: Map<K, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);

const table = (head: string[], rows: (string | number)[][]) =>
  rows.length ? [head, head.map(() => "---"), ...rows].map((r) => `| ${r.map((c) => String(c).replaceAll("|", "/")).join(" | ")} |`).join("\n") : "Rien.";

/** The lines of a folder; the last one may be cut. */
function read(dir: string): Line[] {
  return Deno.readTextFileSync(`${dir}/suivi.jsonl`).split("\n").flatMap((text) => {
    try {
      return text ? [JSON.parse(text) as Line] : [];
    } catch {
      return [];
    }
  });
}

/** suivi.md from suivi.jsonl. Each line stands for the time since the one before. */
export function writeReport(dir: string): void {
  const lines = read(dir).map((l, i, all) => ({ ...l, dt: i ? l.minute - all[i - 1].minute : 0 }));
  const end = lines.at(-1);
  const ages = [...new Set(lines.map((l) => l.age))], of = (age: number) => lines.filter((l) => l.age === age);
  const sum = <T>(list: T[], value: (x: T) => number) => list.reduce((n, x) => n + value(x), 0);
  const out = ["# Suivi de la partie", end ? `${Math.round(end.minute)} min de jeu, jour ${end.day}, âge ${end.age}, ${end.people} habitants, ${end.buildings} bâtiments.` : "Aucune ligne."];
  const section = (title: string, head: string[], rows: (string | number)[][]) => out.push(`## ${title}`, table(head, rows));

  section("Durée des âges", ["Âge", "Minutes de jeu", "Fini"], ages.map((age) => {
    const from = end!.ageAt[age] ?? of(age)[0].minute, to = end!.ageAt[age + 1];
    return [age, Math.round((to ?? end!.minute) - from), to === undefined ? "non" : "oui"];
  }));

  // the quests that ended, and the one still in hand
  const quests = lines.flatMap((l) => l.finished.map((q) => ({ ...q, to: l.minute, done: "oui" })));
  if (end?.quest) quests.push({ ...end.quest, to: end.minute, done: "non" });
  const during = (q: (typeof quests)[number]) => {
    const seen = new Map<string, number>();
    for (const l of lines) if (l.minute > q.to - q.minutes && l.minute <= q.to && l.outlook?.root) add(seen, `${l.outlook.root.item} : ${cause(l.outlook.root)}`, l.dt);
    return top(seen, 1)[0]?.[0] ?? "-";
  };
  section("Les 15 quêtes les plus longues", ["Quête", "Minutes", "Finie", "Cause la plus vue"], [...quests].sort((a, b) => b.minutes - a.minutes).slice(0, 15).map((q) => [q.text, q.minutes, q.done, during(q)]));
  section("Toutes les quêtes, dans l'ordre", ["Quête", "Minutes"], quests.map((q) => [q.text, q.minutes]));

  const blocks = new Map<string, number>();
  for (const l of lines) if (l.outlook?.top) add(blocks, `${l.outlook.top.item}|${CAUSES[l.outlook.top.cause]}`, l.dt);
  section("Ce qui bloque (premier maillon)", ["Chose", "Cause", "Minutes"], top(blocks, 25).map(([k, n]) => [...k.split("|"), Math.round(n)]));

  section("Les habitants (% du temps)", ["Âge", "Travail", "Marche", "Attente", "Repos", "Sans métier"], ages.map((age) => {
    const list = of(age), time = sum(list, (l) => l.dt);
    return [age, ...(["work", "walk", "wait", "rest", "free"] as const).map((k) => Math.round(sum(list, (l) => l.states[k] * l.dt) / (time || 1)))];
  }));
  const waits = new Map<string, number>();
  for (const l of lines) for (const [code, n] of Object.entries(l.waits)) add(waits, code, n * l.dt);
  out.push("Raisons d'attente les plus vues :", table(["Raison", "Habitants-minutes"], top(waits, 10).map(([k, n]) => [k, Math.round(n)])));

  const whys = new Map<string, number>(), failed = new Map<string, number>(), done = new Map<string, number>();
  for (const c of lines.flatMap((l) => l.choices)) {
    add(whys, c.why, c.n);
    if (c.done) add(done, c.why, c.n);
    else add(failed, `${c.what}|${c.lack ?? "-"}`, c.n);
  }
  section("Décisions", ["Pourquoi", "Fois", "Faites"], top(whys, 25).map(([k, n]) => [k, n, done.get(k) ?? 0]));
  out.push("Celles qui ont le plus échoué :", table(["Quoi", "Manque", "Fois"], top(failed, 15).map(([k, n]) => [...k.split("|"), n])));

  // the same text with other numbers is the same trouble
  const unsure = new Map<string, { text: string; minutes: number }>();
  for (const l of lines) {
    for (const [key, text] of Object.entries(l.unsure)) {
      const k = `${key} ${text.replace(/\d+/g, "N")}`, had = unsure.get(k) ?? { text: "", minutes: 0 };
      unsure.set(k, { text: `${key} : ${text}`, minutes: had.minutes + l.dt });
    }
  }
  section("Souhaits écartés", ["Texte (dernière forme)", "Minutes"], [...unsure.values()].sort((a, b) => b.minutes - a.minutes).map((u) => [u.text, Math.round(u.minutes)]));

  const seconds = (ms: number) => round(ms / 1000);
  section("Calcul (secondes réelles)", ["Âge", "Total", "Moteur", "Maire et robot", "Observation", "Jours de jeu", "s par jour", "moteur par jour", "maire par jour"], ages.map((age) => {
    const list = of(age), all = sum(list, (l) => l.ms.all), engine = sum(list, (l) => l.ms.engine), watch = sum(list, (l) => l.ms.watch), mayor = all - engine - watch;
    const days = sum(list, (l) => l.dt / l.dayMinutes);
    return [age, seconds(all), seconds(engine), seconds(mayor), seconds(watch), round(days), ...[all, engine, mayor].map((ms) => days ? seconds(ms / days) : "-")];
  }));

  Deno.writeTextFileSync(`${dir}/suivi.md`, out.join("\n\n") + "\n");
}

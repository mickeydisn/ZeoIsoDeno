/** What the mayor says of his work, in words. Pure. */
import { currentObjective } from "../goals/objectives.ts";
import { placeOf as spotPlace } from "../goals/parts.ts";
import { growsOf } from "../growing/lookup.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import type { GameState, Placed, Point, Rules } from "../types.ts";
import { handsOf } from "./hands.ts";
import { hallOf, quarterBuilds, quartersOf, unitsIn } from "./hall.ts";
import { type TaskWords, taskWords } from "./advice.ts";
import { sameTask, SMALL, type Task } from "./task.ts";
import type { MayorMode, MayorOrder, MayorState, Phase, Section } from "./types.ts";

const WORKS = { place: "la place du totem", widen: "un chemin à élargir", spur: "l'accès d'un bâtiment", street: "une nouvelle rue" };
const DOES: Partial<Record<Phase, string>> = { go: "Il part travailler", stake: "Il plante les piquets", road: "Il pose le chemin", build: "Il monte le chantier", start: "Les premières maisons arrivent" };

/** The sorts of quarters, told by the id of their build. */
export type QuarterFamily = "home" | "craft" | "harvest" | "store" | "research";

export interface MayorQuarter {
  build: string;
  name: string;
  family: QuarterFamily;
  age: number;
  /** How many of this sort stand, or go up. */
  n: number;
  /** A new one may be asked. */
  create: boolean;
  /** The smallest of this sort that can grow. */
  more?: number;
}

/** What he says now: cheap, asked at each look. */
/** A task in the journal, with its place when it has one. */
export type LogEntry = TaskWords & { at?: Point };

export interface MayorSays {
  mode: MayorMode;
  /** Who speaks, what he advises or does, and why. Alone, he tells his goal, which lasts, and under it what he is at (`goal`). */
  goal: boolean;
  /** For the card at the foot (ui/hud/watch.ts): the goal, kept whatever he is at (none: ""), and what he is at, in few words. */
  aim: string;
  action: string;
  /** What he is at, or advises, is a delivery ("Apporter …"): his journal does not list it. */
  brings?: true;
  /** Why he is at it (none: he is at nothing). */
  why?: string;
  over: string;
  line: string;
  next: string;
  /** What he advises or is at, whether the player asked him to do it, and the last ones done, the newest first. */
  task?: TaskWords & { at?: Point };
  doing: boolean;
  told: string[];
  /** His log, the gestures by hand left out: what he has in hand, what comes, what is done and what he gave up, the newest first. */
  log: { now?: LogEntry; next: LogEntry[]; done: LogEntry[]; dropped: LogEntry[] };
  orders: { order: MayorOrder; text: string }[];
}

/** For his tab. */
export interface MayorView extends MayorSays {
  /** Quarters that stand. */
  city: number;
  /** The sorts of quarters: those the player has opened, and those that stand and may grow. */
  quarters: MayorQuarter[];
  /** The last places left aside, and why. */
  refused: string[];
  pull?: Point;
}

const nameBuild = (rules: Rules, id: string): string => buildOf(rules, id)?.name ?? nameOf(rules, id);
const what = (rules: Rules, s: Pick<Section, "what" | "quarter"> | { what: Section["what"]; build?: string }): string =>
  s.what === "quarter" ? nameBuild(rules, "quarter" in s && s.quarter ? s.quarter.build : ("build" in s && s.build) || "") : WORKS[s.what];

function textOf(s: GameState, rules: Rules, o: MayorOrder): string {
  switch (o.do) {
    case "extend":
      return `Étendre la ville${o.left ? ` (encore ${o.left} rue${o.left > 1 ? "s" : ""})` : ""}`;
    case "mend":
      return "Arranger les vieux chemins";
    case "quarter":
      return `Créer : ${nameBuild(rules, o.build)}`;
    case "enlarge":
      return `Agrandir : ${nameBuild(rules, s.placed.find((p) => p.id === o.id)?.build ?? "")}`;
  }
}

/** The tasks told alike one after another, once with their number. */
const grouped = (list: LogEntry[]): LogEntry[] => counted(list.map((t) => t.text)).map((text) => ({ ...list.find((t) => t.text === text.replace(/ ×\d+$/, ""))!, text }));

/** The same line several times running, once with its number. */
const counted = (lines: string[]): string[] =>
  lines.filter((l, i) => l !== lines[i - 1]).map((l) => {
    const i = lines.indexOf(l), n = lines.slice(i).findIndex((x) => x !== l);
    return n === 1 || lines.length - i === 1 ? l : `${l} ×${n < 0 ? lines.length - i : n}`;
  });

/** Game seconds a task done is still told as what he is at: the next one comes a moment later. */
const HOLD = 6;

/** The quest he works for, without its explanations; null: none is left. */
function goalOf(s: GameState, rules: Rules): { id: string; text: string } | null {
  const o = currentObjective(s, rules, "minute") ?? currentObjective(s, rules, "phase");
  return o && { id: o.id, text: o.text.split(/ ?: |\. /)[0].replace(/\.$/, "") };
}

const asAction = (line: string): string => upper(line.replace(/^Il /, "").split(/, |\. /)[0].replace(/\.$/, ""));

/** With no task in hand: what he makes by hand, else what he makes ready for. */
function between(s: GameState, rules: Rules, m: MayorState | undefined): string {
  const made = m?.self?.queue[0], next = m?.next?.[0];
  if (made) return taskWords(s, rules, { do: "craft", what: made.recipe, n: 1, was: 0 }, true).text;
  return next ? `Se prépare : ${taskWords(s, rules, { ...next, was: 0 }, true).text}` : "Regarde ce qu'il faut faire";
}

/** What he is at while he works alone, in few words, and why: said every time, his gestures by hand too. */
function atWork(s: GameState, rules: Rules): { action: string; why: string; brings?: true } {
  const m = s.mayor, last = m?.told?.at(-1), held = !m?.task && last?.ended !== undefined && s.time - last.ended < HOLD;
  const t: Task | undefined = m?.task ?? (held ? last : undefined);
  if (!t) return { action: s.atlas ? between(s, rules, m) : "Découvre la carte", why: "" };
  const { text, why } = taskWords(s, rules, t, held);
  return { action: text, why, ...(t.do === "supply" ? { brings: true as const } : {}) };
}

/** Where a task is done: its own place, else the village it is for. */
const whereOf = (s: GameState, rules: Rules, t: Omit<Task, "was">): Point | undefined => {
  const v = t.do === "village" || t.do === "leave" ? rules.neighbours?.find((n) => n.id === t.what) : undefined;
  return t.at ?? (v && spotPlace(s, rules, v));
};

/** Tasks of `list` in words, without the gestures by hand, told with their whole count. */
const large = (s: GameState, rules: Rules, list: readonly Omit<Task, "was">[]): LogEntry[] =>
  list.filter((t) => !SMALL.has(t.do)).map((t) => {
    const at = whereOf(s, rules, t);
    return { ...taskWords(s, rules, { ...t, was: 0 }, true), ...(at ? { at } : {}) };
  });

function logOf(s: GameState, rules: Rules, m: MayorState | undefined): MayorSays["log"] {
  const on = m && m.mode !== "off" ? m : undefined, task = on?.task;
  // what he has in hand is told apart from what he sees after it
  const now = task && large(s, rules, [task])[0], next = (on?.next ?? []).filter((t) => !task || !sameTask(t, task));
  // deliveries ("Apporter …") are in none of these lists
  const listed = (list: readonly Omit<Task, "was">[]) => grouped(large(s, rules, list.filter((t) => t.do !== "supply")));
  return { ...(now ? { now } : {}), next: listed(next).slice(0, 4), done: listed([...m?.told ?? []].reverse()).slice(0, 5), dropped: listed([...m?.dropped ?? []].reverse()).slice(0, 3) };
}

export function mayorSays(s: GameState, rules: Rules): MayorSays {
  const m = s.mayor, mode = m?.mode ?? "off", orders = (m?.orders ?? []).map((order) => ({ order, text: textOf(s, rules, order) }));
  const task = mode !== "off" && m?.task ? { ...taskWords(s, rules, m.task), ...(m.task.at ? { at: m.task.at } : {}) } : undefined, doing = !!m?.doing;
  const advises = mode === "advice" && task && !doing && !orders.length;
  const told = counted(large(s, rules, [...m?.told ?? []].reverse()).map((t) => t.text)), log = logOf(s, rules, m);
  const goal = mode !== "off" && handsOf(m, rules) === "player" ? goalOf(s, rules) : null, aim = goal?.text ?? "";
  // alone, with no order: his goal is the line, what he is at goes under it
  if (goal && mode === "auto" && !orders.length) {
    const { action, why, brings } = atWork(s, rules);
    return { mode, orders, doing, told, log, goal: true, aim, action, why, ...(brings ? { brings } : {}), ...(task ? { task } : {}), over: "Objectif du maire", line: aim, next: `En ce moment : ${action}${why ? `. ${why}` : ""}` };
  }
  const line = handsOf(m, rules) === "own" ? aideLine(m, rules) : mode !== "off" && !s.atlas && !task ? "Il découvre la carte, une seule fois par partie." : lineOf(mode, orders[0]?.text, task);
  return {
    mode, orders, doing, told, log, goal: false, aim, action: task?.text ?? asAction(line), why: task?.why ?? "", ...(task ? { task } : {}), ...(task && m?.task?.do === "supply" ? { brings: true as const } : {}),
    over: advises ? "Le maire te conseille" : task || orders.length ? "Le maire s'en occupe" : "Le maire",
    line, next: nextOf(mode, orders.length > 0, task),
  };
}

export function mayorView(s: GameState, rules: Rules): MayorView | null {
  // without a totem only the mayor of a player's game has something to do
  if (!hallOf(s, rules) && !Object.values(rules.settings.mayors ?? {}).some((d) => d.hands === "player")) return null;
  loadHabits(rules);
  const m = s.mayor, stand = quartersOf(s, rules);
  return {
    ...mayorSays(s, rules), city: stand.length, quarters: sortsOf(s, rules, stand),
    refused: (m?.skipped ?? []).slice(-3).map((k) => `${upper(what(rules, k))} : ${k.why}`),
    ...(m?.pull ? { pull: m.pull } : {}),
  };
}

function lineOf(mode: MayorMode, order: string | undefined, task: TaskWords | undefined): string {
  if (mode === "off") return "Pas de maire : c'est toi qui décides.";
  return order ?? task?.text ?? (mode === "auto" ? "Il regarde ce qu'il faut faire." : "Il cherche un conseil à te donner.");
}
function nextOf(mode: MayorMode, order: boolean, task: TaskWords | undefined): string {
  if (mode === "off") return "Choisis Conseil ou Automatique pour l'appeler.";
  return order ? "" : task?.why ?? (mode === "auto" ? "Il a son propre sac et ses propres mains." : "Tu joues, il te dit quoi faire ensuite.");
}

/** The aide of the simulations and of the games of before. */
function aideLine(m: MayorState | undefined, rules: Rules): string {
  if (!m || m.mode === "off") return lineOf("off", undefined, undefined);
  if (m.job && DOES[m.phase]) return `${DOES[m.phase]} : ${what(rules, m.job)}.`;
  if (m.phase === "think") return "Il regarde où passer.";
  if (m.rest) return m.rest === "size" ? "La ville a atteint sa taille." : "Il ne trouve plus de place pour agrandir la ville.";
  if (m.lost) return m.why ? `Ton dernier ordre ne se fait pas : ${m.why.replace(/\.$/, "")}.` : "Il n'a pas trouvé de place pour ton dernier ordre.";
  return m.phase === "home" ? "Il revient au totem." : m.mode === "orders" ? "Il attend tes ordres." : "Il se met au travail.";
}

const familyOf = (build: string): QuarterFamily =>
  /harvest|farm/.test(build) ? "harvest" : /home/.test(build) ? "home" : /craft/.test(build) ? "craft" : /research/.test(build) ? "research" : "store";

function sortsOf(s: GameState, rules: Rules, stand: Placed[]): MayorQuarter[] {
  const open = quarterBuilds(s, rules).map((b) => b.id);
  const small = smallest(stand.filter((p) => p.grow?.grown.length && growsOf(rules, p)));
  return [...new Set([...open, ...small.map((p) => p.build)])].map((build) => {
    const more = small.find((p) => p.build === build)?.id;
    return { build, name: nameBuild(rules, build), family: familyOf(build), age: buildOf(rules, build)?.age ?? 1, n: stand.filter((p) => p.build === build).length, create: open.includes(build), ...(more === undefined ? {} : { more }) };
  });
}

/** Of each sort of quarter, the one with the fewest units. */
function smallest(stand: Placed[]): Placed[] {
  const by = new Map<string, Placed>();
  for (const p of stand) if (!by.has(p.build) || unitsIn(p) < unitsIn(by.get(p.build)!)) by.set(p.build, p);
  return [...by.values()];
}
const upper = (t: string) => t[0].toUpperCase() + t.slice(1);

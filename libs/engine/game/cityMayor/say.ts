/** What the mayor says of his work, in words. Pure. */
import { growsOf } from "../growing/lookup.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import type { GameState, Placed, Point, Rules } from "../types.ts";
import { handsOf } from "./hands.ts";
import { hallOf, quarterBuilds, quartersOf, unitsIn } from "./hall.ts";
import { type TaskWords, taskWords } from "./advice.ts";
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
export interface MayorSays {
  mode: MayorMode;
  /** Who speaks, what he advises or does, and why. */
  over: string;
  line: string;
  next: string;
  /** What he advises or is at, whether the player asked him to do it, and the last ones done, the newest first. */
  task?: TaskWords & { at?: Point };
  doing: boolean;
  told: string[];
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

/** The same line several times running, once with its number. */
const counted = (lines: string[]): string[] =>
  lines.filter((l, i) => l !== lines[i - 1]).map((l) => {
    const i = lines.indexOf(l), n = lines.slice(i).findIndex((x) => x !== l);
    return n === 1 || lines.length - i === 1 ? l : `${l} ×${n < 0 ? lines.length - i : n}`;
  });

export function mayorSays(s: GameState, rules: Rules): MayorSays {
  const m = s.mayor, mode = m?.mode ?? "off", orders = (m?.orders ?? []).map((order) => ({ order, text: textOf(s, rules, order) }));
  const task = mode !== "off" && m?.task ? { ...taskWords(s, rules, m.task), ...(m.task.at ? { at: m.task.at } : {}) } : undefined, doing = !!m?.doing;
  const advises = mode === "advice" && task && !doing && !orders.length;
  return {
    mode, orders, doing, ...(task ? { task } : {}),
    over: advises ? "Le maire te conseille" : task || orders.length ? "Le maire s'en occupe" : "Le maire",
    line: handsOf(m, rules) === "own" ? aideLine(m, rules) : mode !== "off" && !s.atlas && !task ? "Il découvre la carte, une seule fois par partie." : lineOf(mode, orders[0]?.text, task), next: nextOf(mode, orders.length > 0, task),
    told: counted((m?.told ?? []).map((t) => taskWords(s, rules, t, true).text).reverse()),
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

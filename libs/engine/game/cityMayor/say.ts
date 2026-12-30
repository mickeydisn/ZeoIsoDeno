/** What the mayor says of his work, in words, and the marks of it on the map. Pure. */
import { growsOf } from "../growing/lookup.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { roadWorkOf } from "../roads/works.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import type { GameState, Placed, Point, Rules } from "../types.ts";
import { handsOf } from "./orders.ts";
import { hallOf, quarterBuilds, quartersOf, unitsIn } from "./hall.ts";
import { TUNE } from "./tune.ts";
import { AIDE, type Job, type MayorMode, type MayorOrder, type Phase, type Section } from "./types.ts";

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

export interface MayorView {
  mode: MayorMode;
  /** The mayor chosen, "" with none; those one may choose. */
  config: string;
  configs: { id: string; name: string; about: string }[];
  /** `own`: its own character and free works; `player`: the player's. */
  hands: "own" | "player";
  /** What he does now, and under it: for which order, where he stops, or what to choose. */
  line: string;
  next: string;
  /** Quarters that stand, and the size he stops at. */
  city: { n: number; max: number };
  orders: { order: MayorOrder; text: string }[];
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

export function mayorView(s: GameState, rules: Rules): MayorView | null {
  const hands = handsOf(s.mayor, rules), configs = Object.entries(rules.settings.mayors ?? {}).map(([id, d]) => ({ id, name: d.name, about: d.about }));
  // without a totem only a mayor with the player's character has something to do
  if (!hallOf(s, rules) && !Object.values(rules.settings.mayors ?? {}).some((d) => d.hands === "player")) return null;
  loadHabits(rules);
  const m = s.mayor, mode = m?.mode ?? "off", stand = quartersOf(s, rules), job = m?.job;
  const line = mode === "off" ? m?.taken ? "Tu as repris la main : le maire s'est arrêté." : "Pas de maire : c'est toi qui traces et qui places."
    : hands === "player" ? mode === "orders" && !m!.orders.length ? "Il attend tes ordres." : "Il joue avec ton personnage. Bouge et il s'arrête."
    : job && DOES[m!.phase] ? `${DOES[m!.phase]} : ${what(rules, job)}.`
    : m!.phase === "think" ? "Il regarde où passer."
    : m!.rest === "size" ? "La ville a atteint sa taille."
    : m!.rest === "room" ? "Il ne trouve plus de place pour agrandir la ville."
    : m!.lost ? m!.why ? `Ton dernier ordre ne se fait pas : ${m!.why.replace(/\.$/, "")}.` : "Il n'a pas trouvé de place pour ton dernier ordre."
    : m!.phase === "home" ? "Il revient au totem."
    : mode === "orders" ? "Il attend tes ordres." : "Il se met au travail.";
  const orders = (m?.orders ?? []).map((order) => ({ order, text: textOf(s, rules, order) }));
  return {
    mode, hands, configs, config: mode === "off" ? "" : m!.config ?? AIDE, line, next: hands === "player" && mode === "auto" ? "Il bâtit, ravitaille et cherche tout seul." : nextOf(mode, m?.rest, orders[0]?.text), city: { n: stand.length, max: TUNE.playerOrders.city },
    orders,
    quarters: sortsOf(s, rules, stand),
    refused: (m?.skipped ?? []).slice(-3).map((k) => `${upper(what(rules, k))} : ${k.why}`),
    ...(m?.pull ? { pull: m.pull } : {}),
  };
}
function nextOf(mode: MayorMode, rest: string | undefined, order: string | undefined): string {
  if (mode === "off") return "Choisis un mode pour le mettre au travail.";
  if (mode === "auto") return rest ? "" : `Il s'arrêtera à ${TUNE.playerOrders.city} quartiers.`;
  return order ? `Pour : ${order}` : "Choisis un quartier ou une rue.";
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

/** The stakes that stand: planted, and not yet reached by the road, nor taken by the quarter. */
export function stakesOf(s: GameState, job: Job | undefined): Point[] {
  if (!job) return [];
  const w = job.road === undefined ? undefined : roadWorkOf(s, job.road), road = job.quarter?.corners.length ?? 0;
  const share = w ? w.at * 2 / w.tiles.length : job.ordered ? 1 : 0, n = job.stakes.length - road, many = job.roads.length || 1, gone = (Math.max(0, job.ordered - 1) + share) / many;
  return job.stakes.filter((_, i) => i < job.planted && (i >= n ? job.id === undefined : (i + 0.5) / n > gone));
}

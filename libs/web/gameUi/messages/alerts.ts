/** The alerts of the moment, one for each cause (the gravest first), with their level. troubles.ts shows them. */
import { inQuarter, quarterSays } from "@iso-engine/game/quarters/open.ts";
import { isFire } from "@iso-engine/game/people/arrivals.ts";
import { difficultyOf } from "@iso-engine/game/day/difficulty.ts";
import { beltFeeds } from "@iso-engine/game/machines/belts.ts";
import { flowsNow } from "./flowsNow.ts";
import { cutPosts } from "./cutPosts.ts";
import { growthOf } from "@iso-engine/game/people/arrivals.ts";
import { homesNow } from "@iso-engine/game/people/homes.ts";
import { blockText, homelessLine } from "./growthText.ts";
import type { GameState, Rules, Why } from "@iso-engine/game/types.ts";
import { lookOf } from "./status.ts";

/** Red: the village loses something. Orange: stopped, the player can act. Grey: it waits, nothing to do. */
export type Level = "red" | "orange" | "grey";

export interface Alert {
  /** Le code de la cause (une alerte par code). */
  code: string;
  level: Level;
  /** Les bâtiments touchés. */
  ids: number[];
  /** The buildings that stand still, when `ids` shows others (the posts to join). */
  posts?: number[];
  /** How many of them, and what is counted. */
  count: number;
  unit: "bâtiment" | "poste" | "habitant";
  /** Le texte de la cause, tel que les règles le disent. */
  text: string;
  item: string | null;
  /** Nobody at work there: the posts are said together, with a button to send people. */
  nobody?: boolean;
  /** The cause in few words, when all of them are asked: only what the buildings share. */
  short?: string;
}

export const MAX_ALERTS = 3;
/** Free beds and no fire for this long (seconds): it is said. */
const NO_FIRE = 60;

/** How to repair, by cause: said after the cause, in the same line. */
const REPAIR: Record<string, string> = {
  input_empty: "relie-le à une réserve",
  depot_full: "bâtis une réserve",
  no_citizen: "ajoute une hutte",
  crew_short: "ajoute une hutte",
  no_power: "relie un générateur",
  power_low: "ajoute un générateur",
  jam: "trace un 2e chemin",
};

/** Causes that pass by themselves, or that nothing here can change. */
const GREY = new Set(["seam_low", "seam_slow", "vein_empty", "enough_stock", "plants_regrow", "post_taken", "research_wait", "under_construction", "nothing_to_carry", "table_busy", "grove_full", "plot_full"]);
export const levelOf = (code: string): Level => GREY.has(code) ? "grey" : "orange";
const RANK: Record<Level, number> = { red: 0, orange: 1, grey: 2 };

type Say = (code: string, vars?: Record<string, string | number>) => string;

/** The words of a cause, where the rules speak like an engine. */
export function sayWhy(say: Say, why: Why): string {
  if (why.code === "output_full" || why.code === "byproduct_full") return "Plus de place pour ranger.";
  if (why.code === "input_empty" && why.vars?.item !== undefined) return `Il manque : ${why.vars.item}.`;
  return say(why.code, why.vars);
}

/** The end of the line. A workshop a strap or an arm feeds wants them looked at, not a path to a reserve. */
function repair(s: GameState, rules: Rules, id: number, code: string): string {
  const p = code === "input_empty" ? s.placed.find((q) => q.id === id) : undefined;
  const solo = code === "depot_full" ? "woodpile" : code === "no_citizen" || code === "crew_short" ? rules.builds.find((b) => b.houses && !isFire(b) && !b.grows)?.id : undefined;
  const q = solo ? inQuarter(s, rules, solo) : null;
  const how = p && beltFeeds(s, rules, p) ? "attends, ou vérifie le tapis" : q ? quarterSays(q) : REPAIR[code];
  return how ? ` → ${how}` : "";
}

/** The causes that all mean "nobody works here": one line for all of them. */
const NOBODY = new Set(["no_citizen", "crew_short", "switched_off"]);

/** True when every reserve is full: one full pile among others is no problem. */
export function depotsFull(s: GameState, rules: Rules): boolean {
  const depots = flowsNow(s, rules).buildings.filter((f) => f.status !== "building" && rules.builds.some((d) => d.id === f.build && d.role === "depot" && !d.archive));
  return depots.length > 0 && depots.every((f) => f.why?.code === "depot_full");
}

/** The people without a home, hungry or cold, and a village with free beds where nobody comes. */
function peopleAlerts(s: GameState, rules: Rules): Alert[] {
  const out: Alert[] = [], homeless = homelessLine(s);
  const homesOf = (list: GameState["citizens"]) => s.placed.filter((p) => list.some((z) => z.home === p.id)).map((p) => p.id);
  const said = (code: string, level: Level, ids: number[], text: string, count = ids.length, unit: Alert["unit"] = "bâtiment") => out.push({ code, level, ids, text, item: null, count, unit });
  const without = s.citizens.filter((z) => z.homeless !== undefined);
  if (homeless) said("homeless", "red", homesOf(without), homeless, without.length, "habitant");
  const hungry = s.citizens.filter((z) => z.day?.hungry);
  if (hungry.length) said("hungry", "red", homesOf(hungry), "Le village a faim : cueille ou cuisine, et range-le dans une réserve reliée.", hungry.length, "habitant");
  const cold = (s.needs?.warmth ?? 1) < 1 && s.age >= (rules.settings.needsFrom ?? Infinity) && difficultyOf(s, rules).leave;
  if (cold) said("cold", "red", [], "Des maisons sont froides : mets un feu près des huttes. Des habitants peuvent partir.", s.citizens.length, "habitant");
  if (s.noFire !== undefined && s.time - s.noFire >= NO_FIRE) {
    const homes = homesNow(s, rules), [first] = growthOf(s, rules, homes).blocks;
    if (first) said(first.code, "orange", "id" in first ? [first.id] : [...homes.free.keys()], `Personne ne vient. ${blockText(s, rules, first)}`);
  }
  // no free bed: said here, the same in every panel (never a post: `posts` stays empty)
  const full = homeless || out.some((a) => a.code === "beds_full") ? undefined : growthOf(s, rules).blocks.find((b) => b.code === "beds_full");
  if (full) {
    said("beds_full", "orange", homesOf(s.citizens), blockText(s, rules, full), s.citizens.length, "habitant");
    out.at(-1)!.posts = [];
  }
  return out;
}

/** The cause without how to repair it. */
const causeOf = (text: string) => text.split(" → ")[0].replace(/\.$/, "");

/** The goods most missing, two at most: "Il manque : charbon, planche…". */
function missingCause(goods: ReadonlyMap<string, number>): string {
  const most = [...goods].sort((a, b) => b[1] - a[1]).map(([name]) => name.toLowerCase());
  return `Il manque : ${most.slice(0, 2).join(", ")}${most.length > 2 ? "…" : ""}`;
}

/** In few words: the whole cause when every building says the same, else what comes before the thing each one names. */
function shortCause(a: Alert, texts: ReadonlySet<string> | undefined): string {
  if (a.nobody) return "Personne au travail";
  const cause = causeOf(a.text);
  return (texts?.size ?? 0) > 1 || !a.ids.length || ONCE.has(a.code) ? cause.split(" : ")[0].split(". ")[0] : cause;
}

/** What each building of an alert says, the same ones counted together. Asked only for a line the player opened. */
export function alertDetail(s: GameState, rules: Rules, say: Say, a: Alert): { name: string; why: string; n: number }[] {
  const by = new Map<string, { name: string; why: string; n: number }>(), flows = flowsNow(s, rules).buildings, short = `${a.short?.split(" : ")[0]} : `;
  for (const id of a.ids) {
    const p = s.placed.find((q) => q.id === id);
    if (!p) continue;
    const host = p.part && s.placed.find((q) => q.id === p.part!.of);
    const kind = host ? rules.builds.find((d) => d.id === host.build)?.grows?.kinds.find((k) => k.id === p.part!.kind) : undefined;
    const name = kind?.name ?? rules.builds.find((d) => d.id === p.build)?.name ?? p.build;
    // a home or a switched off post says it by its name alone
    const w = a.nobody ? undefined : flows.find((f) => f.id === id)?.why;
    let why = w && !ONCE.has(a.code) ? causeOf(sayWhy(say, w)) : "";
    if (why.startsWith(short)) why = why.slice(short.length);
    else if (why === a.short) why = "";
    const key = `${name}|${why}`, line = by.get(key);
    if (line) line.n++;
    else by.set(key, { name, why, n: 1 });
  }
  return [...by.values()];
}

/** Les alertes du moment : les plus graves d'abord, puis par nombre de bâtiments. `all`: every one of them, with its short cause. */
export function alertsOf(s: GameState, rules: Rules, say: Say, { all = false } = {}): Alert[] {
  const texts = new Map<string, Set<string>>(), goods = new Map<string, number>();
  const by = new Map<string, Alert>();
  const full = depotsFull(s, rules);
  for (const f of flowsNow(s, rules).buildings) {
    if (f.why?.code === "depot_full" && !full) continue;
    const look = lookOf(f, rules.builds.find((d) => d.id === f.build), rules);
    if (!look || (look.mood !== "stuck" && look.mood !== "wait") || !f.why) continue;
    const nobody = NOBODY.has(f.why.code), cause = nobody ? "nobody" : f.why.code, a = by.get(cause);
    if (all) texts.set(cause, (texts.get(cause) ?? new Set()).add(causeOf(sayWhy(say, f.why))));
    const item = f.why.code === "input_empty" ? f.why.vars?.item : undefined;
    if (item !== undefined) goods.set(String(item), (goods.get(String(item)) ?? 0) + 1);
    if (a) {
      a.ids.push(f.id);
      a.count++;
    } else by.set(cause, { ...(nobody ? { nobody } : {}), code: f.why.code, level: nobody ? "orange" : levelOf(f.why.code), ids: [f.id], count: 1, unit: nobody ? "poste" : "bâtiment", text: sayWhy(say, f.why) + repair(s, rules, f.id, f.why.code), item: look.item });
  }
  // "Voir" shows the posts to join, those that wear the sign on the map
  const path = by.get("no_path_home"), cut = path ? cutPosts(s, rules) : [];
  if (path && cut.length) path.posts = path.ids, path.ids = cut;
  const posts = by.get("nobody");
  if (posts && posts.ids.length > 1) posts.text = `Personne au travail : ${posts.ids.length} postes`;
  for (const a of peopleAlerts(s, rules)) by.set(a.code, a);
  if (all) for (const [cause, a] of by) a.short = cause === "input_empty" && goods.size ? missingCause(goods) : shortCause(a, texts.get(cause));
  const sorted = [...by.values()].sort((a, b) => RANK[a.level] - RANK[b.level] || b.count - a.count);
  return all ? sorted : sorted.slice(0, MAX_ALERTS);
}

/** The causes whose line already counts. */
const ONCE = new Set(["homeless", "hungry", "cold", "no_fire", "fire_building", "beds_full"]);

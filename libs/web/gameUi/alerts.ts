/// <reference lib="dom" />
/**
 * Les alertes : trois lignes au plus, en haut à droite, une par cause (rouges d'abord).
 * Un clic sur une ligne amène la caméra sur le bâtiment concerné (le clic suivant : le suivant).
 * `alertsOf` ne dépend pas de la page : il est testé seul.
 */
import { h } from "../dom.ts";
import { beltFeeds } from "@iso-engine/game/belts.ts";
import { flowsNow } from "./flowsNow.ts";
import { cutHomes } from "./cutHomes.ts";
import { growthOf } from "@iso-engine/game/arrivals.ts";
import { homesNow } from "@iso-engine/game/homes.ts";
import { blockText, homelessLine } from "./growthText.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "./icons.ts";
import { lookOf, MOOD_COLOR, type Mood } from "./status.ts";

export interface Alert {
  /** Le code de la cause (une alerte par code). */
  code: string;
  level: "stuck" | "wait";
  /** Les bâtiments touchés. */
  ids: number[];
  /** Le texte de la cause, tel que les règles le disent. */
  text: string;
  item: string | null;
  /** Nobody at work there: the posts are said together, with a button to send people. */
  nobody?: boolean;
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

/** The end of the line. A workshop a strap or an arm feeds wants them looked at, not a path to a reserve. */
function repair(s: GameState, rules: Rules, id: number, code: string): string {
  const p = code === "input_empty" ? s.placed.find((q) => q.id === id) : undefined;
  const how = p && beltFeeds(s, rules, p) ? "attends, ou vérifie le tapis" : REPAIR[code];
  return how ? ` → ${how}` : "";
}

/** The causes that all mean "nobody works here": one line for all of them. */
const NOBODY = new Set(["no_citizen", "crew_short", "switched_off"]);

/** True when every reserve is full: one full pile among others is no problem. */
export function depotsFull(s: GameState, rules: Rules): boolean {
  const depots = flowsNow(s, rules).buildings.filter((f) => f.status !== "building" && rules.builds.some((d) => d.id === f.build && d.role === "depot" && !d.archive));
  return depots.length > 0 && depots.every((f) => f.why?.code === "depot_full");
}

/** The people without a home, and a village with free beds where nobody comes. */
function peopleAlerts(s: GameState, rules: Rules): Alert[] {
  const out: Alert[] = [], homeless = homelessLine(s);
  if (homeless) out.push({ code: "homeless", level: "stuck", ids: s.placed.filter((p) => s.citizens.some((z) => z.homeless !== undefined && z.home === p.id)).map((p) => p.id), text: homeless, item: null });
  if (s.noFire !== undefined && s.time - s.noFire >= NO_FIRE) {
    const homes = homesNow(s, rules), [first] = growthOf(s, rules, homes).blocks;
    if (first) out.push({ code: first.code, level: "stuck", ids: "id" in first ? [first.id] : [...homes.free.keys()], text: `Personne ne vient. ${blockText(s, rules, first)}`, item: null });
  }
  return out;
}

/** Les alertes du moment : rouges d'abord, puis par nombre de bâtiments touchés. */
export function alertsOf(s: GameState, rules: Rules, say: (code: string, vars?: Record<string, string | number>) => string): Alert[] {
  const by = new Map<string, Alert>();
  const full = depotsFull(s, rules);
  for (const f of flowsNow(s, rules).buildings) {
    if (f.why?.code === "depot_full" && !full) continue;
    const look = lookOf(f, rules.builds.find((d) => d.id === f.build), rules);
    if (!look || (look.mood !== "stuck" && look.mood !== "wait") || !f.why) continue;
    const nobody = NOBODY.has(f.why.code), cause = nobody ? "nobody" : f.why.code, a = by.get(cause);
    if (a) {
      a.ids.push(f.id);
      // switched off posts wait for the player: the whole line does
      if (look.mood === "stuck") a.level = "stuck";
    } else by.set(cause, { ...(nobody ? { nobody } : {}), code: f.why.code, level: look.mood, ids: [f.id], text: say(f.why.code, f.why.vars) + repair(s, rules, f.id, f.why.code), item: look.item });
  }
  const rank = (a: Alert) => (a.level === "stuck" ? 0 : 1);
  // "Voir" shows the home to join, not the post that waits
  const path = by.get("no_path_home"), homes = cutHomes(s);
  if (path && homes.length) path.ids = homes;
  const posts = by.get("nobody");
  if (posts && posts.ids.length > 1) posts.text = `Personne au travail : ${posts.ids.length} postes`;
  for (const a of peopleAlerts(s, rules)) by.set(a.code, a);
  return [...by.values()].sort((a, b) => rank(a) - rank(b) || b.ids.length - a.ids.length).slice(0, MAX_ALERTS);
}

/** The causes whose line already counts. */
const ONCE = new Set(["homeless", "no_fire", "fire_building"]);

export class Alerts {
  readonly root = h("div", { class: "jeu-alerts", hidden: true });
  private key = "";
  private turn = new Map<string, number>();
  private list: Alert[] = [];
  /** The other causes are folded under the first one until asked. */
  private open = false;

  constructor(private say: (code: string, vars?: Record<string, string | number>) => string, private goTo: (id: number) => void, private send: (ids: number[]) => void = () => {}) {
    this.root.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-send]")) return this.send(this.list.find((x) => x.nobody)?.ids ?? []);
      if (t.closest("[data-fold]")) return void (this.open = !this.open);
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-code]");
      const a = b && this.list.find((x) => x.code === b.dataset.code);
      if (!a) return;
      if (!a.ids.length) return;
      const i = (this.turn.get(a.code) ?? 0) % a.ids.length;
      this.turn.set(a.code, i + 1);
      this.goTo(a.ids[i]);
    });
  }

  /** À appeler souvent : ne redessine que si une ligne a changé. */
  update(s: GameState, rules: Rules): void {
    this.list = alertsOf(s, rules, this.say);
    const key = JSON.stringify([this.open, this.list.map((a) => [a.code, a.ids.length, a.text])]);
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !this.list.length;
    const rows = (this.open ? this.list : this.list.slice(0, 1)).map((a) => {
      const mood: Mood = a.level;
      return h("button", { type: "button", class: `alert ${a.level}`, dataset: { code: a.code }, style: { "--c": MOOD_COLOR[mood] }, title: this.say("ui_alert_go") },
        h("u", {}), a.item ? h("i", { style: { "background-image": `url(${iconUrl(a.item)})` } }) : null,
        h("span", {}, a.ids.length > 1 && !a.nobody && !ONCE.has(a.code) ? `${a.text} (×${a.ids.length})` : a.text));
    });
    const more = this.list.length - 1, nobody = (this.open ? this.list : this.list.slice(0, 1)).some((a) => a.nobody);
    this.root.replaceChildren(...rows,
      ...(nobody ? [h("button", { type: "button", class: "send", dataset: { send: "1" } }, "Envoyer du monde")] : []),
      ...(more > 0 ? [h("button", { type: "button", class: "fold", dataset: { fold: "1" } }, this.open ? "Replier" : `+${more}`)] : []));
  }
}

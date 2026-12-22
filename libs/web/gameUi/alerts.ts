/// <reference lib="dom" />
/**
 * Les alertes : trois lignes au plus, en haut à droite, une par cause (rouges d'abord).
 * Un clic sur une ligne amène la caméra sur le bâtiment concerné (le clic suivant : le suivant).
 * `alertsOf` ne dépend pas de la page : il est testé seul.
 */
import { h } from "../dom.ts";
import { flowsNow } from "./flowsNow.ts";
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
}

export const MAX_ALERTS = 3;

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

/** True when every reserve is full: one full pile among others is no problem. */
export function depotsFull(s: GameState, rules: Rules): boolean {
  const depots = flowsNow(s, rules).buildings.filter((f) => f.status !== "building" && rules.builds.find((d) => d.id === f.build)?.role === "depot");
  return depots.length > 0 && depots.every((f) => f.why?.code === "depot_full");
}

/** Les alertes du moment : rouges d'abord, puis par nombre de bâtiments touchés. */
export function alertsOf(s: GameState, rules: Rules, say: (code: string, vars?: Record<string, string | number>) => string): Alert[] {
  const by = new Map<string, Alert>();
  const full = depotsFull(s, rules);
  for (const f of flowsNow(s, rules).buildings) {
    if (f.why?.code === "depot_full" && !full) continue;
    const look = lookOf(f, rules.builds.find((d) => d.id === f.build), rules);
    if (!look || (look.mood !== "stuck" && look.mood !== "wait") || !f.why) continue;
    const a = by.get(f.why.code);
    if (a) a.ids.push(f.id);
    else by.set(f.why.code, { code: f.why.code, level: look.mood, ids: [f.id], text: say(f.why.code, f.why.vars) + (REPAIR[f.why.code] ? ` → ${REPAIR[f.why.code]}` : ""), item: look.item });
  }
  const rank = (a: Alert) => (a.level === "stuck" ? 0 : 1);
  return [...by.values()].sort((a, b) => rank(a) - rank(b) || b.ids.length - a.ids.length).slice(0, MAX_ALERTS);
}

export class Alerts {
  readonly root = h("div", { class: "jeu-alerts", hidden: true });
  private key = "";
  private turn = new Map<string, number>();
  private list: Alert[] = [];

  constructor(private say: (code: string, vars?: Record<string, string | number>) => string, private goTo: (id: number) => void) {
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-code]");
      const a = b && this.list.find((x) => x.code === b.dataset.code);
      if (!a) return;
      const i = (this.turn.get(a.code) ?? 0) % a.ids.length;
      this.turn.set(a.code, i + 1);
      this.goTo(a.ids[i]);
    });
  }

  /** À appeler souvent : ne redessine que si une ligne a changé. */
  update(s: GameState, rules: Rules): void {
    this.list = alertsOf(s, rules, this.say);
    const key = JSON.stringify(this.list.map((a) => [a.code, a.ids.length, a.text]));
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !this.list.length;
    this.root.replaceChildren(...this.list.map((a) => {
      const mood: Mood = a.level;
      return h("button", { type: "button", class: `alert ${a.level}`, dataset: { code: a.code }, style: { "--c": MOOD_COLOR[mood] }, title: this.say("ui_alert_go") },
        h("u", {}), a.item ? h("i", { style: { "background-image": `url(${iconUrl(a.item)})` } }) : null,
        h("span", {}, a.ids.length > 1 ? `${a.text} (×${a.ids.length})` : a.text));
    }));
  }
}

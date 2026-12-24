/// <reference lib="dom" />
/** The part of a building's window for the machines: lines of extrasInfo.ts, upgrade and reconversion. */
import { postOffer } from "@iso-engine/game/tools.ts";
import { h } from "../../dom.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { catchable, haulOf, headsOf, herdFactor, PAIR } from "@iso-engine/game/herds.ts";
import { centerOf } from "@iso-engine/game/graph.ts";
import { actionsOf } from "@iso-engine/game/upgrade.ts";
import type { Action, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { levelCard } from "./levelCard.ts";
import { isViaduct } from "./viaductText.ts";
import { extrasLines } from "./extrasInfo.ts";

export function buildingExtras(s: GameState, rules: Rules, p: Placed, act: (a: Action) => void): HTMLElement[] {
  const lines = extrasLines(s, rules, p).map((t) => h("p", { class: "bx-line" }, t));
  const changes = p.built ? actionsOf(s, rules, p.id).filter((a) => a.action === "upgrade" || a.action === "reconvert") : [];
  const buttons = changes.map((a) => {
    const name = rules.builds.find((b) => b.id === a.build)?.name ?? a.build!;
    const cost = (a.cost ?? []).map((c) => `${c.n} ${nameOf(rules, c.id)}`).join(", ") || "gratuit";
    return h("button", { type: "button", class: "bx-change", dataset: { change: a.action }, attrs: { title: `Coût : ${cost}` }, onclick: () =>
      act(a.action === "upgrade" ? { type: "upgrade", id: p.id, build: a.build! } : { type: "reconvert", id: p.id, into: a.build! }) },
      `${a.action === "upgrade" ? "Améliorer en" : "Reconvertir en"} ${name} (${cost})`);
  });
  const tool = postOffer(s, rules, p);
  if (tool) {
    const cost = (rules.recipes.find((r) => r.out.id === tool.id)?.in ?? []).map((c) => `${c.n} ${nameOf(rules, c.id)}`).join(", ");
    buttons.push(h("button", { type: "button", class: "bx-change", dataset: { change: "equip" }, attrs: { title: `Coût : ${cost}` }, onclick: () => act({ type: "equip", id: p.id }) },
      `Donner au poste : ${tool.name} (${cost})`));
  }
  const given = p.gear ? rules.items.find((i) => i.id === p.gear)?.name : undefined;
  if (given) lines.push(h("p", { class: "bx-line" }, `Outil du poste : ${given}`));
  return [...levelCard(s, rules, p, act), ...lines, ...buttons];
}

/** A pen or a stable: its beasts, what they change, and the two ways to get a pair. A relay: what a stable gives it. */
export function beastRows(s: GameState, rules: Rules, p: Placed, act: (a: Action) => void): HTMLElement[] {
  const def = rules.builds.find((b) => b.id === p.build), line = (t: string) => h("p", { class: "bx-line" }, t);
  const pc = (n: number) => `${Math.round(n * 100)} %`;
  if (def?.role === "relay") {
    const haul = haulOf(s, rules, p.id);
    return haul.load > 1 || haul.speed > 1 ? [line(`Attelage : charge +${pc(haul.load - 1)}, vitesse +${pc(haul.speed - 1)}`)] : [];
  }
  const herd = def?.herd;
  if (!herd || !p.built) return [];
  const n = headsOf(p, herd), rows: HTMLElement[] = [line(`${herd.name} : ${n} / ${herd.max}`)];
  if (def.haul) rows.push(line(`Porteurs à ${def.haul.radius} cases : charge +${pc(def.haul.load)}, vitesse +${pc(def.haul.speed)}${n < PAIR ? " (il faut deux bêtes)" : ""}`));
  else if (n < PAIR) rows.push(line(say(rules, "no_beasts")));
  else rows.push(line(`Allure de l'enclos : ${pc(herdFactor(def, p))}`));
  if (n + PAIR > herd.max) return rows;
  const price = herd.buy.map((c) => `${c.n} ${nameOf(rules, c.id)}`).join(", ");
  const wild = catchable(s, herd, centerOf(p)).length;
  const button = (how: "catch" | "buy", text: string) =>
    h("button", { type: "button", class: "bx-change", dataset: { change: how }, onclick: () => act({ type: "stock", id: p.id, how }) }, text);
  if (wild >= PAIR) rows.push(button("catch", "Attraper deux bêtes (gratuit)"));
  rows.push(button("buy", `Acheter deux bêtes (${price})`));
  return rows;
}

/** A building with something to show here, even without a post or a store. */
export const hasExtras = (rules: Rules, build: string): boolean => {
  const d = rules.builds.find((b) => b.id === build);
  return !!d && !!(isViaduct(rules, build) || d.power || d.pole || d.light || d.robots || d.upgrades || d.reconvert || d.extractor || d.levels || d.herd || d.role === "relay");
};

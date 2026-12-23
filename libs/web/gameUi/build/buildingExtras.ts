/// <reference lib="dom" />
/** The part of a building's window for the machines: lines of extrasInfo.ts, upgrade and reconversion. */
import { postOffer } from "@iso-engine/game/tools.ts";
import { h } from "../../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { actionsOf } from "@iso-engine/game/upgrade.ts";
import type { Action, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { levelCard } from "./levelCard.ts";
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

/** A building with something to show here, even without a post or a store. */
export const hasExtras = (rules: Rules, build: string): boolean => {
  const d = rules.builds.find((b) => b.id === build);
  return !!d && !!(d.power || d.pole || d.light || d.robots || d.upgrades || d.reconvert || d.extractor || d.levels);
};

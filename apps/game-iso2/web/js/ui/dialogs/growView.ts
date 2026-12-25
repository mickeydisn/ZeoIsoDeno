/// <reference lib="dom" />
/** The window of a growing building: what its pieces (growGauges, growRows, growFoot) share. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import type { GrowRoom } from "@iso-engine/game/growing.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import type { Say } from "../types.ts";
import type { Unit } from "./growOrder.ts";

/** What one drawing of the window reads. */
export interface GrowView {
  s: GameState;
  rules: Rules;
  say: Say;
  on: HudHandlers;
  /** The building, its build and what it may grow. */
  p: Placed;
  def: BuildDef;
  g: GrowsDef;
  parts: Placed[];
  units: Unit[];
  /** The order is paid and grows: nothing of it changes. */
  busy: boolean;
  /** Its first pieces are still going up. */
  starting: boolean;
  room: GrowRoom;
  /** The kinds that can never be added again. */
  final: Set<string>;
  /** The kind highlighted. */
  picked: string | null;
  close(): void;
}

export const sumUnits = (list: Unit[]): number => list.reduce((n, u) => n + u.n, 0);

const MAN = '<svg viewBox="0 0 15 20" aria-hidden="true"><circle cx="7.5" cy="4.5" r="3.4"/><path d="M1.5 19v-5a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v5z"/></svg>';

/** A small person: coloured, or hollow when the place is free. */
export function man(color: string | null, title = "", cls = ""): HTMLElement {
  const el = h("span", { class: `i2-grow-man${color ? "" : " free"}${cls ? ` ${cls}` : ""}`, title, style: color ? { color } : {} });
  el.innerHTML = MAN;
  return el;
}

/** An item as a small picture. */
export const item = (rules: Rules, id: string, cls = "", title = nameOf(rules, id)): HTMLElement =>
  h("i", { class: `i2-grow-it ${cls}`.trim(), title, attrs: { role: "img", "aria-label": title }, style: { "background-image": `url(${iconUrl(id)})` } });

export const costs = (rules: Rules, list: Stack[]): HTMLElement =>
  h("span", { class: "i2-grow-cost" }, ...list.map((c) => h("span", {}, item(rules, c.id, "small"), String(c.n))));

/** What one unit gives, from the rules; empty: decoration only. */
export function gives(rules: Rules, k: GrowKind): string {
  const { beds, capacity, workers, work } = k.gives ?? {}, def = work && rules.builds.find((b) => b.id === work.build);
  // a table that workers run: the rules say it in a sentence
  if (work?.worked && k.text) return k.text;
  const made = def?.extractor?.item ?? def?.workshop?.out[0]?.id;
  return [
    work?.porters ? `+${work.porters} porteurs` : "",
    workers ? `+${workers} travailleur${workers > 1 ? "s" : ""}` : "",
    def ? made ? nameOf(rules, made) : def.name : "",
    work?.radius ? `portée +${work.radius}` : "",
    work?.speed ? `vitesse +${Math.round(work.speed * 100)} %` : "",
    beds ? `+${beds} habitant${beds > 1 ? "s" : ""}` : "",
    capacity ? `+${capacity / 20} pile${capacity > 20 ? "s" : ""}${k.gives!.storeAge ? `, âge ${k.gives!.storeAge}` : ""}` : "",
  ].filter(Boolean).join(", ");
}

/** Why one more of this kind cannot be ordered now; empty: it can, or the building is full (the foot says so). */
export function closedWhy(rules: Rules, g: GrowsDef, room: GrowRoom, id: string): string {
  const at = room.kinds.find((x) => x.id === id)!, k = g.kinds.find((x) => x.id === id)!;
  if (at.locked) return `Recherche : ${unlockOf(rules, k.unlock!)?.name ?? k.unlock}`;
  if (at.can || room.total >= room.max) return "";
  if (!at.limit) return at.opens ? `À partir de ${at.opens} parties` : "Plus tard";
  // closed by the ratio of the tier: another kind first
  return room.next.length && room.next.length <= 2 ? `Ajoute d'abord ${room.next.map((n) => g.kinds.find((x) => x.id === n)!.name.toLowerCase()).join(" ou ")}` : "Ajoute d'abord d'autres parties";
}

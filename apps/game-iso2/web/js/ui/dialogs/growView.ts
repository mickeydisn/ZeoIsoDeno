/// <reference lib="dom" />
/** The window of a growing building: what its pieces (growImprove, growRows, growFoot) share. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import type { GrowRoom } from "@iso-engine/game/growing.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, Placed, Rules, Stack, WorldView } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import { studyText } from "../../../../../../libs/web/gameUi/build/groupPieces.ts";
import type { BlockedBy } from "../../play/growBlocks.ts";
import type { Unit } from "./growOrder.ts";
import type { Win } from "./win.ts";

/** What one drawing of the window of a composed building reads. */
export interface GrowView extends Win {
  /** What it may grow. */
  g: GrowsDef;
  /** The land, to know the deposits and the water about it. */
  land?: WorldView;
  parts: Placed[];
  units: Unit[];
  /** Its first pieces are still going up. */
  starting: boolean;
  room: GrowRoom;
  /** The kinds that can never be added again. */
  final: Set<string>;
  /** The kinds the ground leaves no room for, and why, in words. */
  blocked: ReadonlyMap<string, string>;
  /** The kinds the ground was tried for and takes; null: nothing tries it. */
  fits: ReadonlySet<string> | null;
  /** The kind highlighted. */
  picked: string | null;
}

/** The pieces every growing building has, drawn in its own look: they are of its age. */
const COMMON = new Set(["yard", "worker"]);

/**
 * The age a kind of piece comes from: a building may also get pieces of the ages before its own.
 * Said by the end of its id ("cabin2"), else the first building that has it, or later if what it gives came later.
 */
export function kindAge(rules: Rules, def: BuildDef, k: GrowKind): number {
  if (COMMON.has(k.id)) return def.age;
  const said = /\d$/.exec(k.id);
  if (said) return Number(said[0]);
  const first = Math.min(def.age, ...rules.builds.filter((b) => b.grows?.kinds.some((x) => x.id === k.id && x.name === k.name)).map((b) => b.age));
  const g = k.gives ?? {}, work = rules.builds.find((b) => b.id === g.work?.build)?.age, study = rules.unlocks.find((u) => u.id === k.unlock)?.age;
  return Math.max(first, work ?? 0, g.storeAge ?? 0, g.dwellerAge ?? 0, study ?? 0);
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

/** What is in the way of one more piece (play/growBlocks.ts); `room`: no single thing. */
export const BLOCKED_TEXT: Record<BlockedBy, string> = {
  building: "Un autre bâtiment gêne",
  path: "Un sentier gêne",
  canal: "Un canal gêne",
  water: "L'eau gêne",
  village: "Un village est trop près",
  ore: "Un gisement gêne",
  steep: "Le terrain est trop en pente",
  room: "Plus de place autour",
};

/** A card that waits for the ground to be tried. */
export const CHECKING = "Vérification du terrain…";

/** Why one more of this kind cannot be ordered now; empty: it can, or the building is full (the foot says so). */
export function closedWhy(rules: Rules, g: GrowsDef, room: GrowRoom, id: string): string {
  const at = room.kinds.find((x) => x.id === id)!, k = g.kinds.find((x) => x.id === id)!;
  if (at.locked) return studyText(rules, k.unlock!);
  if (at.can || room.total >= room.max) return "";
  if (!at.limit) return at.opens ? `À partir de ${at.opens} parties` : "Plus tard";
  // closed by the ratio of the tier: another kind first
  return room.next.length && room.next.length <= 2 ? `Ajoute d'abord ${room.next.map((n) => g.kinds.find((x) => x.id === n)!.name.toLowerCase()).join(" ou ")}` : "Ajoute d'abord d'autres parties";
}

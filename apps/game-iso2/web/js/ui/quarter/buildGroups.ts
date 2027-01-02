/// <reference lib="dom" />
/** The cards of « Bâtir ici »: those that may be ordered, then the others, folded and grouped by their reason. */
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { isCourtTarget } from "@iso-engine/game/growing/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { icon, type IconName, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { apart, note } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { buildPicture, growKindPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import type { Win } from "../parts/win.ts";
import { foldBlock } from "./foldBlock.ts";
import type { GrowView } from "./growView.ts";

export interface BuildCard {
  card: HTMLElement;
  /** Why it cannot be ordered; empty: it can. */
  why: string;
}

/** « Plus de place (4) : ajoute une cour »: the count goes before what is to be done. */
export function groupLabel(why: string, n: number): string {
  const [said, ...todo] = why.split(" : ");
  return `${said} (${n})${todo.length ? ` : ${todo.join(" : ")}` : ""}`;
}

/** Reasons that differ only by a name share one fold: each card says its own. */
const FAMILIES: [RegExp, string][] = [[/^Demande d.abord/, "Demande d'abord un autre bâtiment"], [/^S.ouvre avec la recherche/, "S'ouvre avec une recherche"]];
const family = (why: string): string => FAMILIES.find(([like]) => like.test(why))?.[1] ?? why;

/** Folds at most: past that, the rarest reasons share the last one. */
const FOLDS = 4;

/** The reasons with their cards: the most frequent ones alone, the others together. */
export function folds(list: BuildCard[]): { key: string; label: string; cards: HTMLElement[] }[] {
  const by = new Map<string, HTMLElement[]>();
  for (const c of list) if (c.why) by.set(family(c.why), [...by.get(family(c.why)) ?? [], c.card]);
  const all = [...by], alone = all.length > FOLDS ? new Set([...all].sort((a, b) => b[1].length - a[1].length).slice(0, FOLDS - 1).map(([why]) => why)) : null;
  const out = all.filter(([why]) => !alone || alone.has(why)).map(([why, cards]) => ({ key: `why:${why}`, label: groupLabel(why, cards.length), cards }));
  const rest = alone ? all.filter(([why]) => !alone.has(why)).flatMap(([, cards]) => cards) : [];
  return rest.length ? [...out, { key: "why:other", label: `Autres raisons (${rest.length})`, cards: rest }] : out;
}

/** What stands for a piece without a drawing: what it gives. */
function sign(v: GrowView, k: GrowKind): IconName {
  const g = k.gives ?? {};
  if (k.way) return "path";
  if (k.role === "decor") return "palette";
  if (g.beds) return "town";
  if (g.capacity) return "bag";
  if (g.hands || k.role === "rest") return "people";
  if (isCourtTarget(k.target)) return "terrain";
  return "build";
}

/** The picture of a kind of piece: its drawing, else the building whose work it does, else an icon (never an empty square). */
export function kindArt(v: GrowView, k: GrowKind): HTMLElement {
  const url = k.way ? null : growKindPicture(v.def, k.target);
  if (url) return picture(url);
  const work = v.rules.builds.find((b) => b.id === k.gives?.work?.build);
  return work ? picture(buildPicture(work, v.s.age)) : icon(sign(v, k));
}

/** `lot`: said at the right of the title; `filters`: the row under it. */
export function buildGroups(v: Win, list: BuildCard[], head: { lot?: HTMLElement | null; filters?: HTMLElement | null } = {}): HTMLElement[] {
  const open = list.filter((c) => !c.why), title = h("h3", {}, "À construire");
  return [
    head.lot ? apart(title, head.lot) : title,
    ...(head.filters ? [head.filters] : []),
    open.length ? tiles(open.map((c) => c.card)) : note("Rien à bâtir pour l'instant."),
    ...folds(list).flatMap(({ key, label, cards }) => foldBlock(v, key, label, [tiles(cards)])),
  ];
}

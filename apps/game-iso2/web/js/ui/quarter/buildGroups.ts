/// <reference lib="dom" />
/** The cards of « Bâtir ici »: those that may be ordered, then the others, folded and grouped by their reason. */
import { h } from "../../../../../../libs/web/dom.ts";
import { note } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import type { Win } from "../parts/win.ts";
import { foldBlock } from "./foldBlock.ts";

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

/** The drawing of a card while it is being prepared: an empty square. */
export const waitPicture = (): HTMLElement => h("i", { class: "ui-pic bw-wait" });

export function buildGroups(v: Win, list: BuildCard[]): HTMLElement[] {
  const open = list.filter((c) => !c.why), reasons = [...new Set(list.filter((c) => c.why).map((c) => family(c.why)))];
  return [
    h("h3", {}, "À construire"),
    open.length ? tiles(open.map((c) => c.card)) : note("Rien à bâtir pour l'instant."),
    ...reasons.flatMap((why) => {
      const cards = list.filter((c) => c.why && family(c.why) === why).map((c) => c.card);
      return foldBlock(v, `why:${why}`, groupLabel(why, cards.length), [tiles(cards)]);
    }),
  ];
}

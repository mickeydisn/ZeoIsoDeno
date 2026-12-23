/// <reference lib="dom" />
/** The mark of an outing over its spot on the ground (at the edge of the screen when far), with where it is, what to do and what it earns: no clock for a young player. */
import { h } from "../dom.ts";
import type { Outing, OutingKind, OutingVerb } from "@iso-engine/game/outings.ts";
import { flyToBag } from "./flyReward.ts";
import { iconUrl } from "./icons.ts";

export const OUTING_TEXT: Record<OutingKind, string> = {
  wreck: "Épave qui fume",
  hunt: "Gibier",
  seam: "Filon caché",
  lost: "Habitant perdu",
  storm: "Orage",
  star: "Étoile tombée",
};

const VERB_TEXT: Record<OutingVerb, string> = {
  dig: "reste et fouille",
  bring: "rapporte au village",
  tracks: "suis les traces",
  catch: "attrape-le",
  test: "creuse le filon",
  find: "va le voir",
  cover: "bâche le tas",
};

/** Pixels between the thing and its label. */
const LIFT = 70;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** Updates between two measures of what the label must not cover, and the space left between them (px). */
const MEASURE = 30, GAP = 10;

/** How far to move a label right (or down, when there is no room) so it does not cover `card`. */
export function besideCard(label: Box, card: Box | null, width: number): { dx: number; dy: number } {
  if (!card || label.left >= card.right + GAP || label.right <= card.left || label.top >= card.bottom + GAP || label.bottom <= card.top) return { dx: 0, dy: 0 };
  const dx = card.right + GAP - label.left;
  return label.right + dx <= width ? { dx, dy: 0 } : { dx: 0, dy: card.bottom + GAP - label.top };
}

export class OutingView {
  readonly root = h("button", { type: "button", class: "jeu-outing", hidden: true }, h("i", {}), h("span", {}));
  private key = "";
  /** Where the mark was last drawn. */
  private last: { x: number; y: number } | null = null;

  private size = { w: 0, h: 0 };
  private under: Box | null = null;
  private wait = 0;

  /** `card`: what the label never covers (the quest card), in px of the screen. */
  constructor(go: () => void, private card: () => Box | null = () => null) {
    this.root.addEventListener("click", go);
  }

  /** The reward flies from the mark to the bag, at the bottom of the screen. */
  fly(item: string): void {
    const host = this.root.parentElement;
    if (this.last && host) flyToBag(host, this.last, item, 6);
  }

  /** `spot`: where it is on the screen (null: nothing now); `reward`: the name of what it gives. */
  update(o: Outing | null, spot: { x: number; y: number; width: number; height: number } | null, held = 0, reward = ""): void {
    this.root.hidden = !o || !spot;
    if (!o || !spot) return;
    const work = held > 0 && o.hold ? ` ${Math.min(100, Math.round(held / o.hold * 100))} %` : "";
    const x = Math.max(160, Math.min(spot.width - 160, spot.x)), y = Math.max(135 + LIFT, Math.min(spot.height - 110, spot.y));
    const far = x !== spot.x || y !== spot.y;
    const text = `${OUTING_TEXT[o.kind]}${far ? " (clique pour voir)" : ""} : ${VERB_TEXT[o.verb]}${work}. Tu gagnes : ${o.reward.n} ${reward}`;
    if (text !== this.key) {
      this.key = text;
      const [picture, label] = this.root.children as unknown as HTMLElement[];
      picture.style.backgroundImage = `url(${iconUrl(o.reward.id)})`;
      label.textContent = text;
      this.wait = 0;
    }
    if (--this.wait <= 0) this.wait = MEASURE, this.size = { w: this.root.offsetWidth, h: this.root.offsetHeight }, this.under = this.card();
    const { w, h: high } = this.size, off = besideCard({ left: x - w / 2, right: x + w / 2, top: y - LIFT - high, bottom: y - LIFT }, this.under, spot.width);
    this.last = { x: x + off.dx, y: y + off.dy };
    this.root.classList.toggle("far", far);
    this.root.style.transform = `translate(${Math.round(this.last.x)}px, ${Math.round(this.last.y)}px) translate(-50%, calc(-100% - ${LIFT}px))`;
  }
}

/// <reference lib="dom" />
/** The mark of an outing over its spot on the ground (at the edge of the screen when far), with where it is, what to do and what it earns: no clock for a young player. */
import { h } from "../dom.ts";
import type { Outing, OutingKind, OutingVerb } from "@iso-engine/game/outings.ts";
import { flyToBag } from "./flyReward.ts";
import { iconUrl } from "../itemIcons.ts";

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

/** The middle (x) of a label `w` px wide between `top` and `bottom` so it stays in the screen and covers no card, and how far down it goes when there is no room between them. */
export function clearOfCards(x: number, w: number, top: number, bottom: number, cards: Box[], width: number): { x: number; dy: number } {
  const beside = cards.filter((c) => top < c.bottom + GAP && bottom > c.top - GAP), left = (c: Box) => c.left + c.right < width;
  const lo = Math.max(GAP, ...beside.filter(left).map((c) => c.right + GAP)) + w / 2;
  const hi = Math.min(width - GAP, ...beside.filter((c) => !left(c)).map((c) => c.left - GAP)) - w / 2;
  if (lo <= hi) return { x: Math.max(lo, Math.min(hi, x)), dy: 0 };
  const inside = Math.max(GAP + w / 2, Math.min(width - GAP - w / 2, x));
  return { x: inside, dy: Math.max(0, ...beside.map((c) => c.bottom + GAP - top)) };
}

export class OutingView {
  readonly root = h("button", { type: "button", class: "jeu-outing", hidden: true }, h("i", {}), h("span", {}));
  /** A line of the page, that stays where the page puts it: short, the picture says what is won. */
  line = false;
  private key = "";
  /** Where the mark was last drawn. */
  private last: { x: number; y: number } | null = null;

  private size = { w: 0, h: 0 };
  private cards: Box[] = [];
  private wait = 0;

  /** `boxes`: what the label never covers (the quest card, the clock...), in px of the screen. */
  constructor(go: () => void, private boxes: () => Box[] = () => []) {
    this.root.addEventListener("click", go);
  }

  /** The reward flies from the mark to the bag, at the bottom of the screen. */
  fly(item: string): void {
    const host = this.root.closest<HTMLElement>(".i2-hud") ?? this.root.parentElement;
    if (this.last && host) flyToBag(host, this.last, item, 6);
  }

  /** `spot`: where it is on the screen (null: nothing now); `reward`: the name of what it gives. */
  update(o: Outing | null, spot: { x: number; y: number; width: number; height: number } | null, held = 0, reward = ""): void {
    this.root.hidden = !o || !spot;
    if (!o || !spot) return;
    const work = held > 0 && o.hold ? ` ${Math.min(100, Math.round(held / o.hold * 100))} %` : "";
    const x = Math.max(160, Math.min(spot.width - 160, spot.x)), y = Math.max(135 + LIFT, Math.min(spot.height - 110, spot.y));
    const far = x !== spot.x || y !== spot.y;
    const text = this.line ? `${OUTING_TEXT[o.kind]} : ${VERB_TEXT[o.verb]}${work}. +${o.reward.n}` : `${OUTING_TEXT[o.kind]}${far ? " (clique pour voir)" : ""} : ${VERB_TEXT[o.verb]}${work}. Tu gagnes : ${o.reward.n} ${reward}`;
    if (text !== this.key) {
      this.key = text;
      const [picture, label] = this.root.children as unknown as HTMLElement[];
      picture.style.backgroundImage = `url(${iconUrl(o.reward.id)})`;
      label.textContent = text;
      if (this.line) this.root.title = `Clique pour voir. Tu gagnes : ${o.reward.n} ${reward}`;
      this.wait = 0;
    }
    if (this.line) {
      const box = this.root.getBoundingClientRect();
      return void (this.last = { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    if (--this.wait <= 0) this.wait = MEASURE, this.size = { w: this.root.offsetWidth, h: this.root.offsetHeight }, this.cards = this.boxes();
    const { w, h: high } = this.size, at = clearOfCards(x, w, y - LIFT - high, y - LIFT, this.cards, spot.width);
    this.last = { x: at.x, y: y + at.dy };
    this.root.classList.toggle("far", far);
    this.root.style.transform = `translate(${Math.round(this.last.x)}px, ${Math.round(this.last.y)}px) translate(-50%, calc(-100% - ${LIFT}px))`;
  }
}

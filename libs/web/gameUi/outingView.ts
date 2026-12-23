/// <reference lib="dom" />
/** The mark of an outing over its spot on the ground (at the edge of the screen when far), with what to do and the seconds left. */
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

export class OutingView {
  readonly root = h("button", { type: "button", class: "jeu-outing", hidden: true }, h("i", {}), h("span", {}));
  private key = "";
  /** Where the mark was last drawn. */
  private last: { x: number; y: number } | null = null;

  constructor(go: () => void) {
    this.root.addEventListener("click", go);
  }

  /** The reward flies from the mark to the bag, at the bottom of the screen. */
  fly(item: string): void {
    const host = this.root.parentElement;
    if (this.last && host) flyToBag(host, this.last, item, 6);
  }

  /** `spot`: where it is on the screen (null: nothing now). */
  update(o: Outing | null, spot: { x: number; y: number; width: number; height: number } | null, held = 0): void {
    this.root.hidden = !o || !spot;
    if (!o || !spot) return;
    const work = held > 0 && o.hold ? ` ${Math.min(100, Math.round(held / o.hold * 100))} %` : "";
    const text = `${OUTING_TEXT[o.kind]} : ${VERB_TEXT[o.verb]}${work} · ${Math.ceil(o.left)} s`;
    if (text !== this.key) {
      this.key = text;
      const [picture, label] = this.root.children as unknown as HTMLElement[];
      picture.style.backgroundImage = `url(${iconUrl(o.reward.id)})`;
      label.textContent = text;
    }
    const x = Math.max(110, Math.min(spot.width - 110, spot.x)), y = Math.max(135 + LIFT, Math.min(spot.height - 110, spot.y));
    this.last = { x, y };
    this.root.classList.toggle("far", x !== spot.x || y !== spot.y);
    this.root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, calc(-100% - ${LIFT}px))`;
  }
}

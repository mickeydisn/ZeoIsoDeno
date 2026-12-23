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

export class OutingView {
  readonly root = h("button", { type: "button", class: "jeu-outing", hidden: true }, h("i", {}), h("span", {}));
  /** A line of the page, that stays where the page puts it: short, the picture says what is won. */
  line = false;
  private key = "";
  /** Where the mark was last drawn. */
  private last: { x: number; y: number } | null = null;

  constructor(go: () => void) {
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
    }
    if (this.line) {
      const box = this.root.getBoundingClientRect();
      return void (this.last = { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    this.last = { x, y };
    this.root.classList.toggle("far", far);
    this.root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, calc(-100% - ${LIFT}px))`;
  }
}

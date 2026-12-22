/// <reference lib="dom" />
/** The mark of an outing over its spot on the ground (at the edge of the screen when far), with what to do and the seconds left. */
import { h } from "../dom.ts";
import type { Outing, OutingKind } from "@iso-engine/game/outings.ts";
import { iconUrl } from "./icons.ts";

export const OUTING_TEXT: Record<OutingKind, string> = {
  wreck: "Une épave fume",
  hunt: "Du gibier ! Rattrape-le",
  seam: "Un filon caché",
  lost: "Un habitant est perdu",
  storm: "Orage : plante 3 piquets",
  star: "Étoile filante, vite !",
};

export class OutingView {
  readonly root = h("button", { type: "button", class: "jeu-outing", hidden: true }, h("i", {}), h("span", {}));
  private key = "";

  constructor(go: () => void) {
    this.root.addEventListener("click", go);
  }

  /** `spot`: where it is on the screen (null: nothing now). */
  update(o: Outing | null, spot: { x: number; y: number; width: number; height: number } | null): void {
    this.root.hidden = !o || !spot;
    if (!o || !spot) return;
    const step = o.of > 1 ? ` ${o.done}/${o.of}` : "", text = `${OUTING_TEXT[o.kind]}${step} · ${Math.ceil(o.left)} s`;
    if (text !== this.key) {
      this.key = text;
      const [picture, label] = this.root.children as unknown as HTMLElement[];
      picture.style.backgroundImage = `url(${iconUrl(o.reward.id)})`;
      label.textContent = text;
    }
    const x = Math.max(110, Math.min(spot.width - 110, spot.x)), y = Math.max(90, Math.min(spot.height - 110, spot.y));
    this.root.classList.toggle("far", x !== spot.x || y !== spot.y);
    this.root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
  }
}

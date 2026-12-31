/// <reference lib="dom" />
/** The outing of the moment, a line under the tabs: what it is, what to do, what it earns. No clock for a young player. */
import { h } from "../../dom.ts";
import type { Outing, OutingKind, OutingVerb } from "@iso-engine/game/towns/outings.ts";
import { flyToBag } from "./flyReward.ts";
import { itemPicture } from "../kit/goods.ts";
import { bareButton } from "../kit/pieces.ts";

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

export class OutingView {
  readonly root = bareButton({ class: "outing ui-box", hidden: true });
  private key = "";
  /** Where the reward leaves from. */
  private from: { x: number; y: number } | null = null;

  constructor(go: () => void) {
    this.root.addEventListener("click", go);
  }

  /** The reward flies from the line to the bag, at the bottom of the screen. */
  fly(item: string): void {
    const host = this.root.closest<HTMLElement>(".hud") ?? this.root.parentElement;
    if (this.from && host) flyToBag(host, this.from, item, 6);
  }

  /** `seen`: its place is known. `reward`: the name of what it gives. */
  update(o: Outing | null, seen: boolean, held = 0, reward = ""): void {
    this.root.hidden = !o || !seen;
    if (!o || !seen) return;
    const work = held > 0 && o.hold ? ` ${Math.min(100, Math.round(held / o.hold * 100))} %` : "", text = `${OUTING_TEXT[o.kind]} : ${VERB_TEXT[o.verb]}${work}`;
    if (text + o.reward.id !== this.key) {
      this.key = text + o.reward.id;
      this.root.title = `Clique pour voir. Tu gagnes : ${o.reward.n} ${reward}`;
      this.root.replaceChildren(itemPicture(o.reward.id), h("span", {}, text), h("b", { class: "gold" }, `+${o.reward.n}`));
    }
    const box = this.root.getBoundingClientRect();
    this.from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
}

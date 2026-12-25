/// <reference lib="dom" />
/**
 * The detail view (Alt held; Iso game 2: Alt shows it, Alt again hides it): over each building, the picture of what it is set to (the sorting arm, the
 * reserve) or what it makes; Iso game 2 also shows the two biggest stocks of the others. It also makes a building blink (settings pasted).
 */
import { growMissing } from "@iso-engine/game/growing.ts";
import { shownOrHeld, shownOver } from "@iso-engine/game/shownResources.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { iconUrl } from "../icons.ts";
import { detailMode } from "../settings.ts";

/** Where a building's picture goes on the screen, in pixels of the page; null behind the camera. `size`: side of the icon, for a page that fits it to the building. */
export type ScreenOf = (p: Placed) => { x: number; y: number; size?: number } | null;

const MAX = 80;

export class DetailView {
  readonly root = h("div", { style: { position: "fixed", inset: "0", "pointer-events": "none", "z-index": "3" } });
  private icons: HTMLElement[] = [];
  private rings: { id: number; el: HTMLElement; left: number }[] = [];
  on = false;

  constructor() {
    this.root.className = "jeu-detail";
  }

  blink(id: number): void {
    const el = h("div", { class: "jeu-pasted", style: { position: "absolute", width: "56px", height: "56px", margin: "-28px 0 0 -28px", border: "4px solid #ffd36b", "border-radius": "50%", "box-shadow": "0 0 14px #ffd36b" } });
    this.root.append(el);
    el.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 400, iterations: 4 });
    this.rings.push({ id, el, left: 1.6 });
  }

  update(dt: number, s: GameState, rules: Rules, screen: ScreenOf): void {
    let n = 0;
    if (this.on) {
      for (const p of s.placed) {
        const set = detailMode.stays ? null : shownOver(rules, p);
        // an order of growth: what is still to bring, as for a site
        const need = p.grow?.order ? growMissing(rules, p, p.input).slice(0, 2).map((x) => x.id) : [];
        const items = need.length ? need : detailMode.stays ? shownOrHeld(rules, p) : set ? [set] : [];
        const at = items.length && n + items.length <= MAX ? screen(p) : null;
        if (!at || at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight) continue;
        // two side by side are smaller, to stay inside the building
        const whole = at.size ?? 34, size = items.length > 1 ? Math.max(14, Math.round(whole * 0.7)) : whole;
        items.forEach((item, i) => {
          const el = this.icons[n] ??= this.root.appendChild(h("i", { style: { position: "absolute", background: "center no-repeat rgba(20, 20, 20, 0.75)", "border-radius": "6px" } }));
          if (el.dataset.item !== item) (el.dataset.item = item, el.style.backgroundImage = `url(${iconUrl(item)})`);
          el.style.width = el.style.height = `${size}px`, el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`, el.style.backgroundSize = `${size - (size < 24 ? 3 : 6)}px`;
          el.style.left = `${at.x + (i - (items.length - 1) / 2) * (size + 1)}px`, el.style.top = `${at.y}px`, el.style.display = "block";
          n++;
        });
      }
    }
    for (let i = n; i < this.icons.length; i++) this.icons[i].style.display = "none";
    this.rings = this.rings.filter((r) => {
      const p = s.placed.find((x) => x.id === r.id), at = p && screen(p);
      r.left -= dt;
      if (at) r.el.style.left = `${at.x}px`, r.el.style.top = `${at.y}px`;
      if (r.left > 0 && at) return true;
      r.el.remove();
      return false;
    });
  }
}

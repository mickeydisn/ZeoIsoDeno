/// <reference lib="dom" />
/**
 * The detail view (Alt held): over each building, the picture of what it is set to (the sorting arm, the
 * reserve) or what it makes. It also makes a building blink (settings pasted).
 */
import { buildOf } from "@iso-engine/game/rules.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../libs/web/dom.ts";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";

/** Where the top of a building is on the screen, in pixels of the page; null behind the camera. */
export type ScreenOf = (p: Placed) => { x: number; y: number } | null;

const MAX = 80;

/** The item shown over a building, if there is one. */
export function shownOver(rules: Rules, p: Placed): string | null {
  const def = buildOf(rules, p.build);
  if (!def || !p.built) return null;
  if (def.arm || def.role === "depot") return p.conf?.only?.[0] ?? null;
  return def.workshop?.out[0]?.id ?? def.extractor?.item ?? null;
}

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
        const item = shownOver(rules, p), at = item && n < MAX ? screen(p) : null;
        if (!at || at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight) continue;
        const el = this.icons[n] ??= this.root.appendChild(h("i", { style: { position: "absolute", width: "34px", height: "34px", margin: "-17px 0 0 -17px", background: "center / 28px no-repeat rgba(20, 20, 20, 0.75)", "border-radius": "6px" } }));
        if (el.dataset.item !== item) (el.dataset.item = item!, el.style.backgroundImage = `url(${iconUrl(item!)})`);
        el.style.left = `${at.x}px`, el.style.top = `${at.y}px`, el.style.display = "block";
        n++;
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

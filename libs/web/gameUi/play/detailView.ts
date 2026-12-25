/// <reference lib="dom" />
/**
 * The detail view. Alt held: over each building, the picture of what it is set to (the sorting arm, the reserve) or what it makes. Iso game 2, Alt goes
 * round three views: nothing; over the storages the list of what they keep (dark); on the others what they make, who lives there and the free beds (parchment).
 * It also makes a building blink (settings pasted).
 */
import { growMissing } from "@iso-engine/game/growing.ts";
import { type RecipeBox, recipeBoxes, shownOver, storeLists, type StoreRow, storeShown } from "@iso-engine/game/shownResources.ts";
import { buildOf } from "@iso-engine/game/rules.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { iconUrl } from "../icons.ts";
import { detailMode } from "../settings.ts";

/** Where a building's picture goes on the screen, in pixels of the page; null behind the camera. `size`: side of the icon, for a page that fits it to the building. */
export type ScreenOf = (p: Placed) => { x: number; y: number; size?: number } | null;

const MAX = 80;
/** A bed (there is no such picture among the items): the free places. */
const BED = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#5a3d1c" d="M2 5h2v9h18v6h-2v-2H4v2H2z"/><path fill="#8a6a3a" d="M10 8h10a2 2 0 0 1 2 2v3H10z"/><circle fill="#8a6a3a" cx="7" cy="10.5" r="2.5"/></svg>')}`;

export class DetailView {
  readonly root = h("div", { style: { position: "fixed", inset: "0", "pointer-events": "none", "z-index": "3" } });
  private icons: HTMLElement[] = [];
  private boxes: HTMLElement[] = [];
  private lists: HTMLElement[] = [];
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

  /** The lists over the storages, moved up where they would cover one another; returns how many are shown. */
  private showLists(s: GameState, rules: Rules, screen: ScreenOf): number {
    const seen: { el: HTMLElement; x: number; y: number }[] = [];
    for (const { p, cells, rows } of storeLists(rules, s.placed)) {
      if (seen.length >= MAX) break;
      // a building with parts: no picture is the whole of it, so the middle of its tiles
      const at = screen(cells === p.cells ? p : { ...p, id: -1, cells });
      if (!at || at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight) continue;
      const el = this.lists[seen.length] ??= this.root.appendChild(h("div", { class: "jeu-reserve", style: { position: "absolute", display: "grid", "grid-auto-flow": "column", gap: "1px 7px", padding: "2px 4px", background: "rgba(20, 20, 20, 0.72)", "border-radius": "5px", color: "#fff", font: "bold 11px/14px sans-serif", "white-space": "nowrap", "font-variant-numeric": "tabular-nums" } }));
      el.style.display = "grid";
      fillList(el, rows);
      seen.push({ el, x: at.x, y: at.y });
    }
    const taken: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const { el, x, y } of [...seen].sort((a, b) => b.y - a.y || a.x - b.x)) {
      const w = Number(el.dataset.w), tall = Number(el.dataset.h), left = x - w / 2, right = left + w;
      let bottom = y;
      for (let hit; (hit = taken.find((t) => left < t.right && right > t.left && bottom > t.top && bottom - tall < t.bottom));) bottom = hit.top - 2;
      taken.push({ left, right, top: bottom - tall, bottom });
      el.style.left = `${left}px`, el.style.top = `${bottom - tall}px`;
    }
    return seen.length;
  }

  update(dt: number, s: GameState, rules: Rules, screen: ScreenOf): void {
    let n = 0, b = 0, l = 0;
    if (this.on && detailMode.stays && detailMode.mode === "recipes") {
      for (const box of recipeBoxes(rules, s)) {
        if (b >= MAX) break;
        const at = screen(box.p);
        if (!at || at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight) continue;
        const el = this.boxes[b++] ??= this.root.appendChild(h("div", { class: "jeu-recette", style: { position: "absolute", transform: "translate(-50%, -50%)", display: "flex", "flex-direction": "column", "align-items": "center", gap: "1px", padding: "2px", background: "#efe0bb", border: "1px solid #8a6a3a", "border-radius": "5px", color: "#3a2a14", "font-weight": "bold", "white-space": "nowrap", "line-height": "1" } }));
        fill(el, box, Math.max(14, Math.round((at.size ?? 34) * 0.6)));
        el.style.left = `${at.x}px`, el.style.top = `${at.y}px`, el.style.display = "flex";
      }
    } else if (this.on) {
      if (detailMode.stays) l = this.showLists(s, rules, screen);
      for (const p of s.placed) {
        const set = detailMode.stays ? null : shownOver(rules, p);
        // an order of growth: what is still to bring, as for a site
        const need = !detailMode.stays && p.grow?.order ? growMissing(rules, p, p.input).slice(0, 2).map((x) => x.id) : [];
        // the other storages have their list; the sorting arm keeps its icon
        const items = need.length ? need : detailMode.stays ? (buildOf(rules, p.build)?.arm ? storeShown(rules, p) : []) : set ? [set] : [];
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
    for (let i = b; i < this.boxes.length; i++) this.boxes[i].style.display = "none";
    for (let i = l; i < this.lists.length; i++) this.lists[i].style.display = "none";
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

/** The lines of a box: the products one under the other, the people and the free beds, then what a growth waits for. Rebuilt only when they change. */
function fill(el: HTMLElement, box: RecipeBox, size: number): void {
  const key = `${size}|${box.items}|${box.homes?.lived},${box.homes?.free}|${box.need}`;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const icon = (url: string, side = size) => h("i", { style: { display: "block", width: `${side}px`, height: `${side}px`, background: `url("${url.replaceAll('"', "%22")}") center / contain no-repeat` } });
  const small = Math.max(11, Math.round(size * 0.75));
  const count = (url: string, n: number) => h("span", { style: { display: "flex", "align-items": "center", gap: "1px" } }, icon(url, small), String(n));
  const lines: HTMLElement[] = box.items.map((item) => icon(iconUrl(item)));
  if (box.homes) lines.push(h("span", { style: { display: "flex", gap: "4px", "font-size": `${small}px` } }, count(iconUrl("ui_worker"), box.homes.lived), count(BED, box.homes.free)));
  if (box.need.length) {
    lines.push(h("span", { style: { display: "flex", gap: "1px", padding: "1px", background: "#ffc37a", border: "1px dashed #a8480a", "border-radius": "3px" } }, ...box.need.map((item) => icon(iconUrl(item), small))));
  }
  el.replaceChildren(...lines);
}

/** Icon and number, aligned; over 8 lines, two columns. Rebuilt and measured only when the lines change. */
function fillList(el: HTMLElement, rows: StoreRow[]): void {
  const key = rows.map((r) => `${r.item}:${r.text}:${r.dim}`).join("|");
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.style.gridTemplateRows = `repeat(${rows.length > 8 ? Math.ceil(rows.length / 2) : rows.length}, auto)`;
  el.replaceChildren(...rows.map((r) =>
    h("span", { style: { display: "flex", "align-items": "center", "justify-content": "space-between", gap: "4px", opacity: r.dim ? "0.5" : "1" } },
      h("i", { style: { width: "14px", height: "14px", background: r.item === null ? "none" : `url("${iconUrl(r.item).replaceAll('"', "%22")}") center / contain no-repeat` } }),
      r.text)
  ));
  el.dataset.w = String(el.offsetWidth), el.dataset.h = String(el.offsetHeight);
}

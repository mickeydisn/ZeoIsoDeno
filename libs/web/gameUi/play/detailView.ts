/// <reference lib="dom" />
/**
 * The detail view. Alt held: over each building, the picture of what it is set to (the sorting arm, the reserve) or what it makes. Iso game 2, Alt goes
 * round three views: nothing; over the storages the list of what they keep (dark); on the others what they make and who works at it,
 * the beds taken and the carriers (parchment).
 * It also makes a building blink (settings pasted).
 */
import { type Crew, WORKER_STATES, type WorkerState } from "@iso-engine/game/crewShown.ts";
import { growMissing } from "@iso-engine/game/growing.ts";
import { type Evolution, evolutionOf, type RecipeBox, recipeBoxes, shownOver, storeLists, type StoreRow, storeShown } from "@iso-engine/game/shownResources.ts";
import { buildOf } from "@iso-engine/game/rules.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { iconUrl } from "../../itemIcons.ts";
import { detailMode } from "../settings.ts";
import type { LandPlace, Pinned } from "./scene.ts";

/** Where a building's picture goes on the screen, in pixels of the page; null behind the camera. `size`: side of the icon, for a page that fits it to the building. */
export type ScreenOf = (p: Placed) => { x: number; y: number; size?: number } | null;

const MAX = 80;
/** The same where the boxes go with the land: all of them are kept, on the screen or not, so none moves another by coming in. */
const MAX_PINNED = 400;
/** The evolution of the buildings is worked out again after this many milliseconds. */
const EVOLUTION_MS = 300;
/** A bed (there is no such picture among the items). */
const BED = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#5a3d1c" d="M2 5h2v9h18v6h-2v-2H4v2H2z"/><path fill="#8a6a3a" d="M10 8h10a2 2 0 0 1 2 2v3H10z"/><circle fill="#8a6a3a" cx="7" cy="10.5" r="2.5"/></svg>')}`;

const svg = (body: string, box = "0 0 24 24") => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`)}`;
const HOUSE_SHAPE = "M12 3 2 12h3v9h14v-9h3z";
const ARROW_SHAPE = "M12 3 3 13h5v8h8v-8h5z";
/** The signs of the evolution line. The shape tells them apart, not only the colour. */
const SIGN = {
  /** A piece can be added: a full house with a plus, white on green. */
  add: svg(`<path fill="#fff" d="${HOUSE_SHAPE}"/><path stroke="#2f7a14" stroke-width="2.6" d="M12 10v8M8 14h8"/>`),
  /** No piece to add now: a hollow house. */
  house: svg(`<path fill="none" stroke="#7c6a4a" stroke-width="2.2" stroke-linejoin="round" d="${HOUSE_SHAPE}"/>`),
  ready: svg(`<path fill="#2f7a14" d="${ARROW_SHAPE}"/>`),
  lacking: svg(`<path fill="none" stroke="#a85800" stroke-width="2.4" stroke-linejoin="round" d="${ARROW_SHAPE}"/>`),
  busy: svg('<path fill="none" stroke="#5a3d1c" stroke-width="2.2" stroke-linejoin="round" d="M6 3h12M6 21h12M7 3v3l5 6-5 6v3M17 3v3l-5 6 5 6v3"/><path fill="#5a3d1c" d="M9 20l3-4 3 4z"/>'),
};

/** The dot of a worker, strong enough on the parchment; a free place is hollow. */
const DOT: Record<WorkerState, string> = { work: "#3f8a22", walk: "#2766b8", wait: "#e08a12", stuck: "#c4261d", rest: "#8d887c", empty: "transparent" };
/** Above this many places, one dot for each state with its number. */
const DOTS = 8;

/** Boxes about to cover one another are moved up, the lowest first; each was measured (`data-w`, `data-h`). */
function settle(seen: { el: HTMLElement; x: number; bottom: number }[]): void {
  const taken: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const { el, x, bottom: from } of [...seen].sort((a, b) => b.bottom - a.bottom || a.x - b.x)) {
    const w = Number(el.dataset.w), tall = Number(el.dataset.h), left = x - w / 2, right = left + w;
    let bottom = from;
    for (let hit; (hit = taken.find((t) => left < t.right && right > t.left && bottom > t.top && bottom - tall < t.bottom));) bottom = hit.top - 2;
    taken.push({ left, right, top: bottom - tall, bottom });
    el.style.left = `${left}px`, el.style.top = `${bottom - tall}px`;
  }
}

export class DetailView {
  readonly root = h("div", { style: { position: "fixed", inset: "0", "pointer-events": "none", "z-index": "3" } });
  private icons: HTMLElement[] = [];
  private boxes: HTMLElement[] = [];
  private lists: HTMLElement[] = [];
  private rings: { id: number; el: HTMLElement; left: number }[] = [];
  on = false;
  /** Where the land was when the boxes were laid (from its origin); they are shown where its picture is. */
  private laid: LandPlace | null = null;
  private pinned: Pinned | null = null;
  private evolution: { at: number; of: GameState; map: Map<number, Evolution> } | null = null;

  constructor() {
    this.root.className = "jeu-detail";
  }

  /** Moves all that is laid as one piece onto the picture of the land. */
  private stick = (): void => {
    if (!this.laid || !this.pinned) return;
    const at = this.pinned.picture();
    this.root.style.transformOrigin = "0 0";
    this.root.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.zoom / this.laid.zoom})`;
  };

  blink(id: number): void {
    const el = h("div", { class: "jeu-pasted", style: { position: "absolute", width: "56px", height: "56px", margin: "-28px 0 0 -28px", border: "4px solid #ffd36b", "border-radius": "50%", "box-shadow": "0 0 14px #ffd36b" } });
    this.root.append(el);
    el.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 400, iterations: 4 });
    this.rings.push({ id, el, left: 1.6 });
  }

  /** The lists over the storages, moved up where they would cover one another; returns how many are shown. */
  private showLists(s: GameState, rules: Rules, screen: ScreenOf): number {
    const seen: { el: HTMLElement; x: number; bottom: number }[] = [];
    for (const { p, cells, rows } of storeLists(rules, s.placed)) {
      if (seen.length >= this.max) break;
      // a building with parts: no picture is the whole of it, so the middle of its tiles
      const at = screen(cells === p.cells ? p : { ...p, id: -1, cells });
      if (!at || !this.seen(at)) continue;
      const el = this.lists[seen.length] ??= this.root.appendChild(h("div", { class: "jeu-reserve", style: { position: "absolute", display: "grid", "grid-auto-flow": "column", gap: "1px 7px", padding: "2px 4px", background: "rgba(20, 20, 20, 0.72)", "border-radius": "5px", color: "#fff", font: "bold 11px/14px sans-serif", "white-space": "nowrap", "font-variant-numeric": "tabular-nums" } }));
      el.style.display = "grid";
      fillList(el, rows);
      seen.push({ el, x: at.x, bottom: at.y });
    }
    settle(seen);
    return seen.length;
  }

  private get max(): number {
    return this.laid ? MAX_PINNED : MAX;
  }
  private seen(at: { x: number; y: number }): boolean {
    return !!this.laid || at.x >= 0 && at.y >= 0 && at.x <= innerWidth && at.y <= innerHeight;
  }

  /** `pinned`: a flat view; the places are then counted from the land's origin, the same wherever the camera is. */
  update(dt: number, s: GameState, rules: Rules, inWindow: ScreenOf, pinned?: Pinned): void {
    if (pinned && this.pinned !== pinned) this.pinned = pinned, pinned.onPicture = this.stick;
    const from = this.laid = pinned?.camera() ?? null;
    // to an eighth of a px: the tiny errors of the sums would swap two boxes at the same height
    const near = (v: number) => Math.round(v * 8 + 0.01) / 8;
    const screen: ScreenOf = from ? (p) => {
      const at = inWindow(p);
      return at && { ...at, x: near(at.x - from.x), y: near(at.y - from.y) };
    } : inWindow;
    let n = 0, b = 0, l = 0;
    if (this.on && detailMode.stays && detailMode.mode === "recipes") {
      const seen: { el: HTMLElement; x: number; bottom: number }[] = [];
      const now = performance.now();
      if (!this.evolution || this.evolution.of !== s || now - this.evolution.at >= EVOLUTION_MS) this.evolution = { at: now, of: s, map: evolutionOf(rules, s) };
      for (const box of recipeBoxes(rules, s, this.evolution.map)) {
        if (b >= this.max) break;
        const at = screen(box.p);
        if (!at || !this.seen(at)) continue;
        const el = this.boxes[b++] ??= this.root.appendChild(h("div", { class: "jeu-recette", style: { position: "absolute", display: "grid", "grid-template-columns": "repeat(3, auto)", "align-items": "center", gap: "2px 5px", padding: "3px 5px", "font-variant-numeric": "tabular-nums", background: "#efe0bb", border: "1px solid #8a6a3a", "border-radius": "5px", color: "#3a2a14", "font-weight": "bold", "white-space": "nowrap", "line-height": "1" } }));
        el.style.display = "grid";
        fill(el, box, Math.max(14, Math.round((at.size ?? 34) * 0.6)));
        // centred on the building, unless moved up
        seen.push({ el, x: at.x, bottom: at.y + Number(el.dataset.h) / 2 });
      }
      settle(seen);
    } else if (this.on) {
      if (detailMode.stays) l = this.showLists(s, rules, screen);
      for (const p of s.placed) {
        const set = detailMode.stays ? null : shownOver(rules, p);
        // an order of growth: what is still to bring, as for a site
        const need = !detailMode.stays && p.grow?.order ? growMissing(rules, p, p.input).slice(0, 2).map((x) => x.id) : [];
        // the other storages have their list; the sorting arm keeps its icon
        const items = need.length ? need : detailMode.stays ? (buildOf(rules, p.build)?.arm ? storeShown(rules, p) : []) : set ? [set] : [];
        const at = items.length && n + items.length <= this.max ? screen(p) : null;
        if (!at || !this.seen(at)) continue;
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
    this.stick();
  }
}

/** The lines of a box: its evolution on top, then the products and their workers, the carriers, the beds, then what a growth waits for. Rebuilt only when they change. */
function fill(el: HTMLElement, box: RecipeBox, size: number): void {
  const said = (c: Crew | null) => c && `${c.here}/${c.places}${c.off ? "-" : ""}${c.dots}`;
  const e = box.evo, evolved = e ? `${e.slots?.done},${e.slots?.ordered},${e.slots?.max},${e.slots?.open},${e.rise},${e.busy}` : "";
  const key = `${size}|${evolved}|${box.lines.map((l) => `${l.items}:${said(l.crew)}`).join(";")}|${said(box.carriers)}|${box.homes?.lived},${box.homes?.beds}|${box.need}`;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const icon = (url: string, side = size) => h("i", { style: { display: "block", width: `${side}px`, height: `${side}px`, background: `url("${url.replaceAll('"', "%22")}") center / contain no-repeat` } });
  const small = Math.max(11, Math.round(size * 0.75));
  const row = (style: Record<string, string>, ...children: (HTMLElement | string)[]) => h("span", { style: { display: "flex", "align-items": "center", gap: "2px", ...style } }, ...children);
  const dot = (state: WorkerState) => h("i", { style: { display: "block", width: "7px", height: "7px", "border-radius": "50%", border: "1px solid #3a2a14", background: DOT[state] } });
  // three columns, the same for every line of the box: the pictures, the number, the dots
  const cells = (icons: HTMLElement[], text = "", dots: HTMLElement[] = [], opacity = "1", color = "inherit") => [
    row({ gap: "1px", opacity }, ...icons),
    h("span", { style: { "text-align": "right", "font-size": `${small}px`, opacity, color } }, text),
    row({ gap: "1px", "font-size": `${small}px`, opacity }, ...dots),
  ];
  const crew = (icons: HTMLElement[], c: Crew | null) => {
    if (!c) return cells(icons);
    const dots = c.dots.length > DOTS
      ? WORKER_STATES.flatMap((state) => {
        const n = c.dots.filter((d) => d === state).length;
        return n ? [row({ gap: "1px" }, `${n}×`, dot(state))] : [];
      })
      : c.dots.map(dot);
    return cells(icons, `${c.here} / ${c.places}`, dots, c.off ? "0.45" : "1", c.here ? "inherit" : "#a8261c");
  };
  const lines = box.lines.flatMap((l) => crew(l.items.map((item) => icon(iconUrl(item))), l.crew));
  if (box.carriers) lines.push(...crew([icon(iconUrl("crate"))], box.carriers));
  if (box.homes) lines.push(...cells([icon(BED)], `${box.homes.lived} / ${box.homes.beds}`));
  if (box.need.length) {
    lines.push(row({ gap: "1px", padding: "1px", background: "#ffc37a", border: "1px dashed #a8480a", "border-radius": "3px", "grid-column": "1 / -1", "justify-self": "center" }, ...box.need.map((item) => icon(iconUrl(item), small))));
  }
  // a single building with only an order waiting has its sign; nothing to say, no line
  if (e && (e.slots || e.rise || e.busy)) {
    const top: HTMLElement[] = [], sign = (url: string) => icon(url, small + 1);
    if (e.slots) {
      const { done, ordered, max, open } = e.slots;
      const said = h("span", {}, `${done}${ordered ? ` + ${ordered}` : ""} / ${max}`);
      top.push(row({ gap: "3px", ...(open ? { background: "#2f7a14", color: "#fff", "border-radius": "3px", padding: "1px 4px" } : { color: "#7c6a4a" }) }, sign(open ? SIGN.add : SIGN.house), said));
    }
    if (e.busy) top.push(sign(SIGN.busy));
    if (e.rise) top.push(sign(SIGN[e.rise]));
    const rule: Record<string, string> = lines.length ? { "border-bottom": "1px solid #b59a66", "padding-bottom": "3px", "margin-bottom": "1px", "align-self": "stretch" } : {};
    lines.unshift(row({ gap: "5px", "justify-content": "center", "grid-column": "1 / -1", "font-size": `${small}px`, ...rule }, ...top));
  }
  el.replaceChildren(...lines);
  el.dataset.w = String(el.offsetWidth), el.dataset.h = String(el.offsetHeight);
}

/** Icon and number, aligned, or the line of an age over its items; over 8 lines, two columns. Rebuilt and measured only when the lines change. */
function fillList(el: HTMLElement, rows: StoreRow[]): void {
  const key = rows.map((r) => `${r.item}:${r.text}:${r.dim}:${r.held?.map((x) => `${x.item}=${x.n}`)}:${r.more}`).join("|");
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  // by age: one column, each item under its age
  const ages = rows.some((r) => r.held);
  el.style.gridTemplateRows = `repeat(${rows.length > 8 && !ages ? Math.ceil(rows.length / 2) : rows.length}, auto)`;
  const icon = (item: string | null) => h("i", { style: { width: "14px", height: "14px", background: item === null ? "none" : `url("${iconUrl(item).replaceAll('"', "%22")}") center / contain no-repeat` } });
  const span = (style: Record<string, string>, ...children: (HTMLElement | string)[]) => h("span", { style: { display: "flex", "align-items": "center", gap: "4px", ...style } }, ...children);
  el.replaceChildren(...rows.map((r) => {
    const opacity = r.dim ? "0.5" : "1";
    if (!r.held) return span({ "justify-content": "space-between", opacity }, icon(r.item), r.text);
    const held = r.held.map((x) => span({ "justify-content": "space-between", "padding-left": "6px" }, icon(x.item), String(x.n)));
    if (r.more) held.push(span({ "justify-content": "flex-end" }, `+${r.more}`));
    return h("span", { style: { display: "flex", "flex-direction": "column", gap: "1px", opacity } }, span({ "white-space": "pre" }, r.text), ...held);
  }));
  el.dataset.w = String(el.offsetWidth), el.dataset.h = String(el.offsetHeight);
}

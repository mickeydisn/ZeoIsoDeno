/// <reference lib="dom" />
/**
 * The limit of one product, set in a small panel by its gauge: the number with its limit (parts/stepper.ts). It stands
 * outside the tab, so the game drawing again leaves what is being typed. One at a time; A click outside or a second
 * click on the gauge shuts it and keeps what was typed; Escape shuts it and drops it.
 */
import { limitSet, productLimits } from "@iso-engine/game/goods/limits.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { amount, drop, flush, tens } from "../parts/stepper.ts";

export interface PopTarget {
  /** The building or part (unused with `own`), and the product. */
  id: number;
  item: string;
  /** The button it opens by, and the tab it stands in: once the button is gone, so is the panel. */
  anchor: HTMLElement;
  within: HTMLElement;
  s: GameState;
  rules: Rules;
  on: HudHandlers;
  redraw(): void;
  /**
   * A limit that is not the one of a building (an exchange with an outpost): "Auto" instead of "no limit"; `null` is
   * automatic, and `value` is then what it comes to.
   */
  own?: { name: string; limit: number | null; value: number; said: string; set(n: number | null): void };
}

export class LimitPopover {
  private static open: LimitPopover | null = null;
  private box: HTMLElement | null = null;
  private target: PopTarget | null = null;
  private control!: HTMLElement;
  private drawn = "";

  /** `host`: where the panel is put, outside what is drawn again. */
  constructor(private host: HTMLElement) {}

  /** A second click on the same button shuts it. */
  show(t: PopTarget): void {
    const same = LimitPopover.open === this && this.target?.anchor === t.anchor;
    LimitPopover.open?.close();
    if (same) return;
    LimitPopover.open = this;
    this.target = t;
    this.drawn = "";
    const name = nameOf(t.rules, t.item);
    this.control = h("div", {});
    this.box = h("div", { class: "bw-pop ui-box ui-stack", attrs: { role: "dialog", "aria-label": `Limite de ${name.toLowerCase()}` } },
      h("b", {}, name), this.control,
      h("small", {}, t.own?.said ?? "Compte toutes les réserves reliées"),
      t.own ? null : h("small", {}, `${keyName("copier")} : copier les réglages · ${keyName("coller")} : les coller`));
    this.host.append(this.box);
    for (const [type, f] of this.listeners) globalThis.addEventListener(type, f, true);
    this.fill();
    this.place();
  }

  /** After the window was drawn again: what changed is written, the field is left as it is. */
  update(s: GameState): void {
    const t = this.target;
    if (!t) return;
    t.s = s;
    if (!t.within.contains(t.anchor) || !t.own && !s.placed.some((p) => p.id === t.id)) return this.close();
    this.fill();
    this.place();
  }

  close(): void {
    if (!this.box) return;
    // what was typed and not yet sent
    flush(this.key());
    // sending it drew the window again, which may have shut the panel
    if (!this.box) return;
    for (const [type, f] of this.listeners) globalThis.removeEventListener(type, f, true);
    const box = this.box;
    this.box = this.target = null;
    box.remove ? box.remove() : this.host.removeChild(box);
    if (LimitPopover.open === this) LimitPopover.open = null;
  }

  private listeners: [string, (e: Event) => void][] = [
    // Escape shuts the panel, not the window under it
    ["keydown", (e) => {
      if ((e as KeyboardEvent).key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      drop(this.key());
      this.close();
    }],
    ["pointerdown", (e) => {
      const at = e.target as Node;
      if (this.box?.contains(at) || this.target?.anchor.contains(at)) return;
      this.close();
    }],
    ["scroll", () => this.place()],
    ["resize", () => this.place()],
  ];

  private key(): string {
    const t = this.target!;
    return t.own ? `deal:${t.anchor.dataset.deal}` : `limit:${t.id}:${t.item}`;
  }

  private product() {
    const t = this.target!, p = t.s.placed.find((q) => q.id === t.id)!;
    return { p, limit: productLimits(t.s, t.rules, p, undefined, true).find((l) => l.item === t.item)?.limit ?? null };
  }

  private set(n: number | null): void {
    const t = this.target!;
    if (t.own) {
      if (n !== t.own.limit) t.own.set(n);
      // what "automatic" comes to is known by the next drawing only
      if (n === null) this.close();
      else t.own.limit = t.own.value = n;
      t.redraw();
      if (this.target) this.fill();
      return;
    }
    const { p, limit } = this.product();
    if (n !== limit) t.on.act({ type: "configure", id: p.id, set: limitSet(t.rules, p, t.item, n) });
    t.redraw();
    if (this.target) this.fill();
  }

  /** Made again only when the limit changed: what is being typed stays. */
  private fill(): void {
    const t = this.target!, own = t.own, limit = own ? own.limit : this.product().limit;
    const value = own ? own.value : limit, key = JSON.stringify([limit, value]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.control.replaceChildren(amount({
      key: this.key(), name: own?.name ?? "Au plus", value,
      step: (n, way) => tens(n, way, 1),
      none: own ? { label: "Auto", title: "Automatique", on: limit === null } : { label: "Sans limite", title: "Sans limite" },
      data: (way) => ({ limit: way }),
      send: (n) => this.set(n),
    }));
  }

  /** Under its button or over it, else beside it: never on it. */
  private place(): void {
    const box = this.box, anchor = this.target?.anchor;
    if (!box?.getBoundingClientRect || !anchor?.getBoundingClientRect) return;
    const a = anchor.getBoundingClientRect(), view = globalThis.visualViewport, wide = view?.width ?? globalThis.innerWidth, high = view?.height ?? globalThis.innerHeight;
    const w = box.offsetWidth, tall = box.offsetHeight;
    let left = Math.max(8, Math.min(a.right - w, wide - w - 8)), top = a.bottom + 4;
    if (top + tall > high - 4) top = a.top - tall - 4;
    if (top < 4) {
      top = Math.max(4, Math.min(a.top, high - tall - 4));
      left = a.left - w - 4 >= 8 ? a.left - w - 4 : a.right + 4;
    }
    box.style.left = `${left}px`, box.style.top = `${top}px`;
  }
}

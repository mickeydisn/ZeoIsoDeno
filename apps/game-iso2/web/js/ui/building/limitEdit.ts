/// <reference lib="dom" />
/**
 * The limit of one product, set in a small panel by its gauge: the usual numbers, "no limit", or a typed one; with it,
 * what can be taken or added. It stands outside the tab, so the game drawing again leaves what is being typed. One at a
 * time; Escape, a click outside or a choice shuts it.
 */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { limitSet, productLimits } from "@iso-engine/game/goods/limits.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules/lookup.ts";
import { STORE_STACK } from "@iso-engine/game/goods/stacks.ts";
import { tableBuilds } from "@iso-engine/game/work/tableWork.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { readLimit } from "../quarter/growOrder.ts";

export const STEPS = [10, 20, STORE_STACK, 100, 200, 500];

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
  /** A limit that is not the one of a building (an exchange with an outpost): "Auto" instead of "no limit"; `null` is automatic. */
  own?: { limit: number | null; said: string; set(n: number | null): void };
}

const small = (text: string, data: Record<string, string>, press: () => void) => button({ text, mini: true, data, press });

export class LimitPopover {
  private static open: LimitPopover | null = null;
  private box: HTMLElement | null = null;
  private target: PopTarget | null = null;
  private input!: HTMLInputElement;
  private steps!: HTMLElement;
  private more!: HTMLElement;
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
    this.input = h("input", { class: "ui-field", type: "number", min: "1", step: "1", placeholder: "…", attrs: { "aria-label": `Autre limite de ${name.toLowerCase()}`, inputmode: "numeric", enterkeyhint: "done" } });
    // the keys of the game hear nothing while it is typed
    this.input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") e.preventDefault(), this.close();
      else if (e.key === "Enter") e.preventDefault(), this.typed();
    });
    this.input.addEventListener("change", () => this.typed());
    this.steps = h("div", { class: "bw-steps" });
    this.more = h("div", { class: "ui-stack" });
    this.box = h("div", { class: "bw-pop ui-box ui-stack", attrs: { role: "dialog", "aria-label": `Limite de ${name.toLowerCase()}` } },
      h("b", {}, name), this.steps, this.more,
      h("small", {}, t.own?.said ?? "Compte toutes les réserves reliées"),
      t.own ? null : h("small", {}, `${keyName("copier")} : copier les réglages · ${keyName("coller")} : les coller`));
    this.host.append(this.box);
    for (const [type, f] of this.listeners) globalThis.addEventListener(type, f, true);
    this.fill();
    const now = this.limit();
    this.input.value = now !== null && !STEPS.includes(now) ? String(now) : "";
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
      this.close();
    }],
    ["pointerdown", (e) => {
      const at = e.target as Node;
      if (this.box?.contains(at) || this.target?.anchor.contains(at)) return;
      // leaving the field sets what was typed
      this.typed();
      this.close();
    }],
    ["scroll", () => this.place()],
    ["resize", () => this.place()],
  ];

  private product() {
    const t = this.target!, p = t.s.placed.find((q) => q.id === t.id)!;
    return { p, limit: productLimits(t.s, t.rules, p, undefined, true).find((l) => l.item === t.item)?.limit ?? null };
  }

  private limit(): number | null {
    const own = this.target!.own;
    return own ? own.limit : this.product().limit;
  }

  private set(n: number | null): void {
    const t = this.target;
    if (!t) return;
    if (t.own) {
      const same = n === t.own.limit;
      this.close();
      if (!same) t.own.set(n);
      return t.redraw();
    }
    const { p, limit } = this.product();
    this.close();
    if (n !== limit) t.on.act({ type: "configure", id: p.id, set: limitSet(t.rules, p, t.item, n) });
    t.redraw();
  }

  /** What was typed, if it is a limit and not the one there already. */
  private typed(): void {
    const n = this.target ? readLimit(this.input.value) : null;
    if (n !== null && n !== this.limit()) this.set(n);
  }

  private fill(): void {
    if (this.target!.own) return this.fillSteps(this.target!.own.limit, "Auto", []);
    const t = this.target!, { p, limit } = this.product(), def = buildOf(t.rules, p.build)!;
    const w = def.tableOf ? tableBuilds(t.rules, p).find((b) => b.workshop!.out[0].id === t.item)?.workshop : def.workshop;
    const outs = [t.item, ...(w && w.byCap !== undefined ? w.out.slice(1).map((o) => o.id) : [])];
    const held = p.store.filter((x) => x.n > 0 && outs.includes(x.id)), aux = w?.aux, bag = aux ? count(t.s.inventory, aux.item) : 0;
    const key = JSON.stringify([limit, held, bag]);
    if (key === this.drawn) return;
    this.drawn = key;
    const after = (run: () => void) => () => {
      run();
      t.redraw();
    };
    this.fillSteps(limit, "∞", [
      ...held.map((x) => small(`Prendre ${x.n} : ${nameOf(t.rules, x.id).toLowerCase()}`, { empty: x.id }, after(() => t.on.take(p.id, x.id, x.n)))),
      ...(aux && bag ? [small(`Ajouter : ${nameOf(t.rules, aux.item).toLowerCase()} (économise 1 ${nameOf(t.rules, aux.saves).toLowerCase()})`, { pour: aux.item }, after(() => t.on.deposit(p.id, aux.item, bag)))] : []),
    ]);
  }

  /** The usual numbers, the one without a number (`none`: no limit, or automatic), then what `more` gives. */
  private fillSteps(limit: number | null, none: string, more: HTMLElement[]): void {
    const own = this.target!.own;
    if (own) {
      const key = JSON.stringify([limit]);
      if (key === this.drawn) return;
      this.drawn = key;
    }
    const step = (n: number | null) => {
      const free = n === null && !own;
      return button({
        text: n === null ? none : String(n), mini: true, on: n === limit, data: { step: String(n ?? "") },
        title: free ? "Sans limite" : undefined, attrs: free ? { "aria-label": "Sans limite" } : undefined, press: () => this.set(n),
      });
    };
    // the field stays where it is: only the buttons before it are made again
    for (const c of [...this.steps.childNodes]) if (c !== this.input) this.steps.removeChild(c);
    if (!this.steps.childNodes.length) this.steps.append(this.input);
    for (const b of [...STEPS, null].map(step)) this.steps.insertBefore(b, this.input);
    this.more.replaceChildren(...more);
  }

  /** Under its button, or over it when the screen ends there. */
  private place(): void {
    const box = this.box, anchor = this.target?.anchor;
    if (!box?.getBoundingClientRect || !anchor?.getBoundingClientRect) return;
    const a = anchor.getBoundingClientRect(), view = globalThis.visualViewport, wide = view?.width ?? globalThis.innerWidth, high = view?.height ?? globalThis.innerHeight;
    const w = box.offsetWidth, tall = box.offsetHeight;
    const left = Math.max(8, Math.min(a.right - w, wide - w - 8));
    const under = a.bottom + 4, top = under + tall <= high - 4 ? under : Math.max(4, Math.min(a.top - tall - 4, high - tall - 4));
    box.style.left = `${left}px`, box.style.top = `${top}px`;
  }
}

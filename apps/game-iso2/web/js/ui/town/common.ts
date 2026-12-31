/** What the tabs of the window "Ville" share: what the window gives them, and writing only what changed. */
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import type { Fixer, Repair } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import type { Say } from "./model.ts";

/** What the screen gives to the window besides what every window has. */
export interface TownHooks {
  say: Say;
  fixer: Fixer;
  /** The game's actions. */
  act?(action: Action): void;
  /** Pins a good on the screen. */
  pin(item: string, name: string): void;
  open(what: "bag" | "quest"): void;
  /** Takes the town totem in hand, to set it elsewhere. */
  move(id: number): void;
  /** Takes the town totem down (confirmed). */
  remove(id: number): void;
  /** The other windows of the town. */
  others(): { id: string; label: string; go(): void }[];
  close(): void;
  /** "Envoyer du monde" to these posts. */
  send(ids: number[]): void;
}

/** The window as its tabs see it. */
export interface Town {
  hooks: TownHooks;
  host(): WindowHost;
  again(): void;
  show(tab: string): void;
  /** Is this tab there? */
  has(tab: string): boolean;
  build(id: string): void;
  lookAt(id: number): void;
  repair(r: Repair): void;
}

export const num = (n: number): string => String(n).replace(".", ",");
export const signed = (n: number): string => n > 0 ? `+${num(n)}` : n < 0 ? `\u2212${num(-n)}` : "0";
export const free = (s: GameState): number => s.citizens.filter((z) => z.job === null).length;
export const itemName = (rules: Rules, id: string): string => rules.items.find((i) => i.id === id)?.name ?? id;

/** Writes a text only when it changed. */
export const write = (e: HTMLElement, text: string): void => {
  if (e.textContent !== text) e.textContent = text;
};
export const dress = (e: HTMLElement, cls: string): void => {
  if (e.className !== cls) e.className = cls;
};
/** Puts these children, only when they are not already the ones there; the button that had the focus keeps it. */
export function fill(el: HTMLElement, list: HTMLElement[]): void {
  if (el.children.length === list.length && list.every((e, i) => el.children[i] === e)) return;
  const active = globalThis.document.activeElement as HTMLElement | null, k = active && el.contains(active) ? active.dataset.k : undefined;
  const top = el.scrollTop;
  el.replaceChildren(...list);
  el.scrollTop = top;
  if (k) el.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}

export class Keeper {
  private keys = new WeakMap<HTMLElement, string>();

  forget(el: HTMLElement): void {
    this.keys.delete(el);
  }

  /** Draws `build()` in `el` again only when `key` changed (no key: compares the elements). */
  part(el: HTMLElement, key: unknown, build: () => (HTMLElement | null)[]): void {
    if (key !== undefined) {
      const next = JSON.stringify(key);
      if (this.keys.get(el) === next) return;
      this.keys.set(el, next);
    }
    fill(el, build().filter((x): x is HTMLElement => !!x));
  }
}

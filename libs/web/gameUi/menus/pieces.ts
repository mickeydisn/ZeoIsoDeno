/// <reference lib="dom" />
/** What the screens around the game share, made of the kit: the window that stands in the middle, its questions and its settings. */
import { h } from "../../dom.ts";
import { button, type ButtonOptions, type Choice, choices, closeButton, cls, note, row, say, title, toggle } from "../kit/pieces.ts";
import { pixelText } from "../kit/pixelText.ts";

export const head = (text: string, close?: () => void): HTMLElement =>
  h("header", { class: "ui-head" }, pixelText(text), h("div", { class: "said" }), close ? closeButton(close) : null);
export const body = (...list: (Node | null | undefined | false)[]): HTMLElement => h("div", { class: "body ui-scroll" }, ...list);
export const foot = (...list: (Node | null)[]): HTMLElement => h("footer", { class: "ui-foot" }, ...list);
export const sheet = (kind: string, ...list: (Node | null)[]): HTMLElement => h("section", { class: cls("sheet ui-box", kind) }, ...list);

/** A button as wide as its column. */
export const wide = (text: string, press: () => void, kind?: ButtonOptions["kind"], data?: Record<string, string>): HTMLButtonElement =>
  button({ text, press, kind, data, wide: true });

/** A question, what goes with it, the answers. The green one (`go`) is the safe one. */
export const question = (ask: string, more: string[], ...answers: HTMLElement[]): HTMLElement[] =>
  [title(ask), ...more.filter(Boolean).map((t) => note(t)), row(...answers)];

/** One setting: its name and what it does on the left, its control on the right. */
export function setting(name: string | Node, under: string | HTMLElement, ...controls: Node[]): HTMLElement {
  const small = typeof under === "string" ? (under ? h("small", {}, under) : null) : under;
  return say([h("b", {}, name), ...(small ? [small] : [])], "", { actions: controls });
}

export function setSwitch(b: HTMLElement, on: boolean): void {
  b.setAttribute("aria-checked", String(on));
  b.classList.toggle("on", on);
}

/** The kit's toggle, which turns by itself. */
export function switcher(label: string, on: boolean, press: (on: boolean) => void, data?: Record<string, string>): HTMLButtonElement {
  const b: HTMLButtonElement = toggle(on, label, () => {
    const next = b.getAttribute("aria-checked") !== "true";
    press(next);
    setSwitch(b, next);
  }, data);
  return b;
}

/** A few choices that light what was picked. */
export function segment<T extends string>(label: string, list: () => Choice<T>[], now: () => T | null, pick: (id: T) => void, mark?: string): { el: HTMLElement; draw(): void } {
  const el = h("div", { attrs: { role: "group", "aria-label": label } });
  const draw = () => el.replaceChildren(choices(list(), now(), (id) => {
    pick(id);
    draw();
    el.querySelector<HTMLElement>(".on")?.focus({ preventScroll: true });
  }, mark));
  draw();
  return { el, draw };
}

/// <reference lib="dom" />
/** The small pieces the research screens are made of: pictures, squares, badges, buttons, bars. */
import { h } from "../../dom.ts";
import { type Brings, bringsName } from "./kinds.ts";
import type { Kind } from "./status.ts";

export const pic = (url: string, cls = ""): HTMLElement => h("i", { class: `sv-pic ${cls}`, style: { "background-image": `url("${url}")` } });

/** The sign of what a research brings: told by its shape, the colours being those of the state. */
export const sign = (k: Brings): HTMLElement => h("i", { class: `sv-sign sv-sign-${k}`, title: bringsName(k) });

export type Mark = Kind | "lock";

/** The corner mark of a square: known, startable, running, its place in the line, else a lock. */
export function badge(kind: Kind, line?: number): HTMLElement {
  const [cls, text] = kind === "known" ? ["ok", "✓"] : kind === "possible" ? ["go", "▶"] : kind === "running" ? ["run", "…"] : kind === "line" ? ["run", String(line)] : ["lock", ""];
  return h("em", { class: `sv-badge sv-${cls}` }, text);
}

export interface Square {
  url: string;
  text?: string;
  title: string;
  cls?: string;
  mark?: HTMLElement;
  data?: Record<string, string>;
  onclick?: () => void;
}

/** A square of a good, a research or a piece: a button when a click does something. */
export function square(q: Square): HTMLElement {
  const props = { class: `sv-sq ${q.cls ?? ""}`, title: q.title, attrs: { "aria-label": q.title }, dataset: q.data ?? {} };
  const inside = [pic(q.url), q.text === undefined ? null : h("b", {}, q.text), q.mark ?? null];
  return q.onclick ? h("button", { ...props, type: "button", onclick: q.onclick }, ...inside) : h("span", props, ...inside);
}

export const squares = (...list: HTMLElement[]): HTMLElement => h("div", { class: "sv-sqs" }, ...list);

export function button(text: string, on: () => void, cls = "", data: Record<string, string> = {}, disabled = false): HTMLButtonElement {
  return h("button", { type: "button", class: `sv-btn ${cls}`, dataset: data, disabled, onclick: on }, text);
}

export const bar = (share: number, cls = ""): HTMLElement =>
  h("span", { class: `sv-bar ${cls}` }, h("i", { style: { width: `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%` } }));

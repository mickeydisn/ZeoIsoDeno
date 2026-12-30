/// <reference lib="dom" />
/** Small DOM helpers shared by the apps web apps. */

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

/** Escapes text for use inside HTML content or attribute values. */
export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type Child = Node | string | number | null | undefined | false;

export interface Props {
  class?: string;
  dataset?: Record<string, string>;
  /** Plain attributes (aria-*, title, ...). */
  attrs?: Record<string, string>;
  /** Inline styles; `--name` custom properties included. */
  style?: Record<string, string>;
  [prop: string]: unknown;
}

/**
 * Creates an element: `h("button", { class: "btn", type: "button" }, "Save")`.
 * Other props are assigned as element properties (value, draggable, ...).
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined) continue;
    if (key === "class") el.className = String(value);
    else if (key === "dataset") Object.assign(el.dataset, value);
    else if (key === "attrs") {
      for (const [name, v] of Object.entries(value as Record<string, string>)) el.setAttribute(name, v);
    } else if (key === "style") {
      for (const [name, v] of Object.entries(value as Record<string, string>)) el.style.setProperty(name, v);
    } else Reflect.set(el, key, value);
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(typeof child === "number" ? String(child) : child);
  }
  return el;
}

/** Form control under a delegated event (inputs and selects share value). */
export type FormEl = HTMLInputElement;

export type DelegateHandler = (el: FormEl, ev: Event) => void;

/**
 * Delegated listener: runs the handler of the first selector matching the
 * event target (or one of its ancestors inside `root`). Bound once, so it
 * survives `innerHTML` re-renders.
 */
export function delegate(
  root: HTMLElement,
  type: "click" | "input" | "change",
  handlers: Record<string, DelegateHandler>,
): void {
  root.addEventListener(type, (ev) => {
    const target = ev.target as Element | null;
    if (!target) return;
    for (const [selector, handler] of Object.entries(handlers)) {
      const el = target.closest(selector);
      if (el && root.contains(el)) {
        handler(el as FormEl, ev);
        return;
      }
    }
  });
}

/** Reads a data attribute; throws if absent. */
export function data(el: Element, name: string): string {
  const v = el.getAttribute(`data-${name}`);
  if (v === null) throw new Error(`Missing data-${name}`);
  return v;
}

/** Reads a data attribute as a number. */
export const dataNum = (el: Element, name: string): number => +data(el, name);

/** Parses a `"i:j"` data attribute into two numbers. */
export function dataPair(el: Element, name: string): [number, number] {
  const [a, b] = data(el, name).split(":");
  return [+a, +b];
}

/** Starts a browser download of `blob`. */
export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadText(filename: string, text: string, type: string): void {
  downloadBlob(new Blob([text], { type }), filename);
}

/** True when focus is in a text field, so global shortcuts should not fire. */
export function isTyping(): boolean {
  const tag = document.activeElement?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** True when focus is in a field that takes text: a clicked checkbox or slider does not count, for keys to work right after one. */
export function isTypingText(): boolean {
  const el = document.activeElement;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  return el instanceof HTMLInputElement && !["checkbox", "radio", "range", "button", "color"].includes(el.type);
}

/** Writes `value` into an input unless the user is typing in it. */
export function writeIdle(input: HTMLInputElement, value: string | number): void {
  if (document.activeElement !== input) input.value = String(value);
}

/** Sets a status line's text; `error` adds the `error` class. */
export function setStatusLine(el: HTMLElement, message: string, kind?: "error"): void {
  el.textContent = message;
  el.classList.toggle("error", kind === "error");
}

/** The JSON object stored under `key` in localStorage ({} when absent or unreadable). */
export function readLocal(key: string): Record<string, unknown> {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

/** Stores `value` as JSON under `key` in localStorage (ignored when storage is off or full). */
export function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* private mode, quota */ }
}

/** Asks the browser to confirm leaving the page while `isDirty()` is true. */
export function warnBeforeUnload(isDirty: () => boolean): void {
  window.addEventListener("beforeunload", (event) => {
    if (isDirty()) event.preventDefault();
  });
}

/**
 * Remembers the folders of a side menu the user opened or closed: each
 * `<details data-folder="key">` toggled under `root`. The menu re-renders,
 * then sets `details.open = memory.get(key) ?? <its default>`.
 */
export function rememberFolders(root: HTMLElement): Map<string, boolean> {
  const toggled = new Map<string, boolean>();
  // <details> toggle does not bubble: listen in the capture phase.
  root.addEventListener("toggle", (event) => {
    const details = event.target as HTMLDetailsElement;
    const key = details.dataset?.folder;
    if (key !== undefined) toggled.set(key, details.open);
  }, true);
  return toggled;
}

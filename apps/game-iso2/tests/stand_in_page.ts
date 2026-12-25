/** A stand-in for the page, for the tests of the windows. */

/** Just enough of an element for `h` and the window. */
export class El {
  className = "";
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  children: (El | string)[] = [];
  parent: El | null = null;
  disabled = false;
  value = "";
  innerHTML = "";
  scrollTop = 0;
  listeners: Record<string, ((e: unknown) => void)[]> = {};
  style = { setProperty() {}, width: "" };
  constructor(public tag: string) {}
  get classList() {
    return { contains: (c: string) => this.className.split(" ").includes(c), add: (c: string) => (this.className += ` ${c}`) };
  }
  set textContent(t: string) {
    this.children = [t];
  }
  get textContent(): string {
    return this.children.map((c) => typeof c === "string" ? c : c.textContent).join("");
  }
  append(...list: (El | string)[]) {
    for (const c of list) if (typeof c !== "string") c.parent = this;
    this.children.push(...list);
  }
  replaceChildren(...list: (El | string)[]) {
    this.children = [];
    this.append(...list);
  }
  replaceWith(e: El) {
    e.parent = this.parent;
    this.parent!.children = this.parent!.children.map((c) => c === this ? e : c);
  }
  setAttribute(n: string, v: string) {
    this.attrs[n] = v;
  }
  getAttribute(n: string) {
    return this.attrs[n] ?? null;
  }
  addEventListener(type: string, f: (e: unknown) => void) {
    (this.listeners[type] ??= []).push(f);
  }
  fire(type: string, e: Record<string, unknown> = {}) {
    for (const f of this.listeners[type] ?? []) f({ type, target: this, preventDefault() {}, stopPropagation() {}, ...e });
  }
  all(): El[] {
    return [this, ...this.children.flatMap((c) => typeof c === "string" ? [] : c.all())];
  }
  /** The selectors the window uses. */
  private is(sel: string): boolean {
    if (sel.startsWith("[data-dialog=grow]")) return sel.includes(" ") ? !!this.dataset.kind : this.dataset.dialog === "grow";
    if (sel.startsWith(".")) return this.classList.contains(sel.slice(1));
    if (sel.startsWith("[data-")) return sel.slice(6, -1) in this.dataset;
    return this.tag === sel;
  }
  closest(sel: string): El | null {
    return this.is(sel) ? this : this.parent?.closest(sel) ?? null;
  }
  querySelector() {
    return null;
  }
  contains(e: El | null): boolean {
    return !!e && this.all().includes(e);
  }
  focus() {}
  select() {}
  scrollIntoView() {}
}

export const page = (): void => void Object.assign(globalThis, { document: { createElement: (tag: string) => new El(tag) } });

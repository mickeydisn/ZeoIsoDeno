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
    return { contains: (c: string) => this.className.split(" ").includes(c), add: (c: string) => (this.className += ` ${c}`), toggle() {} };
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
  appendChild(c: El): El {
    this.append(c);
    return c;
  }
  replaceChildren(...list: (El | string)[]) {
    this.children = [];
    this.append(...list);
  }
  get firstElementChild(): El | null {
    return this.children.find((c) => typeof c !== "string") as El ?? null;
  }
  get lastElementChild(): El | null {
    return this.children.findLast((c) => typeof c !== "string") as El ?? null;
  }
  get childNodes(): (El | string)[] {
    return this.children;
  }
  removeChild(c: El | string) {
    this.children.splice(this.children.indexOf(c), 1);
  }
  insertBefore(c: El | string, ref: El | string | null) {
    const old = this.children.indexOf(c);
    if (old >= 0) this.children.splice(old, 1);
    this.children.splice(ref === null ? this.children.length : this.children.indexOf(ref), 0, c);
    if (typeof c !== "string") c.parent = this;
  }
  getAttributeNames() {
    return Object.keys(this.attrs);
  }
  removeAttribute(n: string) {
    delete this.attrs[n];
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
    if (sel === "[data-dialog=building] button") return this.tag === "button" && !!this.parent?.closest("[data-dialog=building]");
    if (sel === "[data-dialog=building]") return this.dataset.dialog === "building";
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

export const page = (): void => void Object.assign(globalThis, { document: { createElement: (tag: string) => new El(tag), createElementNS: (_ns: string, tag: string) => new El(tag) } });

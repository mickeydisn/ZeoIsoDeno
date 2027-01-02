/// <reference lib="dom" />
/**
 * A panel drawn again must not move under the pointer. `busy`: not now, the player presses or scrolls in it. `morph`:
 * only what changed is written, the elements stay. `anchor`: what is under the pointer stays at its height.
 */

/** Milliseconds after the last scroll with nothing drawn. */
const QUIET = 250;
export const clock = { now: (): number => performance.now() };

interface Watch {
  scrolled: number;
  at: { x: number; y: number } | null;
}

const watches = new WeakMap<HTMLElement, Watch>();
/** The panel pressed, until the button or the finger is let go, wherever that happens. */
let pressed: HTMLElement | null = null;
let listening = false;

const release = () => void (pressed = null);

function watchOf(panel: HTMLElement): Watch {
  const there = watches.get(panel);
  if (there) return there;
  if (!listening) {
    listening = true;
    // a scrollbar may keep its release for itself: a move with no button down says it too
    for (const type of ["pointerup", "pointercancel", "contextmenu", "dragend"]) globalThis.addEventListener(type, release, true);
    globalThis.addEventListener("pointermove", (e) => (e as PointerEvent).buttons === 0 && release(), true);
    globalThis.addEventListener("blur", release);
  }
  const w: Watch = { scrolled: -Infinity, at: null };
  watches.set(panel, w);
  const point = (e: Event) => (w.at = { x: (e as PointerEvent).clientX, y: (e as PointerEvent).clientY });
  panel.addEventListener("pointerdown", (e) => (pressed = panel, point(e)), true);
  panel.addEventListener("pointermove", point, { capture: true, passive: true });
  panel.addEventListener("pointerleave", () => (w.at = null));
  // `scroll` does not bubble: caught on the way down
  for (const type of ["scroll", "wheel"]) panel.addEventListener(type, () => (w.scrolled = clock.now()), { capture: true, passive: true });
  return w;
}

/** The player presses or scrolls in it: to be drawn later. Call it at each look, so that the panel is watched. */
export function busy(panel: HTMLElement): boolean {
  const w = watchOf(panel);
  return pressed === panel || clock.now() - w.scrolled < QUIET;
}

// ---------- only what changed ----------

const isText = (n: unknown): boolean => typeof n === "string" || (n as Node).nodeType === 3;

/** What tells an element from its neighbours, from one drawing to the next. A switch that changes its order is made again. */
const MARKS = ["focus", "do", "kind", "card", "tab", "item", "recipe", "family", "group", "change", "choose", "cat", "panel"];
function keyOf(e: HTMLElement): string {
  const d = e.dataset ?? {}, mark = MARKS.find((m) => d[m] !== undefined);
  return `${e.nodeName ?? (e as unknown as { tag: string }).tag}|${typeof e.className === "string" ? e.className.split(" ")[0] : ""}|${d.part ?? ""}|${mark ? `${mark}=${d[mark]}` : ""}|${d.set ?? ""}`;
}

/** Set by `h` as properties: the handlers close over the state of their drawing, the new ones are taken. */
const PROPS = ["onclick", "onkeydown", "oninput", "onchange", "className", "title", "disabled", "hidden", "value", "checked", "innerHTML"] as const;

function patch(old: HTMLElement, next: HTMLElement): void {
  const names = next.getAttributeNames();
  for (const n of names) if (old.getAttribute(n) !== next.getAttribute(n)) old.setAttribute(n, next.getAttribute(n)!);
  // a fold opened by the player stays open
  for (const n of old.getAttributeNames()) if (n !== "open" && !names.includes(n)) old.removeAttribute(n);
  for (const k of Object.keys(old.dataset ?? {})) if (!(k in next.dataset)) delete old.dataset[k];
  for (const [k, v] of Object.entries(next.dataset ?? {})) if (old.dataset[k] !== v) old.dataset[k] = v!;
  const from = next as unknown as Record<string, unknown>, to = old as unknown as Record<string, unknown>;
  const leaf = !next.childNodes.length && !old.childNodes.length;
  for (const p of PROPS) {
    // of a drawing, `className` is not a string; what has children is patched through them
    if (p === "innerHTML" ? !leaf : p === "className" && typeof from[p] !== "string") continue;
    if (from[p] !== to[p]) to[p] = from[p];
  }
  morph(old, [...next.childNodes]);
}

/** Puts `next` in `box`, keeping every element that stands for the same thing: nothing changed, nothing touched. */
export function morph(box: HTMLElement, next: (Node | string)[]): void {
  const spare = new Map<string, Node[]>(), texts: Node[] = [];
  for (const n of [...box.childNodes]) {
    if (isText(n)) texts.push(n);
    else {
      const key = keyOf(n as HTMLElement), list = spare.get(key);
      list ? list.push(n) : spare.set(key, [n]);
    }
  }
  const made = next.map((n) => {
    if (isText(n)) {
      const old = texts.shift();
      if (old === undefined || typeof old === "string" || typeof n === "string") return old === n ? old : n as Node;
      if (old.nodeValue !== n.nodeValue) old.nodeValue = n.nodeValue;
      return old;
    }
    // a canvas holds what was drawn on it: never kept
    const e = n as HTMLElement, old = e.nodeName === "CANVAS" ? undefined : spare.get(keyOf(e))?.shift() as HTMLElement | undefined;
    if (!old || old === e) return old ?? e;
    patch(old, e);
    return old;
  });
  for (const n of [...box.childNodes]) if (!made.includes(n)) box.removeChild(n);
  made.forEach((n, i) => {
    if (box.childNodes[i] !== n) box.insertBefore(n as Node, box.childNodes[i] ?? null);
  });
}

// ---------- what is under the pointer ----------

/** What may be held on to: an element with a mark of its own, told apart from its twins by its turn. */
function marked(box: HTMLElement): { e: HTMLElement; key: string }[] {
  const out: { e: HTMLElement; key: string }[] = [], seen = new Map<string, number>();
  const walk = (e: HTMLElement, part: string) => {
    const d = e.dataset ?? {}, mine = d.part ?? part, mark = MARKS.find((m) => d[m] !== undefined);
    // the tabs stick to the top: they say nothing of the scroll
    if (d.tab === undefined && (mark || d.part !== undefined)) {
      const key = `${mine}|${mark ? `${mark}=${d[mark]}` : ""}`, n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      out.push({ e, key: `${key}|${n}` });
    }
    for (const c of [...e.children]) if (typeof c !== "string") walk(c as HTMLElement, mine);
  };
  walk(box, "");
  return out;
}

/**
 * Notes where things are in the scrolling `box`; call the answer once it is drawn again. The thing under the pointer
 * (else the first one in sight) goes back to its height on the screen.
 */
export function anchor(box: HTMLElement): () => void {
  if (!box.getBoundingClientRect) return () => {};
  const at = watchOf(box.parentElement ?? box).at, view = box.getBoundingClientRect();
  const all = marked(box).map((m) => ({ ...m, r: m.e.getBoundingClientRect() })).filter((m) => m.r.height > 0 && m.r.bottom > view.top && m.r.top < view.bottom);
  const under = at ? all.filter((m) => at.x >= m.r.left && at.x <= m.r.right && at.y >= m.r.top && at.y <= m.r.bottom).sort((a, b) => a.r.height - b.r.height) : [];
  const wanted = [...under, ...all.filter((m) => m.r.top >= view.top), ...all];
  return () => {
    if (!wanted.length) return;
    const now = new Map(marked(box).map((m) => [m.key, m.e]));
    const held = wanted.find((w) => now.has(w.key));
    if (!held) return;
    const e = now.get(held.key)!, off = () => e.getBoundingClientRect().top - held.r.top;
    let by = off();
    if (Math.abs(by) < 0.5) return;
    box.scrollTop += by;
    by = off();
    // at the end of the list, which got shorter: room is added under it so that nothing slides down
    const last = [...box.children].find((c) => c.contains(e)) as HTMLElement | undefined;
    if (by < 0.5 || !last) return;
    last.style.minHeight = `${last.getBoundingClientRect().height + by}px`;
    box.scrollTop += by;
  };
}

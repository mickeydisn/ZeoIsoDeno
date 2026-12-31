/// <reference lib="dom" />
/** Lines with − and + (the kit has none): a plain figure (`stepper`), or a number that can be typed (`amount`). */
import { h } from "../../../../../../libs/web/dom.ts";
import { button, grow, textField } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export interface StepperOptions {
  name: string;
  value: string;
  /** Null: it cannot go that way. */
  less: (() => void) | null;
  more: (() => void) | null;
  /** Why it cannot go up. */
  why?: string;
  /** What the two buttons say to who cannot see them; else "<name> : moins" and "plus". */
  said?: [less: string, more: string];
  data?(way: "less" | "more"): Record<string, string>;
}

export function stepper(o: StepperOptions): HTMLElement {
  const [less, more] = o.said ?? [`${o.name} : moins`, `${o.name} : plus`];
  const one = (way: "less" | "more", said: string, press: (() => void) | null) =>
    button({ text: way === "less" ? "−" : "+", mini: true, title: said, off: !press && (way === "more" && o.why || "pas plus loin"), data: o.data?.(way), attrs: { "aria-label": said }, press: press ?? undefined });
  return h("div", { class: "ui-row" }, grow(o.name), one("less", less, o.less), h("b", { class: "ui-num" }, o.value), one("more", more, o.more));
}

// ---------- a number with a limit ----------

export interface AmountOptions {
  /** What names this number from one drawing to the next: the building, the good, which one. */
  key: string;
  name: string;
  /** Null: no limit. */
  value: number | null;
  /** The next number one way; the same one when it cannot go there. */
  step(n: number | null, way: 1 | -1): number | null;
  /** A typed number made allowed. */
  fit?(n: number): number;
  /** The choice without a number, one click; `on`: it is the one now (else: when the value is null). */
  none?: { label: string; title: string; on?: boolean };
  /** Why it cannot go up. */
  why?: string;
  data?(way: "less" | "more" | "none"): Record<string, string>;
  send(n: number | null): void;
}

/** The usual steps: by 10 under 100, by 50 under 500, then by 100. */
export function tens(n: number | null, way: 1 | -1, min = 0): number {
  if (n === null) return 60;
  const at = way > 0 ? n : n - 1, size = at < 100 ? 10 : at < 500 ? 50 : 100;
  const next = (way > 0 ? Math.floor(n / size) + 1 : Math.ceil(n / size) - 1) * size;
  return Math.max(min, next);
}

/** The options of the last drawing, and what was changed and not yet sent: the elements stay from one drawing to the next. */
const drawn = new Map<string, AmountOptions>(), pending = new Map<string, number>(), timers = new Map<string, ReturnType<typeof setTimeout>>();
const now = (o: AmountOptions): number | null => pending.get(o.key) ?? o.value;

/** Sends what waits under this key: one action for a whole burst. */
export function flush(key: string): void {
  clearTimeout(timers.get(key));
  const o = drawn.get(key), n = pending.get(key);
  pending.delete(key);
  if (!o || n === undefined || n === o.value && !o.none?.on) return;
  o.value = n;
  o.send(n);
}

/** Forgets what was typed and not sent. */
export function drop(key: string): void {
  clearTimeout(timers.get(key));
  pending.delete(key);
}

/**
 * − value + : the value can be typed, a button held repeats faster and faster, the wheel over it changes it by one
 * step, Shift makes ten steps. A click sends at once, a burst sends at its end.
 */
export function amount(o: AmountOptions): HTMLElement {
  drawn.set(o.key, o);
  const at = globalThis.document?.activeElement as HTMLInputElement | null | undefined;
  const shown = at?.dataset?.amount === o.key ? at.value : String(now(o) ?? "∞");
  const can = (way: 1 | -1) => o.step(now(o), way) !== now(o);
  const data = (way: "less" | "more" | "none") => ({ ...o.data?.(way) });

  const bump = (way: 1 | -1, shift: boolean): boolean => {
    const it = drawn.get(el.dataset.amount!)!;
    let n = now(it);
    for (let i = shift ? 10 : 1; i > 0; i--) n = it.step(n, way);
    if (n === null || n === now(it)) return false;
    pending.set(it.key, n);
    field.value = String(n);
    less.disabled = it.step(n, -1) === n;
    more.disabled = it.step(n, 1) === n;
    return true;
  };
  const soon = () => {
    const key = el.dataset.amount!;
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => flush(key), 200));
  };
  /** Held down: again, faster and faster, until it is let go; then sent. */
  const hold = (way: 1 | -1, e: PointerEvent) => {
    if (e.button) return;
    const key = el.dataset.amount!;
    clearTimeout(timers.get(key));
    let wait = 120;
    const again = () => {
      if (!bump(way, e.shiftKey)) return;
      wait = Math.max(30, wait - 8);
      timers.set(key, setTimeout(again, wait));
    };
    const stop = () => {
      for (const type of ["pointerup", "pointercancel", "blur"]) globalThis.removeEventListener(type, stop, true);
      flush(key);
    };
    for (const type of ["pointerup", "pointercancel", "blur"]) globalThis.addEventListener(type, stop, true);
    if (bump(way, e.shiftKey)) timers.set(key, setTimeout(again, 400));
  };
  const one = (way: "less" | "more", by: 1 | -1) => {
    const word = way === "less" ? "moins" : "plus";
    const b = button({
      text: way === "less" ? "−" : "+", mini: true, title: `${o.name} : ${word} (Maj : dix fois)`, off: !can(by) && (by > 0 && o.why || "pas plus loin"),
      data: data(way), attrs: { "aria-label": `${o.name} : ${word}` },
      // the keyboard; the mouse and the finger are read on the way down
      press: (e) => {
        if (e?.detail) return;
        if (bump(by, !!e?.shiftKey)) flush(el.dataset.amount!);
      },
    });
    b.addEventListener("pointerdown", (e) => hold(by, e as PointerEvent));
    b.addEventListener("pointerleave", () => timers.has(el.dataset.amount!) && flush(el.dataset.amount!));
    return b;
  };

  const field = textField({ type: "text", value: shown, dataset: { amount: o.key }, attrs: { "aria-label": o.name, inputmode: "numeric", enterkeyhint: "done", autocomplete: "off" } });
  const typed = () => {
    const it = drawn.get(el.dataset.amount!)!, text = field.value.trim();
    if (!/^\d+$/.test(text) || !Number(text)) return void pending.delete(it.key);
    pending.set(it.key, it.fit ? it.fit(Number(text)) : Number(text));
  };
  field.addEventListener("input", typed);
  field.addEventListener("focus", () => field.select());
  field.addEventListener("change", () => {
    typed();
    const it = drawn.get(el.dataset.amount!)!;
    field.value = String(now(it) ?? "∞");
    flush(it.key);
  });
  // the keys of the game hear nothing while it is typed
  field.addEventListener("keydown", (e) => {
    e.stopPropagation();
    const k = (e as KeyboardEvent).key;
    if (k !== "Enter" && k !== "Escape") return;
    e.preventDefault();
    const key = el.dataset.amount!;
    // Escape: the number of before, and nothing is sent
    if (k === "Escape") drop(key), field.value = String(now(drawn.get(key)!) ?? "∞");
    else typed(), flush(key);
    field.blur?.();
  });

  const less = one("less", -1), more = one("more", 1);
  const none = o.none
    ? button({
      text: o.none.label, mini: true, on: o.none.on ?? o.value === null, title: o.none.title, data: data("none"),
      press: () => {
        const it = drawn.get(el.dataset.amount!)!;
        clearTimeout(timers.get(it.key));
        pending.delete(it.key);
        it.send(null);
      },
    })
    : null;
  const el = h("div", { class: "ui-row ui-amount", dataset: { amount: o.key } }, grow(o.name), less, field, more, none);
  el.addEventListener("wheel", (e) => {
    const w = e as WheelEvent, turn = w.deltaY || w.deltaX;
    // the panel does not scroll meanwhile
    w.preventDefault();
    w.stopPropagation();
    if (turn && bump(turn < 0 ? 1 : -1, w.shiftKey)) soon();
  }, { passive: false });
  return el;
}

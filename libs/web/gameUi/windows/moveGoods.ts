/// <reference lib="dom" />
/**
 * Moving goods with the mouse, one grammar for every panel: a click moves a stack, Shift all, the right button one;
 * a drag moves what is held to where it is released. The engine says whether a place takes a good (`moveWhy`).
 * Squares are marked `data-mfrom` / `data-mitem` (kit/goods.ts), listened to from the root of the windows.
 * What the windows draw for it (the bag row, the "too far" line) is in moveRow.ts.
 */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { say } from "@iso-engine/game/rules.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules/lookup.ts";
import { Refusal } from "@iso-engine/game/common.ts";
import { deposit, take } from "@iso-engine/game/state/depot.ts";
import { reachTo } from "@iso-engine/game/roads/graph.ts";
import { siteStatus } from "@iso-engine/game/sites/siteStatus.ts";
import type { Ctx } from "@iso-engine/game/ctx.ts";
import type { Action, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { iconUrl } from "../../itemIcons.ts";
import { markMoved } from "../kit/goods.ts";

export type Grip = "stack" | "all" | "one";
/** The bag, or the id of a building. */
export type End = "bag" | number;

export const FAR = "Trop loin pour déplacer des objets : approche-toi";
/** Px a press moves before it is a drag; ms a finger is held before it drags. */
export const SLOP = 6;
export const HOLD_MS = 250;
const SETTLE_MS = 700;

export const gripOf = (shift: boolean, right: boolean): Grip => right ? "one" : shift ? "all" : "stack";

/** How many a gesture moves out of `available`. */
export function amountOf(rules: Rules, item: string, available: number, grip: Grip): number {
  if (grip === "all") return available;
  return Math.min(grip === "one" ? 1 : rules.items.find((i) => i.id === item)?.stack ?? 1, available);
}

export const isDrag = (from: { x: number; y: number }, to: { x: number; y: number }): boolean => Math.hypot(to.x - from.x, to.y - from.y) > SLOP;

/** A building and its parts, the building first. */
export const idsOf = (s: GameState, id: number): number[] => [id, ...s.placed.filter((q) => q.part?.of === id).map((q) => q.id)];

/** Can goods be put in it at all? */
export function receives(rules: Rules, p: Placed): boolean {
  const d = buildOf(rules, p.build);
  return !!d && (!p.built || d.role === "depot" || d.role === "workshop" || d.role === "school" || d.role === "launchpad" || !!d.power?.fuel || !!d.grows);
}

/** What `take` sees of an item in a building: a school gives its vials back, a generator its fuel. */
export function held(s: GameState, rules: Rules, id: number, item: string): number {
  const p = s.placed.find((q) => q.id === id), d = p && buildOf(rules, p.build);
  return (d?.school || d?.power?.fuel ? p!.input : p?.store)?.find((x) => x.id === item)?.n ?? 0;
}

export const tooFar = (s: GameState, rules: Rules, id: number): boolean => {
  const p = s.placed.find((q) => q.id === id);
  return !!p && !!s.player && reachTo(p, s.player) > rules.settings.tableReach;
};

/** A site that waits for this item: what the bag holds of it is given by « Donner du sac ». */
export function siteWants(s: GameState, rules: Rules, id: number, item: string): boolean {
  const p = s.placed.find((q) => q.id === id);
  const st = p && !p.built && !p.part ? siteStatus(s, rules, p) : null;
  return !!st && st.materials.some((m) => m.id === item && (st.staged || m.brought < m.need));
}

/** The copies one question about many goods tries on, by building: one that refuses is left as it was, and serves the next good. */
export type Tries = Map<number, GameState["placed"]>;

/**
 * Why `item` cannot go to `to` from `from`; "" when it can. The engine's own checks, on a copy of the building.
 * `near`: the distance is not looked at (it is said once for the whole window). `tries`: given by who asks for many goods
 * of the same state.
 */
export function moveWhy(s: GameState, rules: Rules, to: End, from: End, item: string, near = false, tries?: Tries): string {
  if (to === from) return "C'est déjà là";
  if (to !== "bag" && from !== "bag") return "Passe par ton sac";
  const id = (to === "bag" ? from : to) as number, p = s.placed.find((q) => q.id === id);
  if (!p) return "Il n'y a plus rien ici";
  const name = nameOf(rules, item);
  if (to !== "bag" && !p.built && !p.part) {
    if (!siteWants(s, rules, id, item)) return `Le chantier n'attend pas : ${name.toLowerCase()}`;
    return count(s.inventory, item) ? "" : `Tu n'as pas de ${name.toLowerCase()}`;
  }
  if (!near && tooFar(s, rules, id)) return FAR;
  const placed = tries?.get(id) ?? s.placed.map((q) => q === p ? structuredClone(q) : q);
  tries?.set(id, placed);
  const c: Ctx = { s: { ...s, player: near ? undefined : s.player, placed } as GameState, rules, events: [] };
  try {
    (to === "bag" ? take : deposit)(c, id, item, 1);
    tries?.delete(id);
    return "";
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    return e.code === "far" ? FAR : say(rules, e.code, e.vars);
  }
}

/** The first of `ids` that takes the item; else why the first does not. */
export function destination(s: GameState, rules: Rules, ids: number[], item: string, near = false, tries?: Tries): { id: number; why: string } {
  let why = "";
  for (const id of ids) {
    const no = moveWhy(s, rules, id, "bag", item, near, tries);
    if (!no) return { id, why: "" };
    why ||= no;
  }
  return { id: ids[0], why };
}

export interface Mover {
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  act?(a: Action): unknown;
}

/** Moves, to the bag or to the first of `to` that takes it; returns why nothing moved, or "". */
export function move(s: GameState, rules: Rules, on: Mover, from: End, to: "bag" | number[], item: string, grip: Grip): string {
  if (to === "bag") {
    if (from === "bag") return "C'est déjà là";
    const why = moveWhy(s, rules, "bag", from, item);
    if (why) return why;
    on.take(from, item, amountOf(rules, item, held(s, rules, from, item), grip));
    markMoved("bag", item);
    return "";
  }
  if (from !== "bag") return "Passe par ton sac";
  const { id, why } = destination(s, rules, to, item);
  if (why) return why;
  if (siteWants(s, rules, id, item)) on.act?.({ type: "siteBring", id });
  else on.deposit(id, item, amountOf(rules, item, count(s.inventory, item), grip));
  markMoved(id, item);
  return "";
}

/** « Remplir »: what the bag holds that this building takes (its recipes, its fuel, its vials). */
export function fillMoves(s: GameState, rules: Rules, id: number): string[] {
  const p = s.placed.find((q) => q.id === id);
  if (!p || !p.built || buildOf(rules, p.build)?.role === "depot") return [];
  const tries: Tries = new Map();
  return [...new Set(s.inventory.slots.map((x) => x.id))].filter((item) => !moveWhy(s, rules, id, "bag", item, true, tries));
}

// ---------- the mouse ----------

export interface MoveHost {
  state(): GameState | null;
  rules: Rules;
  on: Mover;
  /** The building whose window is open: "building" its window, "grow" the composed one's. */
  open(dialog: "building" | "grow"): number | null;
  /** The Escape of the windows (shell/frames.ts): a drag is cancelled before anything shuts. */
  escapes: (() => boolean)[];
}

let mapUnder: (x: number, y: number) => number | null = () => null;
/** Set by the input of the map: the building under a point of the page. */
export const setMapUnder = (f: typeof mapUnder): void => void (mapUnder = f);

const windowIds = (s: GameState, host: MoveHost, el: HTMLElement): number[] => {
  const dialog = el.closest<HTMLElement>("[data-dialog]")?.dataset.dialog;
  if (dialog === "building") {
    const id = host.open("building");
    return id === null ? [] : [id];
  }
  if (dialog === "grow") {
    const part = el.closest<HTMLElement>("[data-part]")?.dataset.part, id = host.open("grow");
    return part ? [Number(part)] : id === null ? [] : idsOf(s, id);
  }
  // the bag window: the building open beside it
  const id = host.open("building") ?? host.open("grow");
  return id === null ? [] : idsOf(s, id);
};

/** A few words by the mouse, gone by themselves. */
let bubble: HTMLElement | null = null;
function tell(text: string, x: number, y: number): void {
  bubble?.remove();
  const b = bubble = h("div", { class: "ui ui-box move-say", attrs: { role: "status" }, style: { left: `${x + 14}px`, top: `${y + 14}px` } }, text);
  document.body.append(b);
  setTimeout(() => b.remove(), 1800);
}

/** Where a drag let go at (x, y) would put it; null: nowhere. */
function dropAt(s: GameState, host: MoveHost, from: End, x: number, y: number): { to: "bag" | number[]; el: HTMLElement | null } | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  if (!el) return null;
  if (el.closest(".bag-row") || el.closest("[data-dialog=bag]")) return from === "bag" ? null : { to: "bag", el: el.closest<HTMLElement>(".bag-row, [data-dialog=bag]") };
  if (el.closest("[data-dialog=building], [data-dialog=grow]")) {
    const ids = windowIds(s, host, el);
    if (!ids.length) return null;
    // a store square let go on its own window stays where it is
    if (from !== "bag" && ids.includes(from)) return null;
    return { to: ids, el: el.closest<HTMLElement>(".bw-part, [data-dialog]") };
  }
  const id = mapUnder(x, y);
  return id === null ? null : { to: [id], el: null };
}

const whyOf = (s: GameState, rules: Rules, from: End, to: "bag" | number[], item: string): string =>
  to === "bag" ? moveWhy(s, rules, "bag", from, item) : from === "bag" ? destination(s, rules, to, item).why : "Passe par ton sac";

/** Lights the places that take the item, dims the others, frames the one under the mouse. Redone at each move: a redraw drops it. */
function light(root: HTMLElement, s: GameState, host: MoveHost, from: End, item: string, over: HTMLElement | null): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-dialog=building], [data-dialog=grow], [data-dialog=bag], .bw-part, .bag-row")) {
    const bag = el.matches(".bag-row, [data-dialog=bag]");
    const ids = bag ? [] : el.matches(".bw-part") ? [Number(el.dataset.part)] : windowIds(s, host, el);
    // the place it comes from is neither lit nor dimmed
    if (bag ? from === "bag" : from !== "bag" && ids.includes(from)) continue;
    const ok = bag ? from !== "bag" && !moveWhy(s, host.rules, "bag", from, item) : from === "bag" && ids.length > 0 && !destination(s, host.rules, ids, item).why;
    el.dataset.drop = ok ? "yes" : "no";
    if (el === over) el.dataset.over = "1";
    else delete el.dataset.over;
  }
}

/** Binds the gestures on the root of the windows: one listener for all the squares, whatever is redrawn. */
export function installMover(root: HTMLElement, host: MoveHost): void {
  /** A drag ended: the click that follows is not one. */
  let swallow = false;
  /** The last click: once its good is gone the next one slides under the mouse, and a quick click there is not for it. */
  let last = { x: 0, y: 0, item: "", at: -Infinity };
  /** Drops what is being carried. */
  let cancel: (() => void) | null = null;
  host.escapes.push(() => {
    if (!cancel) return false;
    cancel();
    return true;
  });
  const squareOf = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-mfrom]");
  const fromOf = (sq: HTMLElement): End => sq.dataset.mfrom === "bag" ? "bag" : Number(sq.dataset.mfrom);

  for (const type of ["click", "contextmenu"] as const) {
    root.addEventListener(type, (e) => {
      const sq = squareOf(e), s = host.state(), m = e as MouseEvent;
      if (!sq || !s) return;
      if (type === "contextmenu") e.preventDefault();
      const from = fromOf(sq), item = sq.dataset.mitem!, grip = gripOf(m.shiftKey, type === "contextmenu"), at = performance.now();
      if (m.detail && item !== last.item && at - last.at < SETTLE_MS && !isDrag(last, { x: m.clientX, y: m.clientY })) {
        last.at = at;
        e.stopPropagation();
        return;
      }
      last = { x: m.clientX, y: m.clientY, item, at };
      if (sq.closest("[data-dialog=bag]")) {
        // the bag window has no listener of its own: moved from here
        const ids = windowIds(s, host, sq);
        const why = ids.length ? move(s, host.rules, host.on, from, ids, item, grip) : "";
        if (why) tell(why, m.clientX, m.clientY);
        return;
      }
      // elsewhere the window moves it (parts/clicks.ts): here the refusal is said, or the square will flash
      const to = from === "bag" ? windowIds(s, host, sq) : "bag" as const;
      if (to !== "bag" && !to.length) return;
      const why = whyOf(s, host.rules, from, to, item);
      if (why) {
        e.stopPropagation();
        tell(why, m.clientX, m.clientY);
      } else markMoved(to === "bag" ? "bag" : destination(s, host.rules, to, item).id, item);
    }, true);
  }
  globalThis.addEventListener("click", (e) => {
    if (!swallow) return;
    swallow = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  root.addEventListener("pointerdown", (e) => {
    const sq = squareOf(e), p = e as PointerEvent;
    if (!sq || p.button !== 0) return;
    const from = fromOf(sq), item = sq.dataset.mitem!, start = { x: p.clientX, y: p.clientY }, touch = p.pointerType === "touch";
    let ready = !touch, ghost: HTMLElement | null = null, grip: Grip = gripOf(p.shiftKey, false);
    const timer = touch ? setTimeout(() => ready = true, HOLD_MS) : undefined;
    // a held finger that drags does not scroll the panel
    const still = (t: Event) => ready && t.preventDefault();
    const drag = (m: PointerEvent) => {
      const s = host.state();
      if (!s) return;
      if (!ghost) {
        if (!isDrag(start, { x: m.clientX, y: m.clientY })) return;
        if (!ready) return end(); // the finger scrolls
        ghost = h("div", { class: "ui move-ghost" }, h("i", { style: { "background-image": `url(${iconUrl(item)})` } }), h("b"), h("small"));
        document.body.append(ghost);
        cancel = drop;
        // the panel pressed may be drawn again while the good is carried (shell/steady.ts)
        globalThis.dispatchEvent(new Event("dragend"));
      }
      grip = gripOf(m.shiftKey, false);
      const have = from === "bag" ? count(s.inventory, item) : held(s, host.rules, from, item);
      const at = dropAt(s, host, from, m.clientX, m.clientY), why = at ? whyOf(s, host.rules, from, at.to, item) : "";
      ghost.style.left = `${m.clientX}px`;
      ghost.style.top = `${m.clientY}px`;
      ghost.dataset.drop = !at ? "" : why ? "no" : "yes";
      ghost.querySelector("b")!.textContent = String(amountOf(host.rules, item, have, grip));
      ghost.querySelector("small")!.textContent = why || (at ? "✔" : "");
      light(root, s, host, from, item, at?.el ?? null);
    };
    const end = () => {
      cancel = null;
      clearTimeout(timer);
      globalThis.removeEventListener("pointermove", drag as EventListener, true);
      globalThis.removeEventListener("pointerup", up as EventListener, true);
      globalThis.removeEventListener("pointercancel", end, true);
      globalThis.removeEventListener("touchmove", still);
      globalThis.removeEventListener("contextmenu", menu, true);
      ghost?.remove();
      for (const el of root.querySelectorAll<HTMLElement>("[data-drop]")) delete el.dataset.drop, delete el.dataset.over;
    };
    const up = (m: PointerEvent) => {
      const s = host.state(), dragged = !!ghost;
      end();
      if (!dragged) return;
      swallow = true;
      setTimeout(() => swallow = false);
      const at = s && dropAt(s, host, from, m.clientX, m.clientY);
      if (!s || !at) return;
      const why = move(s, host.rules, host.on, from, at.to, item, grip);
      if (why) tell(why, m.clientX, m.clientY);
    };
    /** Escape while carried: nothing moves, and the release that follows is no click. */
    const drop = () => {
      end();
      swallow = true;
      globalThis.addEventListener("pointerup", () => setTimeout(() => swallow = false), { once: true, capture: true });
    };
    // a long press is a drag here, not a right click
    const menu = (c: Event) => {
      if (!touch || !ready) return;
      c.preventDefault();
      c.stopImmediatePropagation();
    };
    globalThis.addEventListener("pointermove", drag as EventListener, true);
    globalThis.addEventListener("pointerup", up as EventListener, true);
    globalThis.addEventListener("pointercancel", end, true);
    if (touch) globalThis.addEventListener("touchmove", still, { passive: false });
    globalThis.addEventListener("contextmenu", menu, true);
  });
}

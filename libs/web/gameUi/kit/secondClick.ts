/// <reference lib="dom" />
/**
 * A quick second click is not for a button that has just taken the place of the first one ("Chercher" becomes
 * "Arrêter", the next card slides under the mouse): it is let go. A button that says the same is pressed again.
 */

/** Ms and px between two clicks that make a double one. */
const SOON = 500, NEAR = 8;

/** What a button says, without its figures; "" for one with no word (−, +, ▲): it may change under quick clicks. */
export const saying = (text: string): string => (text.match(/\p{L}+/gu) ?? []).join(" ").toLowerCase();

interface Click {
  x: number;
  y: number;
  at: number;
  says: string;
}

export const slipped = (last: Click, now: Click): boolean =>
  !!last.says && !!now.says && last.says !== now.says && now.at - last.at < SOON && Math.hypot(now.x - last.x, now.y - last.y) < NEAR;

/** One listener for all the buttons under `where` (a selector). */
export function guardClicks(where: string): void {
  let last: Click = { x: 0, y: 0, at: -Infinity, says: "" };
  globalThis.addEventListener("click", (e: MouseEvent) => {
    // the keyboard, a script: no place on the screen
    const target = e.target as Element | null;
    if (!e.detail || !target?.closest?.(where)) return;
    const el = target.closest("button, [role=button]"), now = { x: e.clientX, y: e.clientY, at: performance.now(), says: el ? saying(el.textContent ?? "") : "" };
    if (slipped(last, now)) {
      e.stopImmediatePropagation();
      e.preventDefault();
      // a third one is judged like the second
      last = { ...last, at: now.at };
    } else last = now;
  }, true);
}

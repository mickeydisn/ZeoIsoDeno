/// <reference lib="dom" />
/**
 * The wheel of a mouse over the menus. The browser only turns what lies under the pointer, and never a row sideways: here
 * the row of cards goes sideways, the page or the open sheet goes on wherever the pointer is, and over a button of a game
 * the view zooms as it does beside it.
 */

/** Px the wheel asks for: Firefox tells it in lines, some mice in pages. */
export const wheelPx = (e: Pick<WheelEvent, "deltaY" | "deltaMode">, page: number): number => e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? page : 1);
/** How much nearer the view comes for so many px. */
export const wheelZoom = (px: number): number => 1.0015 ** -px;

const turns = (el: Element) => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);

export function wheels(ui: HTMLElement, zoomBy: (k: number) => void): void {
  ui.addEventListener("wheel", (e) => {
    // (with Ctrl it is the zoom of the browser; sideways the browser does it well)
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const under = e.target as Element, px = wheelPx(e, innerHeight);
    const row = under.closest(".all");
    if (row && row.scrollWidth > row.clientWidth) return e.preventDefault(), void (row.scrollLeft += px);
    for (let el: Element | null = under; el && el !== ui; el = el.parentElement) if (turns(el)) return;
    const app = under.closest(".app");
    if (app) return void app.querySelector(app.querySelector(".veil:not([hidden])") ? ".veil .sheet" : ".page")?.scrollBy(0, px);
    if (!under.closest(".end, .intro, .brief")) e.preventDefault(), zoomBy(wheelZoom(px));
  }, { passive: false });
}

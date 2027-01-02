/** Small DOM helpers of the head menu. */
import { icon as drawing } from "../../../../../../../libs/web/gameUi/kit/icons.ts";
import type { DisplayState, MenuIcon } from "./types.ts";

export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const child of children) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  return node;
};

export const renderIcon = (icon: MenuIcon): Node => {
  if (typeof icon === "string") return document.createTextNode(icon);
  if ("svg" in icon) return drawing(icon.svg);
  const img = el("img", { class: "hm-icon-img", src: icon.src, alt: icon.alt ?? "" });
  img.draggable = false;
  return img;
};

/** The letter or picture the player gave to a potion; the drawn flask by default (older potions kept its emoji). */
export const potionIcon = (potion: { icon?: string }): Node => renderIcon(!potion.icon || potion.icon === "\u{1F9EA}" ? { svg: "potion" } : potion.icon);

export const applyDisplay = (node: HTMLElement, state: DisplayState) => {
  node.classList.remove("hm-disabled", "hm-hidden");
  if (state === "disabled") node.classList.add("hm-disabled");
  if (state === "hidden") node.classList.add("hm-hidden");
};

/** An arrow button. */
export const arrow = (side: "left" | "right", attrs: Record<string, string>, title: string): HTMLElement => {
  const node = el("label", { ...attrs, title, "aria-label": title, role: "button" });
  node.append(drawing(side));
  return node;
};

/** Edge fade of a scrolling row, only where there is more to scroll. */
export const updateFade = (area: HTMLElement) => {
  const max = area.scrollWidth - area.clientWidth;
  area.style.setProperty("--fade-l", area.scrollLeft > 1 ? "1.5rem" : "0px");
  area.style.setProperty("--fade-r", area.scrollLeft < max - 1 ? "1.5rem" : "0px");
};

const SWIPE_MIN_PX = 30;

/** Swipe (pointer events: works for touch, pen and mouse drag). */
export const attachSwipe = (target: HTMLElement, onSwipe: (delta: 1 | -1) => void, signal: AbortSignal) => {
  let startX = 0;
  let startY = 0;
  let pointerId: number | null = null;
  let swiped = false;

  target.addEventListener("pointerdown", (e) => {
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    swiped = false;
  }, { signal });
  target.addEventListener("pointerup", (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy)) return;
    swiped = true;
    onSwipe(dx < 0 ? 1 : -1); // finger moves left → next item
  }, { signal });
  target.addEventListener("pointercancel", () => pointerId = null, { signal });
  // A swipe must not also count as a tap on the icon under the finger
  target.addEventListener("click", (e) => {
    if (!swiped) return;
    swiped = false;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal });
};

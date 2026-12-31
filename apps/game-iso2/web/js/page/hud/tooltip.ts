/**
 * A tooltip on every button: a button with no title gets its text, and on touch screens a long press shows the
 * title in a small bubble (a mouse shows it by itself).
 */
import { el } from "../menu/head/dom.ts";

const BUTTONS = "button, [role=button]";
const LONG_PRESS_MS = 500;

function name(node: Element): void {
  if (node.getAttribute("title")) return;
  const text = node.getAttribute("aria-label") || node.textContent?.trim();
  if (text) node.setAttribute("title", text);
}

export function initTooltips(root: HTMLElement = document.body): void {
  const nameAll = (node: Element) => {
    if (node.matches(BUTTONS)) name(node);
    node.querySelectorAll(BUTTONS).forEach(name);
  };
  nameAll(root);
  new MutationObserver((changes) => {
    for (const c of changes) {
      for (const node of c.addedNodes) if (node instanceof Element) nameAll(node);
      if (c.target instanceof Element && c.target.matches(BUTTONS)) name(c.target);
    }
  }).observe(root, { childList: true, subtree: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  let bubble: HTMLElement | null = null;
  const hide = () => {
    clearTimeout(timer);
    bubble?.remove();
    bubble = null;
  };
  root.addEventListener("pointerdown", (e) => {
    hide();
    if (e.pointerType !== "touch") return;
    const button = (e.target as Element).closest?.("[title]");
    if (!button) return;
    timer = setTimeout(() => {
      bubble = el("div", { class: "hud-tooltip", role: "tooltip" }, button.getAttribute("title")!);
      document.body.appendChild(bubble);
      const rect = button.getBoundingClientRect();
      const half = bubble.offsetWidth / 2;
      bubble.style.left = `${Math.min(innerWidth - half - 4, Math.max(half + 4, rect.left + rect.width / 2))}px`;
      bubble.style.top = rect.top > 60 ? `${rect.top - bubble.offsetHeight - 6}px` : `${rect.bottom + 6}px`;
    }, LONG_PRESS_MS);
  });
  for (const end of ["pointerup", "pointercancel", "pointerleave"]) root.addEventListener(end, hide);
}

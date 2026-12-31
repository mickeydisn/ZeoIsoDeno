/** On a phone held upright: the page works, a small hint says turning it shows more (styles/touch.css). */
import { el } from "../menu/head/dom.ts";

export function initRotateHint(): void {
  const ok = el("button", { class: "hud-btn", title: "Cacher ce conseil", "aria-label": "Cacher ce conseil" }, "✕");
  const hint = el("div", { class: "rotate-hint" }, el("span", {}, "Tourne ton téléphone pour voir plus large"), ok);
  ok.addEventListener("click", () => hint.remove());
  document.body.appendChild(hint);
}

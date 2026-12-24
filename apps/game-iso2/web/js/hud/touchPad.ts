/** Four arrows on touch screens, shown in play mode: there is no keyboard there. */
import type { TypeKeysAction } from "@iso-game/protocol/index.ts";
import { el } from "../menu/head/dom.ts";

export function initTouchPad(press: (move: TypeKeysAction, down: boolean) => void): void {
  const pad = el("div", { id: "touchPad" });
  const arrows: [TypeKeysAction, string, string][] = [["up", "▲", "Vers le haut"], ["left", "◀", "Vers la gauche"], ["right", "▶", "Vers la droite"], ["down", "▼", "Vers le bas"]];
  for (const [move, text, title] of arrows) {
    const b = el("button", { class: `hud-btn pad-${move}`, title, "aria-label": title }, text);
    b.addEventListener("pointerdown", (e) => {
      b.setPointerCapture(e.pointerId);
      press(move, true);
    });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(end, () => press(move, false));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    pad.appendChild(b);
  }
  document.body.appendChild(pad);
}

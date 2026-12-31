/// <reference lib="dom" />
/** The mouse and the keys of the page, sent to the controller. What they do is decided there (controls.ts, commands.ts). */
import type { PlayController } from "../controller.ts";
import { typing } from "./walkKeys.ts";

/** `canvas`: the picture of the world, that takes the mouse. */
export function listenPlay(canvas: HTMLElement, play: PlayController): void {
  const at = (e: PointerEvent) => play.mouse = { x: e.clientX, y: e.clientY, inside: true };
  canvas.addEventListener("pointermove", (e) => {
    at(e);
    play.route.straight = e.shiftKey || play.hand.straight;
  });
  canvas.addEventListener("pointerleave", () => (play.mouse.inside = false));
  canvas.addEventListener("pointerdown", (e) => {
    if ((e.button !== 0 && e.button !== 2) || play.scene.mode !== "player") return;
    at(e);
    play.controls.press(e.button, e.shiftKey, e.ctrlKey);
  });
  window.addEventListener("pointerup", (e) => play.controls.release({ x: e.clientX, y: e.clientY }));
  window.addEventListener("pointerdown", () => play.controls.altUsed(), true);
  window.addEventListener("wheel", () => play.controls.altUsed(), { capture: true, passive: true });
  window.addEventListener("blur", () => play.controls.release());
  window.addEventListener("pagehide", () => play.session?.save());
  window.addEventListener("visibilitychange", () => document.hidden && play.session?.save());
  window.addEventListener("keydown", (e) => {
    play.route.straight = e.shiftKey || play.hand.straight;
    if (play.scene.mode === "player" && !typing(e) && play.controls.keyDown(e)) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    play.route.straight = e.shiftKey || play.hand.straight;
    if (play.controls.keyUp(e)) e.preventDefault();
  });
}

/// <reference lib="dom" />
/** The keys that walk: those the player chose, and the arrows, sent to the body as the codes it knows. */
import { actionOf, ARROWS, type KeyPress, liveKeys, PLAYER_CODE } from "../../games/settings.ts";

export interface Walker {
  /** A walking key goes down or up (`PLAYER_CODE` of settings.ts, or an arrow). */
  key(code: string, down: boolean): void;
  /** Lets go of every key. */
  release(): void;
}

/** The code the player walks with, from the key pressed (the arrows always walk). */
export const walkCode = (e: KeyPress): string | undefined => ARROWS.includes(e.code) ? e.code : PLAYER_CODE[actionOf(liveKeys(), e) ?? ""];

/** Is the player writing? */
export const typing = (e: KeyboardEvent): boolean => !!(e.target as HTMLElement).closest?.("input[type=text], select, textarea");

/** `walking`: the player is in the game (not in the title screen nor in the sky). */
export function listenWalk(walker: Walker, walking: () => boolean): void {
  window.addEventListener("keyup", (e) => {
    const code = walkCode(e);
    if (code) walker.key(code, false);
  });
  window.addEventListener("blur", () => walker.release());
  window.addEventListener("keydown", (e) => {
    const code = walking() && !typing(e) ? walkCode(e) : undefined;
    if (!code) return;
    e.preventDefault();
    walker.key(code, true);
  });
}

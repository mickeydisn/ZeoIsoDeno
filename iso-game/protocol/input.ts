/**
 * Keyboard input sent by the web app to the worker (`updateKeyboard`).
 * The DOM listener stays in the web app (`apps/game-iso2/web/js/main/keyboard.ts`).
 */

/** Keys bound to each move. */
export const KEY_BIND = {
  up: ["ArrowUp", "z"],
  down: ["ArrowDown", "s"],
  left: ["ArrowLeft", "q"],
  right: ["ArrowRight", "d"],
};

export type TypeKeysAction = keyof typeof KEY_BIND;

/** Pressed moves. The web app sends booleans; only truthiness is read. */
export type TypeKeysActionUpdate = Partial<
  Record<TypeKeysAction, number | boolean>
>;

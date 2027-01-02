/// <reference lib="dom" />
/** A button that asks twice before it does what cannot be undone. */
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

/** A second click is waited for on this button. */
let armed = "";

/** `said`: what the button says for the second click. `redraw`: draws the window again. */
export function twice(redraw: () => void, key: string, text: string, said: string, run: () => void, off: string | false = false, data: Record<string, string> = {}): HTMLButtonElement {
  return button({
    text: armed === key ? said : text, mini: true, kind: armed === key ? "no" : undefined, off, data,
    press: () => {
      const sure = armed === key;
      armed = sure ? "" : key;
      if (sure) run();
      redraw();
    },
  });
}

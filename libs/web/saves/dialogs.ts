/// <reference lib="dom" />
/** The questions of the saves panel, in a <dialog>: "are you sure?" and "which one is kept?". */
import { h } from "../dom.ts";

function ask<T>(title: string, content: (close: (value: T | null) => void) => Node[]): Promise<T | null> {
  return new Promise((resolve) => {
    const dialog = h("dialog", { class: "sp-dialog" }) as HTMLDialogElement;
    let answer: T | null = null;
    const close = (value: T | null) => {
      answer = value;
      dialog.close();
    };
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(answer);
    });
    dialog.append(h("h3", null, title), ...content(close));
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** True only when the player presses `yes`; Escape and "Cancel" are no. */
export async function confirmBox(title: string, lines: string[], yes: string, danger = false): Promise<boolean> {
  return await ask<boolean>(title, (close) => [
    ...lines.map((line) => h("p", null, line)),
    h("div", { class: "sp-actions" },
      h("button", { type: "button", autofocus: true, onclick: () => close(false) }, "Cancel"),
      h("button", { type: "button", class: danger ? "danger solid" : "primary", onclick: () => close(true) }, yes)),
  ]) === true;
}

/** Keep mine, keep both, or nothing (null: Escape and "Cancel"). */
export function choiceBox(title: string, lines: string[], mine: string, both: string): Promise<"mine" | "both" | null> {
  return ask<"mine" | "both">(title, (close) => [
    ...lines.map((line) => h("p", null, line)),
    h("div", { class: "sp-actions" },
      h("button", { type: "button", autofocus: true, onclick: () => close(null) }, "Cancel"),
      h("button", { type: "button", class: "danger", onclick: () => close("mine") }, mine),
      h("button", { type: "button", class: "primary", onclick: () => close("both") }, both)),
  ]);
}

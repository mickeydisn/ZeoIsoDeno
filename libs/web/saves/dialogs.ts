/// <reference lib="dom" />
/** The two questions of the saves panel, in a <dialog>: "are you sure?" and "which name?". */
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

export function nameBox(title: string, value: string, yes: string): Promise<string | null> {
  return ask<string>(title, (close) => {
    const input = h("input", { type: "text", value, maxLength: 80, autofocus: true, attrs: { "aria-label": "Name" } }) as HTMLInputElement;
    const done = () => close(input.value.trim() || null);
    input.addEventListener("keydown", (e) => e.key === "Enter" && done());
    queueMicrotask(() => input.select());
    return [
      input,
      h("div", { class: "sp-actions" },
        h("button", { type: "button", onclick: () => close(null) }, "Cancel"),
        h("button", { type: "button", class: "primary", onclick: done }, yes)),
    ];
  });
}

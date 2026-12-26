/// <reference lib="dom" />
/** A production limit typed in its place: a field with "no limit". Enter or leaving it sets it, Escape cancels. */
import { h } from "../../../../../../libs/web/dom.ts";
import { readLimit } from "./growOrder.ts";

/** `end`: the field is done; undefined: nothing to set. `again`: draw the window again. */
export function editLimit(button: HTMLElement, name: string, now: number | null, end: (limit: number | null | undefined) => void, again: () => void): void {
  const input = h("input", { type: "number", min: "1", step: "1", value: now === null ? "" : String(now), placeholder: "∞", attrs: { "aria-label": name, inputmode: "numeric" } });
  let over = false;
  const done = (limit: number | null | undefined) => {
    if (over) return;
    over = true;
    end(limit);
  };
  const typed = () => readLimit(input.value) ?? undefined;
  const none = h("button", { type: "button", title: "Sans limite", attrs: { "aria-label": "Sans limite" }, onclick: (e: Event) => (e.stopPropagation(), done(null), again()) }, "∞");
  // the field keeps the focus, so that leaving it does not set what was typed first
  none.addEventListener("pointerdown", (e) => e.preventDefault());
  none.addEventListener("mousedown", (e) => e.preventDefault());
  const box = h("span", { class: "i2-grow-edit" }, input, none);
  input.addEventListener("keydown", (e) => {
    // the keys of the game hear nothing, and Escape does not shut the window
    e.stopPropagation();
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    done(e.key === "Enter" ? typed() : undefined);
    again();
  });
  box.addEventListener("focusout", (e) => {
    if (!box.contains((e as FocusEvent).relatedTarget as Node | null)) done(typed());
  });
  button.replaceWith(box);
  input.focus();
  input.select();
}

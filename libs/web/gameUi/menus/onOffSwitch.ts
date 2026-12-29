/// <reference lib="dom" />
import { h } from "../../dom.ts";

/** An on/off setting as a switch. It says "Oui" or "Non" too, so the state is not in the colour alone. */
export function onOffSwitch(label: string, on: boolean, press: (on: boolean) => void, id?: string): HTMLButtonElement {
  const b: HTMLButtonElement = h("button", {
    type: "button",
    class: "zs-switch",
    attrs: { role: "switch", "aria-label": label, ...(id ? { id } : {}) },
    onclick: () => {
      const next = b.getAttribute("aria-checked") !== "true";
      press(next);
      setOnOff(b, next);
    },
  }, h("i", { class: "zs-sw-track", attrs: { "aria-hidden": "true" } }), h("b", { class: "zs-sw-txt" }));
  setOnOff(b, on);
  return b;
}

/** Shows the state of a switch made by onOffSwitch. */
export function setOnOff(b: HTMLElement, on: boolean): void {
  b.setAttribute("aria-checked", String(on));
  const txt = b.querySelector(".zs-sw-txt");
  if (txt) txt.textContent = on ? "Oui" : "Non";
}

/// <reference lib="dom" />
/** The large banner of a new rank: its name, and in one line what was won. It does not take the mouse. */
import { h } from "../dom.ts";

const SECONDS = 9;

export function rankBanner(name: string, gain: string): void {
  document.querySelector(".jeu-rank")?.remove();
  const banner = h("div", { class: "jeu-rank" }, h("small", {}, "Bravo !"), h("b", {}, `${name} !`), h("span", {}, `${gain}.`));
  document.body.append(banner);
  setTimeout(() => banner.remove(), SECONDS * 1000);
}

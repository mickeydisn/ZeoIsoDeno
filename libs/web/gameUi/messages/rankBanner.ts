/// <reference lib="dom" />
/** The large banner of a new rank: its name, and in one line what was won. It does not take the mouse. */
import { h } from "../../dom.ts";
import { pixelText } from "../kit/pixelText.ts";

const SECONDS = 9;

export function rankBanner(name: string, gain: string): void {
  document.querySelector(".rank-banner")?.remove();
  const banner = h("div", { class: "rank-banner ui ui-box" }, h("small", {}, "Bravo !"), h("span", { class: "gold" }, pixelText(`${name} !`, 3)), h("span", {}, `${gain}.`));
  document.body.append(banner);
  setTimeout(() => banner.remove(), SECONDS * 1000);
}

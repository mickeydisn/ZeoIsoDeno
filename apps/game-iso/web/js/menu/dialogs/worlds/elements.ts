/** Small builders of the Worlds dialog. Names are written as text, never as HTML. */
import type { SaveMeta } from "../../../../../../../libs/engine/saves/format.ts";

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function button(text: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el("button", primary ? "dlg-btn is-primary" : "dlg-btn", text);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

export const message = (text: string, ok = true) => el("div", ok ? "dlg-box worlds-ok" : "dlg-box worlds-error", text);

export const dateText = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const factsText = (save: SaveMeta) => `${dateText(save.updated)} · ${save.facts.tiles ?? 0} saved tiles`;

/** One world of a list: a row to press. */
export function worldRow(save: SaveMeta, onClick: () => void, world: string): HTMLButtonElement {
  const row = el("button", "worlds-row");
  row.type = "button";
  row.append(el("span", "worlds-name", save.name), el("span", "worlds-facts", `${world} · ${factsText(save)}`));
  row.addEventListener("click", onClick);
  return row;
}

/** Small pieces of the pages. */
import { h } from "../../../libs/web/dom.ts";

export const table = (head: string[], rows: (Node | string | number)[][]): HTMLElement =>
  h("table", null, h("thead", null, h("tr", null, ...head.map((x) => h("th", null, x)))), h("tbody", null, ...rows.map((r) => h("tr", null, ...r.map((c) => h("td", null, c))))));

export const card = (value: string | number, label: string, hint = ""): HTMLElement => h("div", { class: "card" }, h("b", null, String(value)), label, hint ? h("small", null, ` ${hint}`) : null);

export const quiet = (text: string): HTMLElement => h("p", { class: "quiet" }, text);
export const title = (text: string): HTMLElement => h("h2", null, text);

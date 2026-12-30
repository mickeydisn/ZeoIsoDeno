/// <reference lib="dom" />
/** The Grow section of the right panel: the actions of the open building or place, one short line each. A try, not saved. */
import { h } from "../../../../libs/web/dom.ts";
import { button, section, select } from "../../../../libs/web/studio/controls.ts";
import type { Builder } from "./builder.ts";

/** A word of a place in plain words: "reedhall.head" is "Reedhall (head)", "way" is "Path". */
export function label(word: string): string {
  const [name, part] = word.split(".");
  const plain = name === "way" ? "path" : name.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return plain[0].toUpperCase() + plain.slice(1) + (part ? ` (${part})` : "");
}

export function growSection(b: Builder): HTMLElement {
  const out = b.outcome(), { actions } = b;
  return section("secGrow", "Grow", `${actions.length} steps`, true,
    h("p", { class: "hint" }, "Played from top to bottom. ◎: click the picture to say where."),
    h("ol", { class: "st-acts" }, ...actions.map((_, i) => row(b, i, out.kind === "place"))),
    h("div", { class: "btn-row" },
      button("+ Add", () => b.add(), { disabled: out.kind === "quarter" && !b.kindChoices().length }),
      b.playButton(out),
      button("Reset", () => b.reset(), { title: "Back to the preset" })),
    out.kind !== "none" && out.text ? h("p", { class: "hint" }, out.text) : null);
}

/** The words of a step of a place: one chip per word with its count; a click takes one out. */
function words(b: Builder, i: number): HTMLElement {
  const count = new Map<string, number>();
  for (const w of b.actions[i].units) count.set(w, (count.get(w) ?? 0) + 1);
  return h("div", { class: "st-words" },
    ...[...count].map(([w, n]) =>
      button(n > 1 ? `${label(w)} ×${n}` : label(w), () => b.edit((list) => list[i].units.splice(list[i].units.lastIndexOf(w), 1)), { title: "Click to take one out" })),
    select([{ value: "", label: "+" }, ...b.words().map((w) => ({ value: w, label: label(w) }))], "", (v) => v && b.edit((list) => list[i].units.push(v))));
}

function row(b: Builder, i: number, place: boolean): HTMLElement {
  const { at, units } = b.actions[i], last = b.actions.length - 1;
  const pin = button("◎", () => (at ? b.edit((list) => delete list[i].at) : b.togglePlace(i)), {
    class: `ico${at || b.placing === i ? " is-on" : ""}`,
    title: at ? `At ${at[0]}, ${at[1]}. Click to clear.` : "Then click the picture: where this step grows",
  });
  return h("li", { class: b.placing === i ? "is-active" : "" },
    h("div", { class: "st-act" },
      h("b", null, String(i + 1)),
      place ? h("span", null, i ? "Step" : "Start") : select(b.kindChoices(), units[0] ?? "", (v) => b.edit((list) => (list[i].units = [v]))),
      pin,
      button("↑", () => b.move(i, -1), { class: "ico", title: "Earlier", disabled: i === 0 }),
      button("↓", () => b.move(i, 1), { class: "ico", title: "Later", disabled: i === last }),
      button("✕", () => b.edit((list) => list.splice(i, 1)), { class: "ico", title: "Remove" })),
    place ? words(b, i) : null);
}

/// <reference lib="dom" />
/** One condition of the next rank as pictures: a person, a building or an item, and how many. The words: under the mouse. */
import type { Ask } from "@iso-engine/game/cityRules.ts";
import { dwellerOf } from "@iso-engine/game/dwellers.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { buildIconUrl } from "../buildIcons.ts";
import { iconUrl } from "../../itemIcons.ts";

/** The pictures of what is asked. */
export function picturesOf(rules: Rules, a: Ask): string[] {
  const build = (id: string) => {
    const b = rules.builds.find((x) => x.id === id);
    return b ? [buildIconUrl(b)] : [];
  };
  if ("people" in a) {
    // a kind of inhabitant: the person, and the home that brings it
    const home = a.kind ? rules.builds.find((b) => dwellerOf(b)?.kind === a.kind)?.id : undefined;
    return [iconUrl("ui_worker"), ...(home ? build(home) : [])];
  }
  if ("builds" in a) return a.builds.slice(0, 1).flatMap(build);
  return [iconUrl("item" in a ? a.item : a.made)];
}

export function askRow(rules: Rules, a: Ask, have: number, need: number): HTMLElement {
  return h("div", { class: "dk-row dk-ask", title: a.text },
    ...picturesOf(rules, a).map((url) => h("img", { attrs: { src: url, alt: a.text, width: "40", height: "40" } })),
    h("b", {}, have >= need ? "\u2713" : `${have} / ${need}`));
}

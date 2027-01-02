/// <reference lib="dom" />
/** One condition of the next rank as pictures: a person, a building or an item. */
import type { Ask } from "@iso-engine/game/towns/cityRules.ts";
import { dwellerOf } from "@iso-engine/game/people/dwellers.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { buildIconUrl } from "../pictures/buildIcons.ts";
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

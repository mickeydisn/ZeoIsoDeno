/// <reference lib="dom" />
/** The path of the three building tools, in the header of each: a graph, the kits, then the building. */
import { h } from "../dom.ts";
import { appHref } from "../appNav.ts";

export const BUILDING_STEPS = [
  { id: "generator-building-graph", name: "Graphe", what: "Où poussent murs, clôtures et chemins" },
  { id: "asset-voxel-building-kit", name: "Kits", what: "La forme, les couleurs et les images d'une couche" },
  { id: "building-config", name: "Bâtiment", what: "Graphe + kits + couleurs + croissance : un bâtiment du jeu" },
] as const;
export type StepId = typeof BUILDING_STEPS[number]["id"];

export function buildingSteps(current: StepId): HTMLElement {
  return h("nav", { class: "st-steps", attrs: { "aria-label": "Building tools" } }, ...BUILDING_STEPS.map((s, i) => {
    const here = s.id === current;
    return h("a", { href: here ? "./" : appHref(`/${s.id}/`), title: s.what, class: here ? "is-current" : "", attrs: here ? { "aria-current": "page" } : {} }, h("b", null, i + 1), s.name);
  }));
}

/** The page of one file of a tool. */
export const stepHref = (id: StepId, name: string, part = ""): string =>
  appHref(`/${id}/#${encodeURIComponent(name)}${part ? `/${encodeURIComponent(part)}` : ""}`);

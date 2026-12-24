/// <reference lib="dom" />
/** The path of the four building tools, in the header of each: a graph, kits in 3D and 2D, then the building. */
import { h } from "../dom.ts";
import { appHref } from "../appNav.ts";

export const BUILDING_STEPS = [
  { id: "generator-building-graph", name: "Graph", what: "Where walls, fences and paths may grow" },
  { id: "asset-voxel-building-kit", name: "3D kits", what: "The shape and colours of one layer, in 3D" },
  { id: "asset-building-kit", name: "2D kits", what: "The pictures of one layer" },
  { id: "building-config", name: "Building", what: "A graph + kits + colours + growth: a building of the game" },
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

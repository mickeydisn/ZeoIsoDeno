/// <reference lib="dom" />
/** The address of a thing in each app that shows it, and the "Voir dans…" row of the sheets. */
import { appHref, askServer } from "../appNav.ts";
import { h } from "../dom.ts";

const at = encodeURIComponent;
export const thingLinks = {
  /** A block of "Le jeu, âge par âge"; a building placed alone: "lone.<build id>". */
  block: (id: string) => `/quarter-inventory/?bloc=${at(id)}`,
  /** The page of the quarter a config grows. */
  quarter: (config: string) => `/quarter-inventory/?quartier=${at(config)}`,
  config: (name: string) => `/building-config/#${at(name)}`,
  voxel: (id: string) => `/asset-voxel-building/#${at(id)}`,
  /** The wave collapse view of a config, in Voxel Building. */
  wave: (config: string) => thingLinks.voxel(`wave:${config}`),
  kit: (name: string) => `/asset-voxel-building-kit/#${at(name)}`,
};

export type SeeLink = [label: string, path: string];

/** Nothing when no app holds the thing. */
export function seeIn(links: readonly SeeLink[]): HTMLElement | null {
  if (!links.length) return null;
  const list = links.map(([label, path]) => ({ path, a: h("a", { class: "see-link", href: appHref(path), target: "_blank" }, label) }));
  askServer().then(() => list.forEach(({ a, path }) => a.href = appHref(path)));
  return h("p", { class: "see-in" }, h("b", {}, "Voir dans… "), ...list.flatMap(({ a }, i) => [i ? " · " : "", a]));
}

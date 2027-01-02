/// <reference lib="dom" />
/** The arrows of the tree, each inside its panel, and their heads. */
import type { Cards } from "./treeLayout.ts";

const NS = "http://www.w3.org/2000/svg";
/** At rest, needed by the one chosen, opened by it, elsewhere. */
const TONES = ["", "in", "out", "dim"];

export interface Link {
  from: string;
  to: string;
  el: Element;
}

function make(tag: string, attrs: Record<string, string>): Element {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

export function linkLayer(tree: Cards): { svg: HTMLElement; paths: Link[] } {
  const svg = make("svg", { class: "links", width: String(tree.w), height: String(tree.h) });
  const defs = make("defs", {});
  for (const tone of TONES) {
    const marker = make("marker", { id: `kn-head${tone}`, viewBox: "0 0 8 8", refX: "8", refY: "4", markerWidth: "8", markerHeight: "8", markerUnits: "userSpaceOnUse", orient: "auto" });
    marker.append(make("path", { d: "M0,0 L8,4 L0,8 z", class: `tip${tone}` }));
    defs.append(marker);
  }
  svg.append(defs);
  const paths = tree.links.map((l) => {
    const el = make("path", { d: l.d, class: "link", "data-from": l.from, "data-to": l.to });
    svg.append(el);
    return { from: l.from, to: l.to, el };
  });
  return { svg: svg as unknown as HTMLElement, paths };
}

export function tone(link: Link, way: string): void {
  link.el.setAttribute("data-way", way);
  link.el.setAttribute("marker-end", `url(#kn-head${way})`);
}

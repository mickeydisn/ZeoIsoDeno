/** The chain around one item: what comes before on the left, what comes after on the right, arrows as in the research tree. */
import { h } from "../../../../libs/web/dom.ts";
import { linkLayer, tone } from "../../../../libs/web/gameUi/research/mapLinks.ts";
import type { Guide } from "../pages/guide.ts";
import { quiet } from "../pages/ui.ts";
import type { ItemEntry } from "./analysis.ts";
import { itemRef, linkRef, type Ref, refView } from "./links.ts";

const W = 196, H = 52, ROW = 60, GAP = 46, MOST = 6, TOP = 24;

type Node_ = { ref: Ref; how: string[] };

function side(pairs: [Ref, string | null][]): Node_[] {
  const by = new Map<string, Node_>();
  for (const [ref, how] of pairs) {
    const n = by.get(ref.key) ?? by.set(ref.key, { ref, how: [] }).get(ref.key)!;
    if (how && !n.how.includes(how)) n.how.push(how);
  }
  return [...by.values()];
}

export function chainGraph(g: Guide, e: ItemEntry, go: (id: string) => void): HTMLElement {
  // what a maker takes, else the maker itself; what a user gives, else the user itself
  const before = side(e.made.flatMap((l): [Ref, string | null][] => l.items.length ? l.items.map((s) => [itemRef(g, s.id), l.label]) : [[linkRef(g, l), null]]));
  const after = side([...e.used, ...e.asked.filter((l) => l.kind === "village")].sort((a, b) => Number(!!b.items.length) - Number(!!a.items.length)).flatMap((l): [Ref, string | null][] => l.items.length ? l.items.map((s) => [itemRef(g, s.id), l.label]) : [[linkRef(g, l), null]]));
  const rows = (list: Node_[]) => Math.min(list.length, MOST) + (list.length > MOST ? 1 : 0);
  const tall = Math.max(1, rows(before), rows(after)) * ROW, width = 3 * W + 2 * GAP;
  const y = (list: Node_[], i: number) => TOP + (tall - rows(list) * ROW) / 2 + i * ROW + (ROW - H) / 2;
  const middle = TOP + (tall - H) / 2, at = (x: number, top: number) => ({ left: `${x}px`, top: `${top}px`, width: `${W}px`, height: `${H}px` });
  const place = (el: HTMLElement, x: number, top: number) => (Object.assign(el.style, at(x, top)), el);

  const links: { from: string; to: string; d: string }[] = [], nodes: HTMLElement[] = [];
  const bend = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1}C${x1 + GAP / 2},${y1} ${x2 - GAP / 2},${y2} ${x2},${y2}`;
  const column = (list: Node_[], x: number, way: "in" | "out") => {
    list.slice(0, MOST).forEach((n, i) => {
      const top = y(list, i);
      nodes.push(place(refView(n.ref, go, n.how.length ? `${n.how[0]}${n.how.length > 1 ? ` + ${n.how.length - 1}` : ""}` : null, `node-box ${way}`), x, top));
      links.push(way === "in" ? { from: n.ref.key, to: "me", d: bend(W, top + H / 2, W + GAP, middle + H / 2) } : { from: "me", to: n.ref.key, d: bend(2 * W + GAP, middle + H / 2, x, top + H / 2) });
    });
    if (list.length > MOST) nodes.push(place(h("span", { class: "more-note" }, `+ ${list.length - MOST} autres, plus bas`), x, y(list, MOST)));
    if (!list.length) nodes.push(place(h("span", { class: "more-note none" }, way === "in" ? "Personne ne le fait" : "Rien ne s’en sert"), x, middle));
  };
  column(before, 0, "in");
  column(after, 2 * (W + GAP), "out");
  nodes.push(place(h("span", { class: "ref node-box me" }, itemRef(g, e.id).pic(), h("span", { class: "ref-text" }, h("b", {}, e.name))), W + GAP, middle));

  const layer = linkLayer({ w: width, h: tall + TOP, links } as unknown as Parameters<typeof linkLayer>[0]);
  for (const l of layer.paths) tone(l, l.to === "me" ? "in" : "out");
  const head = (text: string, x: number) => h("b", { class: "col-head", style: { left: `${x}px`, width: `${W}px` } }, text);
  if (!before.length && !after.length) return quiet("Aucun lien.");
  return h("div", { class: "scroll" }, h("div", { class: "item-chain", style: { width: `${width}px`, height: `${tall + TOP}px` } }, layer.svg, head("Avant", 0), head("Après", 2 * (W + GAP)), ...nodes));
}

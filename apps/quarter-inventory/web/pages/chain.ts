/** The workshops of an age as a chain: what each one makes, from what; a click lights what comes in and what goes out. */
import type { Guide, Recipe } from "./guide.ts";
import { iconUrl } from "../../../../libs/web/itemIcons.ts";
import { ageColor } from "./ui.ts";
import { TYPE_WORDS } from "./words.ts";

const W = 200, H = 58, GAP = 56, NS = "http://www.w3.org/2000/svg";

export interface Node_ {
  id: string;
  name: string;
  type: string;
  age: number;
  fresh: boolean;
  makes: string[];
  needs: string[];
  depth: number;
}

/** The makers new at this age and those that feed them, with the edges between. */
export function chainOf(g: Guide, age: number): { nodes: Node_[]; edges: [string, string][] } {
  const fresh = g.recipes.filter((r) => r.age === age), nodes = new Map<string, Node_>(), edges: [string, string][] = [];
  const posts = g.blocks.filter((b) => b.work?.extractor && b.work.planet === undefined && b.age <= age);
  const add = (id: string, name: string, type: string, at: number, isNew: boolean, makes: string[], needs: string[]) => {
    if (!nodes.has(id)) nodes.set(id, { id, name, type, age: at, fresh: isNew, makes, needs, depth: 0 });
  };
  const ofRecipe = (r: Recipe, isNew: boolean) => add(r.id, r.block?.name ?? r.maker.name, r.block?.type ?? "lone", r.age, isNew, r.out.map((o) => o.id), isNew ? r.in.map((i) => i.id) : []);
  for (const r of fresh) ofRecipe(r, true);
  for (const r of fresh) {
    for (const { id: item } of r.in) {
      const post = posts.find((b) => b.work!.extractor!.item === item), shop = g.recipes.filter((x) => x.age <= age && x.id !== r.id && x.out.some((o) => o.id === item)).sort((a, b) => b.age - a.age)[0];
      const from = post ? post.work!.id : shop?.id;
      if (!from) continue;
      if (post) add(from, post.name, post.type, post.age, post.age === age, [item], []);
      else ofRecipe(shop, false);
      if (!edges.some(([a, b]) => a === from && b === r.id)) edges.push([from, r.id]);
    }
  }
  const depth = (id: string, seen: ReadonlySet<string>): number => Math.max(0, ...edges.filter(([a, b]) => b === id && !seen.has(a)).map(([a]) => depth(a, new Set([...seen, a])) + 1));
  for (const n of nodes.values()) n.depth = depth(n.id, new Set([n.id]));
  return { nodes: [...nodes.values()], edges };
}

export function chainView(g: Guide, age: number): HTMLElement {
  const box = document.createElement("div"), { nodes, edges } = chainOf(g, age);
  box.className = "scroll";
  if (!nodes.length) return box.textContent = "Aucun atelier nouveau à cet âge.", box;
  const el = (name: string, set: Record<string, string | number>, into: Element, text = "") => {
    const x = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(set)) x.setAttribute(k, String(v));
    if (text) x.textContent = text;
    into.append(x);
    return x;
  };
  const svg = document.createElementNS(NS, "svg"), deep = Math.max(...nodes.map((n) => n.depth)), width = (deep + 1) * (W + GAP) - GAP + 20, at = new Map<string, [number, number]>();
  let y = 10;
  for (const type of Object.keys(TYPE_WORDS)) {
    const mine = nodes.filter((n) => n.type === type);
    if (!mine.length) continue;
    const columns = Array.from({ length: deep + 1 }, (_, d) => mine.filter((n) => n.depth === d)), high = Math.max(...columns.map((c) => c.length)) * (H + 8) + 28;
    el("rect", { x: 0, y, width, height: high, rx: 10, class: "lane" }, svg), el("text", { x: 10, y: y + 18, class: "lane-name" }, svg, TYPE_WORDS[type]);
    columns.forEach((c, d) => c.forEach((n, i) => at.set(n.id, [10 + d * (W + GAP), y + 26 + i * (H + 8)])));
    y += high + 10;
  }
  svg.setAttribute("class", "chain"), svg.setAttribute("width", String(width)), svg.setAttribute("height", String(y));
  const lines = edges.map(([a, b]) => {
    const [x1, y1] = at.get(a)!, [x2, y2] = at.get(b)!, p = x1 + W, m = Math.max(30, Math.abs(x2 - p) / 2);
    return { a, b, path: el("path", { d: `M${p},${y1 + H / 2}C${p + m},${y1 + H / 2} ${x2 - m},${y2 + H / 2} ${x2},${y2 + H / 2}`, class: "line" }, svg) };
  });
  const groups = nodes.map((n) => {
    const [x, top] = at.get(n.id)!, group = el("g", { class: `node${n.fresh ? " fresh" : ""}`, tabindex: 0, role: "button" }, svg);
    el("title", {}, group, `${n.name} : ${n.makes.map(g.item).join(", ")}`);
    el("rect", { x, y: top, width: W, height: H, rx: 8, style: `--c:${ageColor(n.age)}` }, group);
    el("text", { x: x + 10, y: top + 19 }, group, n.name.length > 27 ? `${n.name.slice(0, 26)}…` : n.name);
    n.needs.slice(0, 4).forEach((i, k) => el("image", { href: iconUrl(i), x: x + 8 + k * 22, y: top + 29, width: 20, height: 20 }, group));
    if (n.needs.length) el("text", { x: x + 12 + Math.min(4, n.needs.length) * 22, y: top + 44, class: "arrow" }, group, "→");
    n.makes.slice(0, 3).forEach((i, k) => el("image", { href: iconUrl(i), x: x + (n.needs.length ? 32 + Math.min(4, n.needs.length) * 22 : 8) + k * 25, y: top + 27, width: 24, height: 24 }, group));
    return { n, group };
  });
  let pinned = "";
  const light = (id: string) => {
    pinned = id === pinned ? "" : id;
    const on = new Set([pinned, ...lines.filter((l) => l.a === pinned || l.b === pinned).flatMap((l) => [l.a, l.b])]);
    for (const { n, group } of groups) group.classList.toggle("off", !!pinned && !on.has(n.id)), group.classList.toggle("hot", n.id === pinned);
    for (const l of lines) l.path.setAttribute("class", `line${pinned && l.b === pinned ? " in" : pinned && l.a === pinned ? " out" : ""}`);
  };
  for (const { n, group } of groups) {
    group.addEventListener("click", () => light(n.id));
    group.addEventListener("keydown", (e) => (e as KeyboardEvent).key === "Enter" && light(n.id));
  }
  return box.append(svg), box;
}

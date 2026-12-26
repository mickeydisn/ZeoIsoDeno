/**
 * The game's research tree in this app: the same bands, zones, frames and lines, placed by the game's own
 * `layoutTree` and `placeTree` (libs/web/gameUi/researchTree.ts). Here: what each tile says, what lights up with a
 * node, and the SVG. Pure, no DOM: the page and the tests share it.
 */
import { mergePhases, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { ancestorsOf, boxOf, frameRole, layoutTree, looseBuilds, opensNext, parentsOf, placeTree, type Rect, TREE_SIZES, type TreeNode } from "../../../../libs/web/gameUi/researchTree.ts";
import type { Graph } from "./graph.ts";

/** The rules as the game reads them: the files put together, then checked. */
export const rulesOf = (files: PhaseFiles): Rules => checkRules(mergePhases(files).value).rules;

export interface TreeTile {
  /** The id in the game's tree. */
  id: string;
  /** The graph's node: `unlock:…`, or `build:…` for a plain tile. */
  ref: string;
  rect: Rect;
  name: string;
  age: number;
  frame?: string;
  /** Its part in a group of workshops. */
  role?: "one" | "free" | "must" | "any";
  /** Id of the building of a plain tile. */
  build?: string;
  cost: { id: string; n: number }[];
  /** Said on the tile: the parents too far for a line, the buildings no research opens. */
  after: string[];
}

export const ROLE_TEXT = { one: "one workshop is enough", free: "parts are optional", must: "required", any: "optional" } as const;

export function treeScene(rules: Rules) {
  const lay = layoutTree(rules), at = placeTree(lay, TREE_SIZES);
  const name = (id: string) => rules.unlocks.find((u) => u.id === id)?.name ?? id;
  const tiles: TreeTile[] = lay.nodes.map((n: TreeNode) => {
    const rect = at.pos.get(n.id)!, role = frameRole(rules, n);
    const base = { id: n.id, rect, age: n.age, ...(n.frame ? { frame: n.frame } : {}), ...(role ? { role } : {}) };
    if (n.build) {
      const b = rules.builds.find((x) => x.id === n.build)!;
      return { ...base, ref: `build:${b.id}`, build: b.id, name: b.name, cost: [], after: [] };
    }
    const u = rules.unlocks.find((x) => x.id === n.id)!;
    const asks = boxOf(rules, u) ? [] : looseBuilds(rules, u).map((id) => rules.builds.find((b) => b.id === id)?.name ?? id);
    const far = at.paths.filter((l) => l.tag && l.to === u.id).map((l) => name(l.from));
    return { ...base, ref: `unlock:${u.id}`, name: u.name, cost: u.cost, after: [...far.map((x) => `after ${x}`), ...asks.map((x) => `needs ${x}`)] };
  });
  const bands = at.bands.map((b) => ({ ...b, label: rules.ages.find((a) => a.id === b.age)?.name.replace(" : ", " · ") ?? `Age ${b.age}` }));
  return { width: at.width, height: at.height, tiles, bands, frames: at.frames, others: at.others, paths: at.paths };
}

export type TreeScene = ReturnType<typeof treeScene>;

/** The tiles that stand for a node of the graph: its own, else the researches that open it or are linked to it. */
export function tilesFor(scene: TreeScene, graph: Graph, ref: string): string[] {
  const own = scene.tiles.filter((t) => t.ref === ref).map((t) => t.id);
  if (own.length) return own;
  const linked = graph.edges.filter((e) => e.kind !== "age" && (e.from === ref || e.to === ref)).map((e) => e.from === ref ? e.to : e.from);
  const set = new Set(linked);
  return scene.tiles.filter((t) => set.has(t.ref)).map((t) => t.id);
}

/** What a tile needs (`up`) and opens (`down`), `depth` steps away. */
export function lineage(rules: Rules, scene: TreeScene, id: string, depth = 99): { up: Set<string>; down: Set<string> } {
  const tile = scene.tiles.find((t) => t.id === id), up = new Set<string>(), down = new Set<string>();
  if (!tile) return { up, down };
  const walk = (from: string, out: Set<string>, next: (id: string) => string[]) => {
    let front = [from];
    for (let d = 0; d < depth && front.length; d++) {
      front = front.flatMap(next).filter((x) => x !== from && !out.has(x) && !!out.add(x));
    }
  };
  const unlock = (x: string) => rules.unlocks.find((u) => u.id === x);
  if (tile.build) down.add(tile.frame!);
  else {
    walk(id, up, (x) => unlock(x) ? parentsOf(rules, unlock(x)!) : []);
    walk(id, down, (x) => opensNext(rules, x).map((u) => u.id));
  }
  // the plain tiles of a frame come before the big research, when that one is on the way
  const big = new Set([id, ...up]);
  for (const t of scene.tiles) if (t.build && big.has(t.frame!)) up.add(t.id);
  // a circle does not come both ways
  if (!tile.build) for (const x of ancestorsOf(rules, unlock(id)!)) down.delete(x);
  return { up, down };
}

// ---------- the drawing ----------

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A name on two lines at most, the second one cut. */
export function wrap(name: string, most = 17): string[] {
  const lines: string[] = [];
  for (const word of name.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= most) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const out = lines.length > 2 ? [lines[0], `${lines.slice(1).join(" ")}`] : lines;
  return out.map((l) => l.length > most ? `${l.slice(0, most - 1)}…` : l);
}

export interface TreePictures {
  /** The picture of a tile, as an image address. */
  tile(t: TreeTile): string | undefined;
  item(id: string): string | undefined;
}

export function treeSvg(scene: TreeScene, pics: TreePictures): string {
  const box = (cls: string, r: Rect, rx: number, more = "") => `<rect class="${cls}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${rx}"${more}/>`;
  const image = (href: string | undefined, x: number, y: number, size: number) => href ? `<image href="${esc(href)}" x="${x}" y="${y}" width="${size}" height="${size}"/>` : "";
  const bands = scene.bands.map((b) => box("t-band", { x: 0, y: b.y, w: scene.width, h: b.height }, 10) + `<text class="t-age" x="14" y="${b.y + 20}">${esc(b.label)}</text>`);
  const frames = scene.frames.map((f) => box("t-frame", f, 12, ` data-frame="${esc(f.id)}"`));
  const others = scene.others.map((f) => `<path class="t-rule" d="M${f.x},${f.y - 8} h${f.w}"/><text class="t-note" x="${f.x}" y="${f.y - 12}">Upgrades and others</text>`);
  const links = scene.paths.map((l) => `<path class="t-link${l.tag ? " ref" : ""}" d="${l.d}" data-from="${esc(l.from)}" data-to="${esc(l.to)}"/>`);
  const tiles = scene.tiles.map((t) => {
    const { x, y, w, h } = t.rect, face = h - 52, mid = x + w / 2;
    const names = wrap(t.name);
    const after = t.after.length ? `<text class="t-after" x="${mid}" y="${y + 11}">${esc(wrap(t.after.join(", "), 20)[0])}</text>` : "";
    const role = t.role
      ? `<rect class="t-chip" x="${x + 3}" y="${y + face - 15}" width="${w - 6}" height="13" rx="3"/><text class="t-role ${t.role}" x="${mid}" y="${y + face - 5}">${ROLE_TEXT[t.role]}</text>`
      : "";
    const pay = t.cost.slice(0, 3).map((c, i, list) => {
      const px = mid - list.length * 17 + i * 34;
      return image(pics.item(c.id), px, y + h - 19, 16) + `<text class="t-cost" x="${px + 17}" y="${y + h - 7}">${c.n}</text>`;
    }).join("");
    return `<g class="t-tile${t.build ? " plain" : ""}${t.role ? ` ${t.role}` : ""}" data-id="${esc(t.id)}" data-ref="${esc(t.ref)}">` +
      `<title>${esc([t.name, ...t.after].join(" · "))}</title>` +
      box("t-box", t.rect, 7) + image(pics.tile(t), mid - 34, y + 14, 68) + after + role +
      names.map((n, i) => `<text class="t-name" x="${mid}" y="${y + face + 13 + i * 12 + (names.length === 1 ? 5 : 0)}">${esc(n)}</text>`).join("") +
      (pay || `<text class="t-after" x="${mid}" y="${y + h - 8}">${t.build ? "no research" : ""}</text>`) +
      `</g>`;
  });
  return [...bands, ...frames, ...others, ...links, ...tiles].join("");
}

/// <reference lib="dom" />
/** The tech tree view: the game's research tree (model/tree.ts) on screen, panned, zoomed and lit as the graph is. */
import { buildIconUrl } from "../../../libs/web/gameUi/buildIcons.ts";
import { buildPicture, picturesStamp } from "../../../libs/web/gameUi/buildPictures.ts";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";
import { unlockPicture } from "../../../libs/web/gameUi/research/pictures.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";
import type { Graph } from "./model/graph.ts";
import { lineage, tilesFor, type TreeScene, treeScene, treeSvg, type TreeTile } from "./model/tree.ts";
import type { Marks } from "./view.ts";

const NS = "http://www.w3.org/2000/svg";

export class TreeView {
  private world = document.createElementNS(NS, "g");
  private scene: TreeScene | null = null;
  private rules!: Rules;
  private graph!: Graph;
  private marks: Marks | null = null;
  private hover: string | null = null;
  private x = 0;
  private y = 0;
  private k = 1;
  private stamp = -1;

  constructor(private svg: SVGSVGElement, onPick: (id: string | null) => void) {
    svg.append(this.world);
    const tileOf = (t: EventTarget | null) => (t as Element | null)?.closest?.(".t-tile");
    let drag: { x: number; y: number; moved: boolean; target: EventTarget | null } | null = null;
    svg.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false, target: e.target };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      Object.assign(drag, { moved: true, x: e.clientX, y: e.clientY });
      this.x += dx;
      this.y += dy;
      this.apply();
    });
    svg.addEventListener("pointerup", (e) => {
      if (drag && !drag.moved) onPick(tileOf(drag.target)?.getAttribute("data-ref") ?? null);
      drag = null;
    });
    svg.addEventListener("pointerover", (e) => {
      const id = drag ? this.hover : tileOf(e.target)?.getAttribute("data-id") ?? null;
      if (id !== this.hover) (this.hover = id, this.light());
    });
    svg.addEventListener("pointerleave", () => {
      if (this.hover) (this.hover = null, this.light());
    });
    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const k = Math.min(3, Math.max(0.05, this.k * Math.exp(-e.deltaY * 0.0015)));
      this.x = px - (px - this.x) * k / this.k;
      this.y = py - (py - this.y) * k / this.k;
      this.k = k;
      this.apply();
    }, { passive: false });
  }

  private apply(): void {
    this.world.setAttribute("transform", `translate(${this.x},${this.y}) scale(${this.k})`);
  }

  draw(rules: Rules, graph: Graph): void {
    this.rules = rules;
    this.graph = graph;
    this.scene = treeScene(rules);
    this.hover = null;
    this.paint();
    this.apply();
  }

  /** A building's picture comes late (cut from its sheet): the tree is painted again until none arrives. */
  private paint(tries = 0): void {
    const rules = this.rules;
    const build = (id: string) => rules.builds.find((b) => b.id === id)!;
    this.world.innerHTML = treeSvg(this.scene!, {
      tile: (t: TreeTile) => {
        if (!t.build) return unlockPicture(rules, rules.unlocks.find((u) => u.id === t.id)!);
        const b = build(t.build);
        return b.grows ? buildPicture(b) : buildIconUrl(b);
      },
      item: (id) => iconUrl(id),
    });
    this.light();
    const scene = this.scene;
    this.stamp = picturesStamp();
    if (tries < 20) setTimeout(() => scene === this.scene && this.paint(picturesStamp() === this.stamp ? tries + 4 : tries + 1), 500);
  }

  mark(marks: Marks): void {
    this.marks = marks;
    this.light();
  }

  private ids(ref: string): string[] {
    return this.scene ? tilesFor(this.scene, this.graph, ref) : [];
  }

  /** Lights a node as under the pointer (a chip of the panel); null: no more. */
  peek(ref: string | null): void {
    this.hover = ref ? this.ids(ref)[0] ?? null : null;
    this.light();
  }

  /** The hovered tile, else the selected node's tiles, with what they need (blue) and open (amber). */
  private light(): void {
    const m = this.marks, scene = this.scene;
    if (!m || !scene) return;
    const centre = this.hover ? [this.hover] : m.selected ? this.ids(m.selected) : m.focus.flatMap((r) => this.ids(r));
    const up = new Set<string>(), down = new Set<string>();
    for (const id of centre) {
      const way = lineage(this.rules, scene, id, this.hover ? 1 : m.depth);
      way.up.forEach((x) => up.add(x));
      way.down.forEach((x) => down.add(x));
    }
    const centres = new Set(centre);
    this.svg.classList.toggle("has-focus", centres.size > 0);
    for (const g of this.world.querySelectorAll<SVGElement>(".t-tile")) {
      const id = g.dataset.id!, ref = g.dataset.ref!, c = g.classList;
      c.toggle("selected", centres.has(id));
      c.toggle("up", up.has(id));
      c.toggle("down", down.has(id));
      c.toggle("error", m.problems.get(ref) === "error");
      c.toggle("warning", m.problems.get(ref) === "warning");
    }
    for (const p of this.world.querySelectorAll<SVGElement>(".t-link")) {
      const from = p.dataset.from!, to = p.dataset.to!;
      p.classList.toggle("up", up.has(from) && (up.has(to) || centres.has(to)));
      p.classList.toggle("down", down.has(to) && (down.has(from) || centres.has(from)));
    }
  }

  /** The tiles of these nodes in the middle, at a readable size; nothing of theirs in the tree: nothing moves. */
  show(refs: string[]): void {
    const set = new Set(refs.flatMap((r) => this.ids(r)));
    const rects = this.scene?.tiles.filter((t) => set.has(t.id)).map((t) => t.rect) ?? [];
    if (!rects.length) return;
    const r = this.svg.getBoundingClientRect();
    const cx = rects.reduce((n, t) => n + t.x + t.w / 2, 0) / rects.length, cy = rects.reduce((n, t) => n + t.y + t.h / 2, 0) / rects.length;
    this.k = Math.max(this.k, 0.8);
    this.x = r.width / 2 - cx * this.k;
    this.y = r.height / 2 - cy * this.k;
    this.apply();
  }

  /** The tree in view: its whole width, read from the top; `everything`: all of it, however small. */
  fit(everything = false): void {
    if (!this.scene) return;
    const r = this.svg.getBoundingClientRect(), { width, height } = this.scene;
    if (!r.width) return;
    this.k = everything ? Math.min(1, r.width / width, r.height / height) : Math.min(1, Math.max(0.45, r.width / width));
    this.x = (r.width - width * this.k) / 2;
    this.y = everything ? Math.max(0, (r.height - height * this.k) / 2) : 8;
    this.apply();
  }
}

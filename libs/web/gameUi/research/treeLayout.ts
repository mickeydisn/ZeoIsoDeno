/**
 * Where everything of the research window's tree goes: a card per age, all of one size, one under another, each with the
 * same panels at the same places (panels.ts). Three columns of panels, one on a phone; a panel is as high as what it
 * holds: the composed building in its title, its researches on three columns of tiles, what is needed before what needs
 * it. At rest an arrow stays inside its panel and runs between the tiles. Pure.
 */
import { ageOf } from "@iso-engine/game/research.ts";
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { directParents } from "../researchTree.ts";
import { LEVELS, type Size } from "../treeView.ts";
import { COLUMNS, PANEL_NAME, type PanelId, panelOf, PANELS } from "./panels.ts";

/**
 * A card's width; around the panels and inside them; a title, one more line of it; a line of tiles and a tile; the age's
 * name over a card seen from far.
 */
export const SIZES = { w: 946, gap: 12, pad: 10, head: 34, row: 28, line: 61, tileW: 80, tileH: 50, phoneTileW: 96, name: 30 };
const { w: WIDTH, gap: GAP, pad: PAD, head: HEAD, row: ROW, line: LINE, tileH: TILE, name: NAME } = SIZES;
/** Across, the tiles of a panel. */
const COLS = 3;

export interface Cell {
  id: string;
  col: number;
  line: number;
  /** The one of its panel its arrow comes from. */
  parent?: string;
}

export interface PanelPlan {
  id: PanelId;
  /** The composed buildings, told in the title. */
  heads: { id: string; name: string }[];
  cells: Cell[];
  lines: number;
}

export interface AgePlan {
  age: number;
  /** Every panel, in the order of PANELS. */
  panels: PanelPlan[];
  /** Every need met inside the age: from what is needed to what needs it. */
  edges: [string, string][];
}

export interface Plan {
  ages: AgePlan[];
}

/** The composed building a research opens. */
export const quarterBuild = (rules: Rules, u: UnlockDef) => u.effects.builds?.map((id) => rules.builds.find((b) => b.id === id)).find((b) => b?.grows);

/**
 * The tiles of a panel on their grid: a chain goes right, several children go under their parent, a child is never
 * before its parent; what has no link fills the holes.
 */
function grid(ids: string[], needs: Map<string, string[]>): Cell[] {
  const here = new Set(ids), depths = new Map<string, number>();
  const depth = (id: string): number => {
    if (!depths.has(id)) {
      // a circle in the rules does not hang
      depths.set(id, 0);
      depths.set(id, Math.max(-1, ...needs.get(id)!.filter((p) => here.has(p)).map(depth)) + 1);
    }
    return depths.get(id)!;
  };
  const parent = new Map(ids.map((id) => [id, needs.get(id)!.filter((p) => here.has(p) && depth(p) < depth(id)).sort((a, b) => depth(b) - depth(a))[0]]));
  const kids = (id: string) => ids.filter((k) => parent.get(k) === id);
  const size = (id: string): number => kids(id).reduce((n, k) => n + size(k), 1);
  const cells: Cell[] = [], taken = new Set<string>();
  const put = (id: string, line: number, col: number) => {
    taken.add(`${line} ${col}`);
    cells.push({ id, line, col, ...(parent.get(id) ? { parent: parent.get(id)! } : {}) });
    return cells.at(-1)!;
  };
  const free = (from: number): [number, number] => {
    for (let line = from;; line++) for (let col = 0; col < COLS; col++) if (!taken.has(`${line} ${col}`)) return [line, col];
  };
  const grow = (at: Cell) => {
    const next = kids(at.id).sort((a, b) => size(a) - size(b));
    if (next.length === 1 && at.col < COLS - 1 && !taken.has(`${at.line} ${at.col + 1}`)) return grow(put(next[0], at.line, at.col + 1));
    next.map((id) => put(id, ...free(at.line + 1))).forEach(grow);
  };
  const roots = ids.filter((id) => !parent.get(id)).sort((a, b) => size(b) - size(a));
  for (const id of roots) grow(put(id, ...free(0)));
  return cells;
}

const planned = new WeakMap<Rules, Plan>();

export function treePlan(rules: Rules): Plan {
  let out = planned.get(rules);
  if (out) return out;
  const ages = [...new Set(rules.unlocks.map((u) => ageOf(rules, u)))].sort((a, b) => a - b);
  const needs = new Map(rules.unlocks.map((u) => [u.id, directParents(rules, u)]));
  const list = ages.map((age): AgePlan => {
    const here = rules.unlocks.filter((u) => ageOf(rules, u) === age), ids = new Set(here.map((u) => u.id));
    const panels = PANELS.map((id): PanelPlan => {
      const mine = here.filter((u) => panelOf(rules, u) === id);
      const heads = mine.flatMap((u) => {
        const b = quarterBuild(rules, u);
        return b ? [{ id: u.id, name: b.name }] : [];
      });
      const cells = grid(mine.filter((u) => !quarterBuild(rules, u)).map((u) => u.id), needs);
      return { id, heads, cells, lines: Math.max(0, ...cells.map((c) => c.line + 1)) };
    });
    return { age, panels, edges: here.flatMap((u) => needs.get(u.id)!.filter((p) => ids.has(p)).map((p): [string, string] => [p, u.id])) };
  });
  planned.set(rules, out = { ages: list });
  return out;
}

/** Between two cards. */
export const CARD_GAP = 28;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** A composed building, in the title of its panel. */
  head?: boolean;
}

export interface PanelBox extends Box {
  id: PanelId;
  /** Nothing stands in it in this age: its title alone, faint. */
  empty: boolean;
}

export interface Cards {
  /** The zoom at which a card fills the view: the same for every age. */
  z: number;
  /** The size of every card. */
  card: Size;
  /** A phone: the panels in one column. */
  narrow: boolean;
  bands: { age: number; x: number; y: number; w: number; h: number; panels: PanelBox[] }[];
  nodes: Record<string, Box>;
  /** The arrows seen at rest, each inside one panel. */
  links: { from: string; to: string; d: string }[];
  edges: [string, string][];
  w: number;
  h: number;
}

/** How wide the title of a composed building is. */
const pill = (name: string, room: number) => Math.min(room - 12, Math.ceil(44 + 6 * name.length));
/** Does the first composed building stand beside the panel's name. */
const beside = (p: PanelPlan, width: number) => !!p.heads.length && pill(p.heads[0].name, width) + 8.2 * PANEL_NAME[p.id].length + 42 <= width;
/** The lines the title takes under the panel's name. */
const under = (p: PanelPlan, width: number) => p.heads.length - (beside(p, width) ? 1 : 0);
const high = (p: PanelPlan, width: number) => HEAD + under(p, width) * ROW + (p.lines ? p.lines * LINE + 4 : 0);

/** The arrow of a panel from a tile to one right of it or under it (`col`: the parent's), through the gaps only. */
function arrow(panel: Box, step: number, tile: number, a: Box, b: Box, col: number): string {
  const ax = a.x + a.w / 2, bx = b.x + b.w / 2;
  if (b.y === a.y) return `M${a.x + a.w + 1},${a.y + a.h / 2} H${b.x - 1}`;
  const bus = b.y - 8;
  if (b.y - a.y <= LINE) return `M${ax},${a.y + a.h} V${bus} H${bx} V${b.y - 1}`;
  // lines in between: one trunk for all the children down there, in the gap beside the parent's column
  const way = panel.x + PAD + Math.max(1, col) * step - (step - tile) / 2;
  return `M${ax},${a.y + a.h} V${a.y + a.h + 3} H${way} V${bus} H${bx} V${b.y - 1}`;
}

/** A line of the chosen one's chain between two tiles of a card, drawn behind the tiles. */
export function curve(a: Box, b: Box): string {
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  if (Math.abs(bx - ax) < 20) return `M${ax},${ay} V${by + (by < ay ? 1 : -1) * (b.h / 2 + 1)}`;
  const s = Math.sign(bx - ax), x1 = ax + s * a.w / 2, x2 = bx - s * (b.w / 2 + 1);
  return `M${x1},${ay} C${x1 + s * 40},${ay} ${x2 - s * 40},${by} ${x2},${by}`;
}

/**
 * The cards of the ages for a view this big (its margins taken off): a card is the view, so an age is seen whole; from
 * far (`far`), so low that two are, each under its age's name. On a phone one column of panels, moved up and down. Pure.
 */
export function treeCards(rules: Rules, room: Size, scale = 1, far = false): Cards {
  const plan = treePlan(rules), narrow = room.w > 0 && room.w < 600;
  const columns = narrow ? [PANELS] : COLUMNS, top = far ? NAME : 0;
  const width = narrow ? Math.max(330, Math.floor(room.w)) : WIDTH;
  const panelW = Math.floor((width - GAP * (columns.length + 1)) / columns.length);
  const tile = narrow ? SIZES.phoneTileW : SIZES.tileW, step = (panelW - 2 * PAD - tile) / (COLS - 1);
  const least = top + Math.max(...plan.ages.flatMap((a) => columns.map((ids) => ids.reduce((t, id) => t + high(a.panels.find((p) => p.id === id)!, panelW) + GAP, GAP))));
  const fit = (cards: number) => Math.min(room.w / width, room.h / (cards * least + (cards - 1) * CARD_GAP)) || 1;
  const z = narrow ? (far ? 0.5 : scale) : far ? Math.min(1, fit(2)) : Math.max(LEVELS[0] - 0.01, Math.min(1.2, fit(1) / scale)) * scale;
  const card = { w: width, h: narrow || far || !room.h ? least : Math.max(least, Math.floor(room.h / z)) };
  const out: Cards = { z, card, narrow, bands: [], nodes: {}, links: [], edges: plan.ages.flatMap((a) => a.edges), w: card.w, h: plan.ages.length * (card.h + CARD_GAP) - CARD_GAP };
  plan.ages.forEach((a, i) => {
    const y0 = i * (card.h + CARD_GAP), panels: PanelBox[] = [];
    columns.forEach((ids, c) => {
      let y = y0 + top + GAP;
      for (const id of ids) {
        const p = a.panels.find((x) => x.id === id)!;
        const box: PanelBox = { id, x: GAP + c * (panelW + GAP), y, w: panelW, h: high(p, panelW), empty: !p.lines && !p.heads.length };
        panels.push(box);
        y += box.h + GAP;
        const first = beside(p, panelW) ? 1 : 0;
        p.heads.forEach((head, k) => {
          const w = pill(head.name, panelW);
          out.nodes[head.id] = { x: box.x + panelW - 6 - w, y: box.y + (k < first ? 4 : HEAD - 2 + (k - first) * ROW), w, h: 26, head: true };
        });
        const tiles = box.y + HEAD + under(p, panelW) * ROW + 1;
        for (const cell of p.cells) out.nodes[cell.id] = { x: box.x + PAD + cell.col * step, y: tiles + cell.line * LINE, w: tile, h: TILE };
        for (const cell of p.cells) {
          const from = cell.parent ? p.cells.find((c) => c.id === cell.parent)! : undefined;
          if (from) out.links.push({ from: from.id, to: cell.id, d: arrow(box, step, tile, out.nodes[from.id], out.nodes[cell.id], from.col) });
        }
      }
    });
    out.bands.push({ age: a.age, x: 0, y: y0, w: card.w, h: card.h, panels });
  });
  return out;
}

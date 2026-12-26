/**
 * Where everything of the research window's tree goes: a card per age, all of one size,
 * one under another, each with the same panels at the same places (panels.ts). Three columns of panels, one on a phone;
 * a panel is as high as what it holds: its researches on three columns of tiles, what is needed before what needs it, and a composed building as one
 * tile as wide as the panel, under the tiles it needs and over the others; under it its pieces, researches or not
 * (pieces.ts). At rest an arrow stays inside its panel. A card too high for the view is moved up and down. Pure.
 */
import { ageOf } from "@iso-engine/game/research.ts";
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { directParents } from "../researchTree.ts";
import { LEVELS, type Size } from "../treeView.ts";
import { homeOf, isMonument, placeOf, quarterBuild, quarterPieces } from "./pieces.ts";
import { isCityWide } from "./kinds.ts";
import { COLUMNS, type PanelId, PANELS } from "./panels.ts";

/**
 * A card's width; around the panels and inside them; a title; a line of tiles and a tile; the tile of a composed
 * building; the age's name over a card seen from far.
 */
export const SIZES = { w: 946, gap: 12, pad: 10, head: 34, line: 61, tileW: 80, tileH: 50, phoneTileW: 96, quarterH: 52, name: 30 };
const { w: WIDTH, gap: GAP, pad: PAD, head: HEAD, line: LINE, tileH: TILE, quarterH: QUARTER, name: NAME } = SIZES;
/** Between a line of tiles, or a composed building, and what is under it. */
const UNDER = LINE - TILE;
/** Across, the tiles of a panel. */
const COLS = 3;

export interface Cell {
  id: string;
  col: number;
  line: number;
  /** The one of its panel its arrow comes from. */
  parent?: string;
}

/** Some tiles of a panel on their own grid and, under them, the composed building that needs them and its pieces. */
export interface Block {
  cells: Cell[];
  lines: number;
  quarter?: string;
  /** Under the composed building: its pieces with no research, then those with one, and what they need. */
  pieces: string[];
  under: Cell[];
  underLines: number;
}

export interface PanelPlan {
  id: PanelId;
  /** Top to bottom. */
  blocks: Block[];
}

export interface AgePlan {
  age: number;
  /** Every panel, in the order of PANELS. */
  panels: PanelPlan[];
  /** Every need met inside the card: from what is needed to what needs it. */
  edges: [string, string][];
}

export interface Plan {
  ages: AgePlan[];
}

export { quarterBuild };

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

/** Everything needed before a research. */
function before(id: string, needs: Map<string, string[]>): Set<string> {
  const out = new Set<string>(), todo = [...needs.get(id)!];
  while (todo.length) {
    const p = todo.pop()!;
    if (!out.has(p)) out.add(p), todo.push(...needs.get(p)!);
  }
  return out;
}

/**
 * A panel top to bottom: each composed building (the needed one first) under the tiles of the panel it needs (its real
 * `needs`: "one of these workshops" puts nothing above it) and over its pieces, then the other tiles.
 */
function blocks(rules: Rules, mine: UnlockDef[], needs: Map<string, string[]>): Block[] {
  const real = new Map(rules.unlocks.map((u) => [u.id, u.needs ?? []]));
  const big = mine.filter((u) => quarterBuild(rules, u)).map((u) => ({ id: u.id, needs: before(u.id, real) })).sort((a, b) => a.needs.size - b.needs.size);
  const here = new Set(big.map((q) => q.id));
  // what serves the whole city stands last, under everything of the quarter
  const city = mine.filter((u) => isCityWide(rules, u)).map((u) => u.id);
  let left = mine.filter((u) => !quarterBuild(rules, u) && !city.includes(u.id)).map((u) => u.id);
  /** The quarter of this panel a tile is a piece of. */
  const home = (id: string) => [homeOf(rules, id)?.quarter.id].find((q) => q !== undefined && here.has(q));
  const take = (test: (id: string) => boolean) => {
    const out = left.filter(test);
    left = left.filter((id) => !out.includes(id));
    return out;
  };
  const lines = (cells: Cell[]) => Math.max(0, ...cells.map((c) => c.line + 1));
  const block = (ids: string[], quarter?: string, under: string[] = []): Block => {
    const cells = grid(ids, needs), below = grid(under, needs);
    const pieces = quarterPieces(rules).filter((p) => p.quarter.id === quarter).map((p) => p.id);
    return { cells, lines: lines(cells), ...(quarter ? { quarter } : {}), pieces, under: below, underLines: lines(below) };
  };
  const out = big.map((q) => {
    const above = take((id) => q.needs.has(id) && !home(id));
    const own = left.filter((id) => home(id) === q.id), asked = new Set(own.flatMap((id) => [...before(id, real)]));
    return block(above, q.id, take((id) => own.includes(id) || asked.has(id) && !home(id)));
  });
  if (left.length) out.push(block(left));
  // its arrows follow the real needs alone
  if (city.length) {
    const cells = grid(city, real);
    out.push({ cells, lines: lines(cells), pieces: [], under: [], underLines: 0 });
  }
  return out;
}

/** A panel with several monuments of one age ends with them, side by side: they finish it. */
function ended(rules: Rules, mine: UnlockDef[], needs: Map<string, string[]>): Block[] {
  const last = mine.filter((u) => isMonument(rules, u));
  if (last.length < 2) return blocks(rules, mine, needs);
  const cells = last.map((u, i): Cell => ({ id: u.id, col: i % COLS, line: Math.floor(i / COLS) }));
  return [...blocks(rules, mine.filter((u) => !last.includes(u)), needs), { cells, lines: Math.ceil(cells.length / COLS), pieces: [], under: [], underLines: 0 }];
}

export function treePlan(rules: Rules): Plan {
  let out = planned.get(rules);
  if (out) return out;
  const cards = [...new Set(rules.unlocks.map((u) => ageOf(rules, u)))].sort((a, b) => a - b);
  const needs = new Map(rules.unlocks.map((u) => [u.id, directParents(rules, u)]));
  const list = cards.map((age): AgePlan => {
    const here = rules.unlocks.filter((u) => ageOf(rules, u) === age), ids = new Set(here.map((u) => u.id));
    const panels = PANELS.map((id): PanelPlan => ({ id, blocks: ended(rules, here.filter((u) => placeOf(rules, u) === id), needs) }));
    return { age, panels, edges: here.flatMap((u) => needs.get(u.id)!.filter((p) => ids.has(p)).map((p): [string, string] => [p, u.id])) };
  });
  planned.set(rules, out = { ages: list });
  return out;
}

/** A card seen whole at this zoom or more. */
const WHOLE = 0.9;
/** From far, never smaller than this. */
const FAR = 0.45;
/** Between two cards. */
export const CARD_GAP = 28;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** A composed building, as wide as its panel. */
  quarter?: boolean;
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
  /** A card is too high to be seen whole and still read: it is moved up and down. */
  tall: boolean;
  bands: { age: number; x: number; y: number; w: number; h: number; panels: PanelBox[] }[];
  nodes: Record<string, Box>;
  /** The arrows seen at rest, each inside one panel. */
  links: { from: string; to: string; d: string }[];
  edges: [string, string][];
  w: number;
  h: number;
}

const high = (p: PanelPlan) => HEAD + (p.blocks.length ? p.blocks.reduce((t, b) => t + b.lines * LINE + (b.quarter ? QUARTER + UNDER : 0) + (Math.ceil(b.pieces.length / COLS) + b.underLines) * LINE, 0) : 0);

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

/**
 * An arrow down to a composed building, or past one (`others`: what else stands in the panel): straight when nothing is
 * in the way, else by the gap beside its column, or by the panel's side to pass a composed building.
 */
function around(panel: Box, step: number, tile: number, a: Box, b: Box, col: number, others: Box[]): string {
  const ax = a.x + a.w / 2, bx = b.quarter ? ax : b.x + b.w / 2;
  const between = others.filter((o) => o.y > a.y && o.y < b.y);
  if (b.quarter && !between.some((o) => o.x < ax && o.x + o.w > ax)) return `M${ax},${a.y + a.h} V${b.y - 1}`;
  // on the very next line: nothing to go round
  if (!between.length) return `M${ax},${a.y + a.h} V${b.y - 8} H${bx} V${b.y - 1}`;
  const way = between.some((o) => o.quarter) ? panel.x + PAD / 2 : panel.x + PAD + Math.max(1, col) * step - (step - tile) / 2;
  return `M${ax},${a.y + a.h} V${a.y + a.h + 3} H${way} V${b.y - 8} H${bx} V${b.y - 1}`;
}

/** A line of the chosen one's chain between two tiles of a card, drawn behind the tiles. */
export function curve(a: Box, b: Box): string {
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  // a composed building over or under the other: from its top or bottom, as near as it can
  if ((a.quarter || b.quarter) && a.x < b.x + b.w && b.x < a.x + a.w) {
    const x1 = a.quarter ? Math.max(a.x + 12, Math.min(a.x + a.w - 12, bx)) : ax, x2 = b.quarter ? Math.max(b.x + 12, Math.min(b.x + b.w - 12, ax)) : bx;
    const s = by < ay ? -1 : 1, y1 = ay + s * a.h / 2, y2 = by - s * (b.h / 2 + 1);
    return `M${x1},${y1} C${x1},${y1 + s * 20} ${x2},${y2 - s * 20} ${x2},${y2}`;
  }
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
  const least = top + Math.max(...plan.ages.flatMap((a) => columns.map((ids) => ids.reduce((t, id) => t + high(a.panels.find((p) => p.id === id)!) + GAP, GAP))));
  const fit = (cards: number) => Math.min(room.w / width, room.h / (cards * least + (cards - 1) * CARD_GAP)) || 1;
  // under this the names are hard to read: the card keeps the width of the view and is moved up and down
  const tall = !narrow && !far && !!room.h && fit(1) < WHOLE;
  const z = narrow ? (far ? 0.5 : scale) : far ? Math.min(1, Math.max(FAR, fit(2))) : tall ? Math.min(1, room.w / width / scale) * scale : Math.max(LEVELS[0] - 0.01, Math.min(1.2, fit(1) / scale)) * scale;
  const card = { w: width, h: narrow || far || tall || !room.h ? least : Math.max(least, Math.floor(room.h / z)) };
  const out: Cards = { z, card, narrow, tall, bands: [], nodes: {}, links: [], edges: plan.ages.flatMap((a) => a.edges), w: card.w, h: plan.ages.length * (card.h + CARD_GAP) - CARD_GAP };
  plan.ages.forEach((a, i) => {
    const y0 = i * (card.h + CARD_GAP), panels: PanelBox[] = [];
    columns.forEach((ids, c) => {
      let y = y0 + top + GAP;
      for (const id of ids) {
        const p = a.panels.find((x) => x.id === id)!;
        const box: PanelBox = { id, x: GAP + c * (panelW + GAP), y, w: panelW, h: high(p), empty: !p.blocks.length };
        panels.push(box);
        y += box.h + GAP;
        const parents = new Map<string, string[]>(), placed: { id: string; col: number; parent?: string; block: number }[] = [];
        const pieces: Box[] = [];
        let y1 = box.y + HEAD + 1;
        const lay = (cells: Cell[], block: number) => {
          for (const cell of cells) {
            out.nodes[cell.id] = { x: box.x + PAD + cell.col * step, y: y1 + cell.line * LINE, w: tile, h: TILE };
            placed.push({ ...cell, block });
          }
        };
        p.blocks.forEach((b, k) => {
          lay(b.cells, 3 * k);
          y1 += b.lines * LINE;
          if (!b.quarter) return;
          out.nodes[b.quarter] = { x: box.x + PAD, y: y1, w: panelW - 2 * PAD, h: QUARTER, quarter: true };
          placed.push({ id: b.quarter, col: 0, block: 3 * k + 1 });
          y1 += QUARTER + UNDER;
          b.pieces.forEach((id, i) => pieces.push(out.nodes[id] = { x: box.x + PAD + (i % COLS) * step, y: y1 + Math.floor(i / COLS) * LINE, w: tile, h: TILE }));
          y1 += Math.ceil(b.pieces.length / COLS) * LINE;
          lay(b.under, 3 * k + 2);
          y1 += b.underLines * LINE;
        });
        for (const [from, to] of out.edges) if (out.nodes[to]) parents.set(to, [...parents.get(to) ?? [], from]);
        const link = (from: string, to: string, d: string) => out.links.push({ from, to, d });
        const others = (a: string, b: string) => [...placed.filter((c) => c.id !== a && c.id !== b).map((c) => out.nodes[c.id]), ...pieces];
        placed.forEach((c, k) => {
          const to = out.nodes[c.id], earlier = placed.slice(0, k);
          const way = (from: (typeof placed)[number]) => link(from.id, c.id, around(box, step, tile, out.nodes[from.id], to, from.col, others(from.id, c.id)));
          // every need of a composed building that stands over it
          if (to.quarter) return earlier.filter((e) => parents.get(c.id)?.includes(e.id)).forEach(way);
          const same = c.parent ? placed.find((e) => e.id === c.parent)! : undefined;
          if (same) return link(same.id, c.id, arrow(box, step, tile, out.nodes[same.id], to, same.col));
          // a need left over a composed building; the composed building itself draws no arrow to its pieces
          const far = earlier.findLast((e) => e.block < c.block && !out.nodes[e.id].quarter && parents.get(c.id)?.includes(e.id));
          if (far) way(far);
        });
      }
    });
    out.bands.push({ age: a.age, x: 0, y: y0, w: card.w, h: card.h, panels });
  });
  return out;
}

/**
 * Where everything of the research window's tree goes: a card per age, all of one size, one under another; in a card one block per
 * group (researchGroups) and one for the lone researches, the blocks in stacks chosen so the band fills the screen at
 * a readable size. In a block what comes first is on the left, and the pieces that need no research are small squares
 * under it. A link is a plain curve from a research to the one after it, drawn behind everything. Pure, found once per
 * rules.
 */
import { ageOf } from "@iso-engine/game/research.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { directParents } from "../researchTree.ts";
import { LEVELS, type Size } from "../treeView.ts";
import { type Group, researchGroups } from "./groups.ts";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The big research of a group, over its pieces. */
  head?: boolean;
}

export interface Band {
  age: number;
  w: number;
  h: number;
  nodes: Record<string, Box>;
  frames: (Box & { id: string })[];
  links: { from: string; to: string; d: string }[];
}

/** A research, the gaps, a block's padding, a group's header, between blocks, the age's title, a piece's square. */
export const SIZES = { w: 138, h: 52, gx: 10, gy: 10, pad: 8, head: 50, between: 16, title: 40, piece: 42, pieceGap: 6 };
const { w: W, h: H, gx: GX, gy: GY, pad: PAD, head: HH, between: BG, title: TITLE, piece: PS, pieceGap: PG } = SIZES;
/** The room a band should fill: the card of an age in a 1280 x 800 window. */
const AIM = { w: 1068, h: 690 };

interface Block {
  head?: Group;
  /** Its researches, and the pieces that need none. */
  items: string[];
  pieces: string[];
  par: Map<string, string[]>;
}

interface Shape {
  /** Size of the whole block. */
  w: number;
  h: number;
  rows: number;
  cols: number;
  at: Map<string, [number, number]>;
}

/** The pieces in rows under a block this wide: how many across, and the height they take. */
function strip(count: number, width: number): { across: number; h: number } {
  const across = Math.max(1, Math.floor((width + PG) / (PS + PG)));
  return { across, h: count ? Math.ceil(count / across) * (PS + PG) - PG : 0 };
}

/** A block `n` nodes wide, or null when its chains do not fit: what comes first on the left. */
function shape(b: Block, n: number): Shape | null {
  const at = new Map<string, [number, number]>();
  const sized = (rows: number): Shape => {
    const w = n * (W + GX) - GX, h = rows * (H + GY) - GY;
    if (!b.head) return { w: w + 2 * PAD, h: h + 2 * PAD, rows, cols: n, at };
    const under = strip(b.pieces.length, w).h;
    return { w: w + 2 * PAD, h: HH + (rows ? GY + h : 0) + (under ? GY + under : 0) + 2 * PAD, rows, cols: n, at };
  };
  if (!b.items.length) return sized(0);
  const chained = b.items.filter((i) => b.par.get(i)!.length || b.items.some((j) => b.par.get(j)!.includes(i)));
  const depths = new Map<string, number>();
  const depth = (i: string): number => {
    if (!depths.has(i)) depths.set(i, Math.max(-1, ...b.par.get(i)!.map(depth)) + 1);
    return depths.get(i)!;
  };
  if (chained.some((i) => depth(i) >= n)) return null;
  const after = (i: string): number => Math.max(0, ...b.items.filter((j) => b.par.get(j)!.includes(i)).map((j) => after(j) + 1));
  for (let rows = Math.ceil(b.items.length / n); rows <= b.items.length; rows++) {
    const cols = Array.from({ length: n }, () => [] as string[]);
    const count = (c: number) => cols[c].filter(Boolean).length;
    const put = (i: string, c: number, r: number) => (cols[c][r] = i, at.set(i, [c, r]));
    at.clear();
    let ok = true;
    for (const i of [...chained].sort((a, c) => depth(a) - depth(c) || after(c) - after(a))) {
      const up = b.par.get(i)!;
      let c = Math.max(0, ...up.map((p) => at.get(p)![0] + 1));
      const max = n - 1 - after(i);
      while (c <= max && count(c) >= rows) c++;
      if (c > max) {
        ok = false;
        break;
      }
      // beside its parents, else the nearest free row
      const wish = up.length ? Math.round(up.reduce((s, p) => s + at.get(p)![1], 0) / up.length) : 0;
      for (let k = 0;; k++) {
        const r = [wish + k, wish - k].find((x) => x >= 0 && x < rows && !cols[c][x]);
        if (r === undefined) continue;
        put(i, c, r);
        break;
      }
    }
    if (!ok) continue;
    // the lone ones at the end of the emptiest columns
    for (const i of b.items.filter((i) => !chained.includes(i))) {
      const free = cols.map((_, k) => k).filter((k) => count(k) < rows).sort((a, c) => count(a) - count(c) || a - c)[0];
      if (free === undefined) {
        ok = false;
        break;
      }
      let r = 0;
      while (cols[free][r]) r++;
      put(i, free, r);
    }
    if (ok) return sized(Math.max(...[...at.values()].map(([, r]) => r)) + 1);
  }
  return null;
}

/** The shapes of a block worth looking at: none both as wide and as high as another. */
function shapes(b: Block): Shape[] {
  const all: Shape[] = [];
  for (let n = 1; n <= Math.max(1, Math.min(9, b.items.length)); n++) {
    const s = shape(b, n);
    // `shape` fills its own map: kept as it is
    if (s) all.push(s);
  }
  return all.filter((s, i) => !all.some((o, j) => o.w <= s.w && o.h <= s.h && (o.w < s.w || o.h < s.h || j < i)));
}

/** A way of choosing the shapes of one stack of blocks: its width, its height, the shape of each. */
interface Pick {
  w: number;
  h: number;
  shapes: Shape[];
}

/** For each width a stack may have, the shortest it can be. */
function stackPicks(all: Shape[][]): Pick[] {
  const widths = [...new Set(all.flat().map((s) => s.w))].sort((a, b) => a - b), out: Pick[] = [];
  for (const limit of widths) {
    const chosen = all.map((list) => list.filter((s) => s.w <= limit).sort((a, b) => a.h - b.h || a.w - b.w)[0]);
    if (chosen.some((s) => !s)) continue;
    const pick = { w: Math.max(...chosen.map((s) => s.w)), h: chosen.reduce((n, s) => n + s.h + BG, -BG), shapes: chosen };
    if (!out.length || pick.h < out.at(-1)!.h) out.push(pick);
  }
  return out;
}

/** The ways to share `n` blocks out in stacks, left to right. With many blocks, their order is kept. */
function partitions(n: number): number[][][] {
  const all = [...Array(n).keys()];
  if (n > 6) return Array.from({ length: 1 << (n - 1) }, (_, cut) => all.reduce((out, k) => (k && (cut >> (k - 1)) & 1 ? out.push([k]) : (out[0] ? out.at(-1)!.push(k) : out.push([k])), out), [] as number[][]));
  const walk = (left: number[]): number[][][] => {
    if (!left.length) return [[]];
    const out: number[][][] = [];
    for (let mask = 1; mask < 1 << left.length; mask++) {
      const first = left.filter((_, i) => mask >> i & 1), rest = left.filter((_, i) => !(mask >> i & 1));
      for (const tail of walk(rest)) out.push([first, ...tail]);
    }
    return out;
  };
  return walk(all);
}

/** The blocks of an age in stacks: readable first, then links going forward, then small. */
function arrange(blocks: Block[], deps: [number, number][], loose: number) {
  const each = blocks.map(shapes), stacks = new Map<string, Pick[]>();
  const picks = (st: number[]) => {
    const key = st.join();
    let out = stacks.get(key);
    if (!out) stacks.set(key, out = stackPicks(st.map((k) => each[k])));
    return out;
  };
  let best: { score: number; w: number; h: number; stacks: number[][]; picks: Pick[] } | undefined;
  for (const split of partitions(blocks.length)) {
    // the lone researches open the age
    if (loose >= 0 && blocks.length > 1 && !split[0].includes(loose)) continue;
    const where: number[] = [];
    split.forEach((st, x) => st.forEach((k) => where[k] = x));
    const penalty = deps.reduce((n, [a, b]) => n + (where[b] < where[a] ? 0.16 : where[b] === where[a] ? 0.025 : (where[b] - where[a] - 1) * 0.008), 0);
    const lists = split.map(picks);
    for (const limit of new Set(lists.flat().map((p) => p.h))) {
      const chosen = lists.map((l) => l.find((p) => p.h <= limit));
      if (chosen.some((p) => !p)) continue;
      const w = chosen.reduce((n, p) => n + p!.w + BG, 2 * PAD - BG), h = Math.max(...chosen.map((p) => p!.h)) + TITLE + PAD + 8;
      const score = Math.min(1, AIM.w / w, AIM.h / h) - penalty - w * h / 1e8;
      if (!best || score > best.score) best = { score, w, h, stacks: split, picks: chosen as Pick[] };
    }
  }
  return best!;
}

/** The narrowest a band is, so its title can be read. */
const MIN_BAND = 300;

function band(rules: Rules, age: number): Band {
  const groups = researchGroups(rules).filter((g) => g.age === age), grouped = new Set(researchGroups(rules).flatMap((g) => [g.id, ...g.members.map((m) => m.id)]));
  const here = rules.unlocks.filter((u) => ageOf(rules, u) === age), parents = new Map(here.map((u) => [u.id, directParents(rules, u)]));
  const block = (ids: string[], head?: Group): Block => {
    const items = ids.filter((i) => !i.includes(":"));
    return { items, pieces: ids.filter((i) => i.includes(":")), ...(head ? { head } : {}), par: new Map(items.map((i) => [i, (parents.get(i) ?? []).filter((p) => items.includes(p))])) };
  };
  const blocks = groups.map((g) => block(g.members.map((m) => m.id), g));
  const alone = here.filter((u) => !grouped.has(u.id)).map((u) => u.id);
  if (alone.length) blocks.push(block(alone));
  const indexOf = (id: string) => blocks.findIndex((b) => b.head?.id === id || b.items.includes(id));
  const deps = here.flatMap((u) => parents.get(u.id)!.flatMap((p): [number, number][] => {
    const a = indexOf(p), b = indexOf(u.id);
    return a >= 0 && b >= 0 && a !== b ? [[a, b]] : [];
  }));
  const best = arrange(blocks, deps, alone.length ? blocks.length - 1 : -1);
  const width = Math.max(best.w, MIN_BAND);
  const out: Band = { age, w: width, h: best.h, nodes: {}, frames: [], links: [] };
  let x = PAD + (width - best.w) / 2;
  best.stacks.forEach((stack, n) => {
    const pick = best.picks[n];
    let y = TITLE;
    stack.forEach((k, i) => {
      const b = blocks[k], s = pick.shapes[i], w = b.head ? pick.w : s.w;
      const inner = s.rows ? s.cols * (W + GX) - GX : w - 2 * PAD;
      const left = x + (b.head ? (w - inner) / 2 : (pick.w - inner) / 2);
      if (b.head) {
        out.frames.push({ id: b.head.id, x, y, w, h: s.h });
        out.nodes[b.head.id] = { x: x + PAD, y: y + PAD, w: w - 2 * PAD, h: HH, head: true };
      }
      const off = b.head ? PAD + HH + GY : PAD;
      for (const id of b.items) {
        const [c, r] = s.at.get(id)!;
        out.nodes[id] = { x: Math.round(left + c * (W + GX)), y: y + off + r * (H + GY), w: W, h: H };
      }
      const { across } = strip(b.pieces.length, w - 2 * PAD), top = y + off + (s.rows ? s.rows * (H + GY) : 0);
      const start = x + (w - (Math.min(across, b.pieces.length) * (PS + PG) - PG)) / 2;
      b.pieces.forEach((id, k) => out.nodes[id] = { x: Math.round(start + (k % across) * (PS + PG)), y: top + Math.floor(k / across) * (PS + PG), w: PS, h: PS });
      y += s.h + BG;
    });
    x += pick.w + BG;
  });
  out.links = Object.keys(out.nodes).flatMap((to) => (parents.get(to) ?? []).flatMap((from) => {
    const p = out.nodes[from], n = out.nodes[to];
    return p && n ? [{ from, to, d: curve(p, n) }] : [];
  }));
  return out;
}

/** From the side of the parent to the side of the child; one above the other, from its bottom or top. */
function curve(a: Box, b: Box): string {
  if (b.x >= a.x + a.w) {
    const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, bend = Math.min(60, (x2 - x1) / 2 + 8);
    return `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`;
  }
  const down = b.y > a.y, x1 = a.x + a.w / 2, y1 = down ? a.y + a.h : a.y, x2 = b.x + b.w / 2, y2 = down ? b.y : b.y + b.h, mid = (y1 + y2) / 2;
  return `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`;
}

const laid = new WeakMap<Rules, Band[]>();

export function treeBands(rules: Rules): Band[] {
  let out = laid.get(rules);
  if (!out) laid.set(rules, out = [...new Set(rules.unlocks.map((u) => ageOf(rules, u)))].sort((a, b) => a - b).map((a) => band(rules, a)));
  return out;
}

/** Between two cards. */
export const CARD_GAP = 28;

export interface Cards {
  /** The zoom at which a card fills the view: the same for every age. */
  z: number;
  /** The size of every card. */
  card: Size;
  /** `content`: from where to where its tiles go, across. */
  bands: { age: number; x: number; y: number; w: number; h: number; content: { x: number; w: number } }[];
  nodes: Record<string, Box>;
  frames: (Box & { id: string })[];
  links: { from: string; to: string; d: string; dx: number; dy: number }[];
  w: number;
  h: number;
}

/**
 * The cards of the ages for a view this big (its margins taken off): as wide and high as the fullest age asks, stretched
 * to the shape of the view; what an age holds is centred in its card, at the same tile size everywhere. Pure.
 */
export function treeCards(rules: Rules, room: Size, scale = 1): Cards {
  const list = treeBands(rules);
  const base = { w: Math.max(...list.map((b) => b.w)), h: Math.max(...list.map((b) => b.h)) };
  const z = Math.max(LEVELS[0] * scale, Math.min(1.2 * scale, room.w / base.w, room.h / base.h));
  const card = { w: Math.max(base.w, Math.floor(room.w / z)), h: Math.max(base.h, Math.floor(room.h / z)) };
  const out: Cards = { z, card, bands: [], nodes: {}, frames: [], links: [], w: card.w, h: list.length * (card.h + CARD_GAP) - CARD_GAP };
  list.forEach((b, i) => {
    const y = i * (card.h + CARD_GAP), dx = Math.round((card.w - b.w) / 2), dy = y + Math.round((card.h - b.h) / 2);
    for (const [id, p] of Object.entries(b.nodes)) out.nodes[id] = { ...p, x: p.x + dx, y: p.y + dy };
    out.frames.push(...b.frames.map((f) => ({ ...f, x: f.x + dx, y: f.y + dy })));
    out.links.push(...b.links.map((l) => ({ ...l, dx, dy })));
    const across = Object.values(b.nodes), left = Math.min(...across.map((n) => n.x));
    out.bands.push({ age: b.age, x: 0, y, w: card.w, h: card.h, content: { x: dx + left, w: Math.max(...across.map((n) => n.x + n.w)) - left } });
  });
  return out;
}

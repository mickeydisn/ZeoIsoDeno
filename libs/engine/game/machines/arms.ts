/**
 * The arms the player places (builds with `arm`): one tile, turned with R. An arm takes one piece from the tile
 * behind it (a belt, a workshop, a mine, a reserve) and sets it on the tile in front (a belt, or a building that
 * can take it). By hand crank it is slow; with steam (generator by the paths) or current (pole) it is four times faster.
 *
 * With an item picked in its window (conf.only) it sorts: it takes that one alone.
 *
 *   placed.arm: { k, item? }   k: 0 over the back, 1 over the front; item: the piece in the claw
 */
import { insert } from "./beltLine.ts";
import { layoutSig, remember } from "./beltLayout.ts";
import { give, offered, roomFor } from "./beltEnds.ts";
import type { Ctx } from "../ctx.ts";
import { isOff } from "../conf.ts";
import { tileKey } from "../roads/graph.ts";
import { currentAt, currentFactor, needOf } from "../current/current.ts";
import { quarterOfPlaced } from "../quarters/bonus.ts";
import { builtOf } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { takeFrom } from "../goods/piles.ts";
import type { Belt, BeltPiece, GameState, Placed, Rules } from "../types.ts";
import { accepts } from "../goods/stacks.ts";

/** Seconds of one swing there and back: by the crank, and with full power. */
export const ARM_SECONDS = { hand: 4, power: 1 };

/** The front of an arm for each quarter turn (the same turn as its drawing). */
const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];

/** The tile behind an arm (it takes there) and the tile in front (it puts there). */
export function armEnds(p: Placed): { back: string; front: string } {
  const [dx, dy] = FRONT[((Math.round(p.r) % 4) + 4) % 4], { x, y } = p.cells[0];
  return { back: tileKey(x - dx, y - dy), front: tileKey(x + dx, y + dy) };
}

export const isArm = (rules: Rules, p: Placed) => !!buildOf(rules, p.build)?.arm;

/** The arms that are built and on. */
export const armsOf = (s: GameState, rules: Rules) => builtOf(s, rules, "arm").filter((p) => !isOff(p));

/** How much current the arm gets (0: the crank alone): from its quarter, else from what is near it. */
export function armPower(s: GameState, rules: Rules, p: Placed): number {
  const q = quarterOfPlaced(s, p);
  return q && needOf(rules, q) ? currentFactor(s, rules, p) : currentAt(s, rules, p.cells[0]);
}

/** The place in `s.placed` of the building (not an arm) on each tile. */
function tilesOf(s: GameState, rules: Rules): Map<string, number> {
  const out = new Map<string, number>();
  s.placed.forEach((p, n) => {
    if (!p.built || isOff(p) || isArm(rules, p)) return;
    for (const c of p.cells) if (!out.has(tileKey(c.x, c.y))) out.set(tileKey(c.x, c.y), n);
  });
  return out;
}

export function stepArms(c: Ctx, dt: number) {
  const { s, rules } = c;
  const arms = armsOf(s, rules);
  if (!arms.length) return;
  const tiles = remember(rules, layoutSig(s), () => tilesOf(s, rules));
  const buildingAt = (k: string) => {
    const n = tiles.get(k);
    return n === undefined ? null : s.placed[n];
  };
  // the lines are replaced, never changed in place (see clone.ts): copied only when an arm touches them
  const belts = s.belts?.map((b): Belt => ({ ...b, line: b.line ?? [] })) ?? [];
  const mine = new Set<BeltPiece[]>();
  const own = (b: Belt) => {
    if (!mine.has(b.line!)) mine.add(b.line = [...b.line!]);
    return b.line!;
  };
  const onTile = new Map<string, { belt: Belt; i: number }>();
  for (const belt of belts) belt.tiles.forEach((k, i) => belt.under?.includes(k) || onTile.has(k) || onTile.set(k, { belt, i }));
  const beltAt = (k: string) => onTile.get(k) ?? null;
  for (const p of arms) {
    const { back, front } = armEnds(p), out = beltAt(front), to = out ? null : buildingAt(front);
    const power = armPower(s, rules, p);
    const step = dt * 2 * (1 / ARM_SECONDS.hand + (1 / ARM_SECONDS.power - 1 / ARM_SECONDS.hand) * power);
    let { k = 0, item } = p.arm ?? {};
    if (item) {
      k = Math.min(1, k + step);
      if (k >= 1 && (out ? insert(own(out.belt), item, out.i + 0.5) : !!to && give(s, rules, to, item))) item = undefined;
    } else if (k > 0) {
      k = Math.max(0, k - step);
    } else if (out || to) {
      // a sorting arm takes only what is picked in its window
      const fits = (id: string) => accepts(p, id) && (!!out || roomFor(s, rules, to!, id) > 0);
      const line = beltAt(back);
      if (line) {
        const at = line.belt.line!.findIndex(([id, pos]) => pos >= line.i && pos < line.i + 1 && fits(id));
        if (at >= 0) item = own(line.belt).splice(at, 1)[0][0];
      } else {
        const from = buildingAt(back);
        const found = from && offered(rules, from).find((x) => x.n >= 1 && fits(x.id));
        if (from && found) {
          takeFrom(from.store, found.id, 1);
          item = found.id;
        }
      }
    }
    k = Math.round(k * 1000) / 1000;
    if (k || item) p.arm = item ? { k, item } : { k };
    else delete p.arm;
  }
  if (s.belts) {
    s.belts = belts.map((b): Belt => {
      const { line, ...rest } = b;
      return line!.length ? { ...rest, line } : rest;
    });
  }
}

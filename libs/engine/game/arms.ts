/**
 * The arms the player places (builds with `arm`): one tile, turned with R. An arm takes one piece from the tile
 * behind it (a belt, a workshop, a mine, a reserve) and sets it on the tile in front (a belt, or a building that
 * can take it). By hand crank it is slow; with steam (generator by the paths) or current (pole) it is four times faster.
 *
 *   placed.arm: { k, item? }   k: 0 over the back, 1 over the front; item: the piece in the claw
 */
import { insert } from "./beltLine.ts";
import { give, offered, roomFor } from "./beltEnds.ts";
import type { Ctx } from "./ctx.ts";
import { isOff } from "./conf.ts";
import { tileKey } from "./graph.ts";
import { powerAt, powerFactor } from "./power.ts";
import { buildOf } from "./rules.ts";
import { takeFrom } from "./walking.ts";
import type { Belt, GameState, Placed, Rules } from "./types.ts";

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
export const armsOf = (s: GameState, rules: Rules) => s.placed.filter((p) => p.built && !isOff(p) && isArm(rules, p));

/** How much of the steam or of the current the arm gets (0: the crank alone). */
export const armPower = (s: GameState, rules: Rules, p: Placed) => Math.max(powerFactor(s, rules, p), powerAt(s, rules, p.cells[0]));

/** The building (not an arm) standing on a tile. */
const buildingAt = (s: GameState, rules: Rules, k: string) =>
  s.placed.find((p) => p.built && !isOff(p) && !isArm(rules, p) && p.cells.some((c) => tileKey(c.x, c.y) === k)) ?? null;

export function stepArms(c: Ctx, dt: number) {
  const { s, rules } = c;
  const arms = armsOf(s, rules);
  if (!arms.length) return;
  // the lines are replaced, never changed in place (see clone.ts)
  const belts = s.belts?.map((b): Belt => ({ ...b, line: [...(b.line ?? [])] })) ?? [];
  const beltAt = (k: string) => {
    for (const belt of belts) {
      const i = belt.tiles.indexOf(k);
      if (i >= 0) return { belt, i };
    }
    return null;
  };
  for (const p of arms) {
    const { back, front } = armEnds(p), out = beltAt(front), to = out ? null : buildingAt(s, rules, front);
    const power = armPower(s, rules, p);
    const step = dt * 2 * (1 / ARM_SECONDS.hand + (1 / ARM_SECONDS.power - 1 / ARM_SECONDS.hand) * power);
    let { k = 0, item } = p.arm ?? {};
    if (item) {
      k = Math.min(1, k + step);
      if (k >= 1 && (out ? insert(out.belt.line!, item, out.i + 0.5) : !!to && give(rules, to, item))) item = undefined;
    } else if (k > 0) {
      k = Math.max(0, k - step);
    } else if (out || to) {
      const fits = (id: string) => !!out || roomFor(rules, to!, id) > 0;
      const line = beltAt(back);
      if (line) {
        const at = line.belt.line!.findIndex(([id, pos]) => pos >= line.i && pos < line.i + 1 && fits(id));
        if (at >= 0) item = line.belt.line!.splice(at, 1)[0][0];
      } else {
        const from = buildingAt(s, rules, back);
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

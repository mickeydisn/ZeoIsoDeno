/**
 * The square of the town, round the camp where the town hall belongs: small, so that the quarters stand against it, and
 * dressed with the decor of those about it while its ground stays bare. It has no shape of its own: the streets of the
 * town (islets.ts, cityPlan.ts) close it as they come.
 */
import { box, type Box, within } from "../../streets/plots.ts";
import { ofTown } from "../../cityMayor/plan/town.ts";
import type { Placed, Point } from "../../types.ts";
import type { Act } from "../act/option.ts";
import type { Quarters } from "./quarters.ts";
import type { Hands } from "../act/hands.ts";

/** From the camp: the square (no quarter there), and its corner kept for a great work that stands alone (5 x 5 at most). */
export const PLAZA: Box = { x0: -5, x1: 5, y0: -5, y1: 5 };
export const MONUMENTS: Box = { x0: -5, x1: 0, y0: -5, y1: 0 };

/** How far round the square its border goes, the share of bare ground that asks for decor, and the decor one quarter gives it. */
const BORDER = 5, BARE = 0.25, MOST = 3;

/** The share of the dry tiles of the square and its border where nothing stands: no building, court, path or plant. */
export function bareShare(p: Hands, camp: Point = p.land.camp): number {
  const reach = PLAZA.x1 + BORDER, area = box(camp.x - reach, camp.x + reach, camp.y - reach, camp.y + reach);
  const taken = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => `${c.x},${c.y}`)));
  for (const t of p.world.view.near?.(camp.x, camp.y, reach * 1.5) ?? []) if (p.s.harvested[`${t.x},${t.y}`] !== null) taken.add(`${t.x},${t.y}`);
  let bare = 0, all = 0;
  for (let x = area.x0; x <= area.x1; x++) {
    for (let y = area.y0; y <= area.y1; y++) {
      if (p.world.water(x, y)) continue;
      all++;
      if (!taken.has(`${x},${y}`) && !p.s.paths[`${x},${y}`]) bare++;
    }
  }
  return all ? bare / all : 0;
}

/** One more decor for a quarter beside the square, the nearest first, while the square is bare and it can be paid at once. */
export function dressSquare(p: Hands, quarters: Quarters): Act | null {
  if (bareShare(p) < BARE) return null;
  const { camp } = p.land, reach = PLAZA.x1 + 2 * BORDER, about = box(camp.x - reach, camp.x + reach, camp.y - reach, camp.y + reach);
  const far = (q: Placed) => Math.hypot(q.x - camp.x, q.y - camp.y);
  const beside = p.s.placed.filter((q) => q.grow?.grown.length && q.built && !q.grow.order && ofTown(q.build) && q.cells.some((c) => within(about, c.x, c.y)));
  for (const q of beside.sort((a, b) => far(a) - far(b))) {
    const kinds = p.def(q.build).grows!.kinds.filter((k) => k.role === "decor").map((k) => k.id);
    if (kinds.reduce((n, k) => n + quarters.count(q, k), 0) >= MOST) continue;
    const act = quarters.within(q, kinds);
    if (act?.do === "pay" && !p.lacks(act.cost)) return act;
  }
  return null;
}

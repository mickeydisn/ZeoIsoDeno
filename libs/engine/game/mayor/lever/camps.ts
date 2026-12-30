/** What to do when the land is bare about those who pick: a quarter of their own in a rich field farther out. */
import type { Point } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { dist } from "../act/hands.ts";
import { spent } from "../know/chain.ts";
import { makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { gatesOf, waysTo } from "../place/quarters.ts";
import { mayPile, NEAR_PILE, pile } from "./posts.ts";

/** Tiles about a quarter of pickers, what makes a rich field of it (times what one post needs), a poorer one when all is bare, and how far from the camp each may be. */
const FIELD = 12, RICH = 6, POOR = 2, FAR_OUT = 80, DRY_OUT = 128;
/** Nearer than this the city has its own pickers; places tried every so many tiles; seconds before the same field is tried again. */
const TOO_NEAR = 24, EVERY = 8, FIELD_AGAIN = 1800;

/**
 * The land is bare about those who take `item`: a quarter of their own in the richest field in reach, its road
 * (`connect`), its reserve, then its people. Null: every rich field near has its pickers.
 */
export function camp(k: Knowledge, item: string): Act | null {
  const { p, memory } = k, { camp } = p.land, post = p.rules.builds.find((b) => b.hidden && b.extractor?.item === item && !b.extractor.restPerMin && b.age <= p.s.age);
  const way = post && waysTo(p.rules, post).find((w) => gatesOf(p, w)?.length === 0);
  if (!way) return null;
  // (when all those who pick it stand on bare land, a poorer field is still worth the walk)
  const dry = makersOf(k, item).filter((q) => !p.def(q.build).extractor?.restPerMin).every((q) => q.built && spent(p, q));
  const left = (t: Point) => p.land.standing(t, FIELD, item), rich = (dry ? POOR : RICH) * post.extractor!.need, all = p.quarters.of(way.grow.id);
  const mine = all.filter((q) => left(q) >= rich);
  for (const q of mine) {
    if (p.quarters.count(q, way.kind.id) && mayPile(k, q.id) && !p.role("depot").some((d) => dist(d, q) < NEAR_PILE)) return pile(k, q);
    const act = p.quarters.count(q, way.kind.id) < HABITS.lever.pickers ? p.quarters.within(q, [way.kind.id]) : null;
    // (a level nobody can pay yet does not hold back a poorer field)
    if (act && !(dry && act.do === "pay" && act.sort === "level" && p.lacks(act.cost))) return act;
  }
  if (mine.filter((q) => p.quarters.count(q, way.kind.id)).length >= HABITS.lever.fields || all.some((q) => !q.built || !q.grow!.grown.length)) return null;
  // the way there takes the mayor from the city for minutes: the last one shows first what it brings
  if (memory.rests(`far ${item}`, HABITS.lever.farAgain)) return null;
  const out = dry ? DRY_OUT : FAR_OUT, middle = { x: Math.round(camp.x), y: Math.round(camp.y) }, key = (x: number, y: number) => `field ${item} ${x} ${y}`;
  let best = 0, at: Point | null = null;
  for (let x = -out; x <= out; x += EVERY) {
    for (let y = -out; y <= out; y += EVERY) {
      const t = { x: middle.x + x, y: middle.y + y }, d = Math.hypot(x, y);
      if (d < TOO_NEAR || d > out || p.world.water(t.x, t.y) || all.some((q) => dist(q, t) < (dry ? 1 : 2) * FIELD) || memory.rests(key(x, y), FIELD_AGAIN)) continue;
      const n = left(t), worth = dry ? n / (1 + d / FIELD) : n - d / 2;
      if (n >= rich && worth > best) [best, at] = [worth, t];
    }
  }
  if (!at) return null;
  const to = at, run = () => (memory.mark(key(to.x - middle.x, to.y - middle.y)), memory.mark(`far ${item}`), p.raise(way.grow.id, to, false, undefined, item));
  return { do: "pay", sort: "quarter", build: way.grow.id, what: `${way.grow.id} by the ${item}`, item, cost: p.cost(way.grow), run };
}

/** What to do when the land is bare about those who pick: a quarter of their own in a rich field farther out. */
import type { Steps } from "../act/steps.ts";
import type { Point } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { spent } from "../know/chain.ts";
import { makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { gatesOf, waysTo } from "../place/gates.ts";
import { mayPile, pile } from "./posts.ts";
import { dist } from "../../common.ts";
import { patches } from "../see/atlas.ts";
import { animalsNear } from "../../day/nourriture.ts";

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
  const left = (t: Point) => p.land.standing(t, HABITS.lever.field, item), rich = (dry ? HABITS.lever.poorField : HABITS.lever.richField) * post.extractor!.need, all = p.quarters.of(way.grow.id);
  const mine = all.filter((q) => left(q) >= rich);
  for (const q of mine) {
    if (p.quarters.count(q, way.kind.id) && mayPile(k, q.id) && !p.role("depot").some((d) => dist(d, q) < HABITS.lever.pileNear)) return pile(k, q);
    const act = p.quarters.count(q, way.kind.id) < HABITS.lever.pickers ? p.quarters.within(q, [way.kind.id]) : null;
    // (a level nobody can pay yet does not hold back a poorer field)
    if (act && !(dry && act.do === "pay" && act.sort === "level" && p.lacks(act.cost))) return act;
  }
  if (mine.filter((q) => p.quarters.count(q, way.kind.id)).length >= HABITS.lever.fields || all.some((q) => !q.built || !q.grow!.grown.length)) return null;
  // the way there takes the mayor from the city for minutes: the last one shows first what it brings
  if (memory.rests(`far ${item}`, HABITS.lever.farAgain)) return null;
  const out = dry ? HABITS.lever.dryOut : HABITS.lever.farOut, middle = { x: Math.round(camp.x), y: Math.round(camp.y) }, key = (x: number, y: number) => `field ${item} ${x} ${y}`;
  let best = 0, at: Point | null = null;
  // the patches of the atlas; the game, which it does not hold, is looked for where it is
  const wild = patches(p.s, item, middle);
  for (const t of wild.length ? wild : animalsNear(p.s.seed, middle.x, middle.y, out)) {
    const d = dist(t, middle);
    if (d < HABITS.lever.fieldNearest || d > out || p.world.water(t.x, t.y) || all.some((q) => dist(q, t) < (dry ? 1 : 2) * HABITS.lever.field) || memory.rests(key(t.x - middle.x, t.y - middle.y), HABITS.every.fieldAgain)) continue;
    const n = left(t), worth = dry ? n / (1 + d / HABITS.lever.field) : n - d / 2;
    if (n >= rich && worth > best) [best, at] = [worth, { x: t.x, y: t.y }];
  }
  if (!at) return null;
  const to = at, run = function* (): Steps<boolean> {
    const ok = yield* p.raise(way.grow.id, to, false, undefined, item);
    // (goods gone meanwhile say nothing of this ground)
    if (ok || !p.gone) memory.mark(key(to.x - middle.x, to.y - middle.y)), memory.mark(`far ${item}`);
    return ok;
  };
  return { do: "pay", sort: "quarter", build: way.grow.id, what: `${way.grow.id} by the ${item}`, item, cost: p.cost(way.grow), run };
}

/** Applies the plan of the posts (know/posts.ts): the only writer of who works where, and only what changes is sent. */
import { stacksTotal } from "../../goods/stacks.ts";
import { placesOf, usualOf } from "../../conf.ts";
import { onBreak } from "../../day/rules.ts";
import { homeGift } from "../../people/dwellers.ts";
import { placeAge } from "../../people/ageJobs.ts";
import { crewSwaps } from "../../people/jobs.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import type { BuildConfSet } from "../../types.ts";
import { gone } from "../know/chain.ts";
import { isLarder } from "../know/keep.ts";
import { CREWS, HABITS } from "../know/habits.ts";
import { ctxOf } from "../know/lodging.ts";
import { capOf } from "../know/keep.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { dist } from "../../common.ts";
import { shareOut } from "./places.ts";
import { inTurn } from "./stacks.ts";

export class Crews {
  staffed = -1e9;
  /** The last place looked at for a better crew. */
  private looked = 0;
  constructor(private b: Knowledge) {}

  /** The piles beside those who dig or pick keep their places for what is taken there: the goods of the city go home. */
  private piles() {
    const { p } = this.b;
    for (const d of p.s.placed) {
      const def = p.def(d.build), total = stacksTotal(def, d);
      if (d.build !== "woodpile" || !d.built || total < 2 || isLarder(d) || dist(d, p.land.camp) < HABITS.act.downtown) continue;
      const dug = new Map<string, number>();
      for (const q of p.s.placed) {
        const item = p.def(q.build).extractor?.item;
        if (item && q.built && !gone(p, q) && dist(q, d) < HABITS.act.pileBeside) dug.set(item, (dug.get(item) ?? 0) + placesOf(p.def(q.build), q));
      }
      if (!dug.size) continue;
      const items = [...dug].sort((a, b) => b[1] - a[1]).slice(0, total).map(([id]) => id), stacks = Object.fromEntries(items.map((id) => [id, 1]));
      // one stack for the meal that lies there, the others for what most people take
      const meal = items.length < total && d.store.filter((x) => p.rules.settings.foods?.includes(x.id) && !stacks[x.id]).sort((a, b) => b.n - a.n)[0];
      if (meal) stacks[meal.id] = 1;
      inTurn(stacks, items, total - Object.keys(stacks).length);
      const had = Object.keys(d.conf?.stacks ?? {});
      if (had.length !== Object.keys(stacks).length || had.some((id) => !stacks[id])) p.send({ type: "configure", id: d.id, set: { stacks } });
    }
  }

  /** By age: one place with somebody at a penalty, each in its turn, and "the best ones" there when it is worth it. */
  best() {
    const { p, memory } = this.b;
    if (!CREWS.on || !ageWorkOf(p.rules)) return;
    const placed = new Map(p.s.placed.map((q) => [q.id, q])), costly = new Set<number>();
    for (const z of p.s.citizens) {
      const q = z.job === null || z.pinned ? undefined : placed.get(z.job);
      if (q && homeGift(p.rules, z, placeAge(p.s, p.rules, q)) < 0) costly.add(q.id);
    }
    const ids = [...costly].sort((a, b) => a - b), id = ids.find((i) => i > this.looked) ?? ids[0];
    if (id === undefined) return;
    this.looked = id;
    const swaps = crewSwaps(ctxOf(p), placed.get(id)!), moved = swaps.flatMap((x) => [x.out, x.in]);
    if (swaps.reduce((n, x) => n + x.gain, 0) < CREWS.gain) return;
    // nobody is taken from a meal or a bed, nor twice in a short time (full hands are put down first, people/leaving.ts)
    if (moved.some((z) => z.stuck || onBreak(z) || memory.rests(`crew ${z.id}`, CREWS.rest))) return;
    const who = moved.map((z) => z.id);
    if (p.send({ type: "bestCrew", id }).some((e) => e.type === "refused")) return;
    for (const z of who) memory.mark(`crew ${z}`);
  }

  staff() {
    const { p, posts, demand } = this.b;
    this.staffed = p.s.time;
    this.piles();
    this.best();
    posts.look();
    shareOut(this.b);
    for (const [id, x] of posts.table) {
      const q = p.at(id);
      if (!q) continue;
      const set: BuildConfSet = {};
      // the figure to keep rises at once, it falls at the next plan; what the player set by hand is his
      if (x.stopAt !== undefined) x.stopAt = Math.max(x.stopAt, ...demand.makes(q).map((m) => capOf(this.b, m.item)));
      if (x.stopAt !== undefined && !q.conf?.hand && !q.conf?.stopAts && q.conf?.stopAt !== x.stopAt) set.stopAt = x.stopAt;
      if (x.shuts && !!q.conf?.off !== (x.crew === 0)) set.off = x.crew === 0;
      const def = p.def(q.build), normal = q.conf?.crew ?? (q.part || !p.rules.settings.lively ? usualOf(def, q) : -1);
      if (x.crew !== undefined && (x.crew || !x.shuts) && normal !== x.crew) set.crew = x.crew;
      if (x.priority && x.crew !== 0 && (q.conf?.priority ?? 1) !== x.priority) set.priority = x.priority;
      if (x.recipes?.length && JSON.stringify([...x.recipes].sort()) !== JSON.stringify([...q.conf?.recipes ?? []].sort())) set.recipes = x.recipes;
      if (Object.keys(set).length) p.send({ type: "configure", id, set });
    }
  }
}

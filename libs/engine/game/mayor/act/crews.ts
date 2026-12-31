/** Applies the plan of the posts (know/posts.ts): the only writer of who works where, and only what changes is sent. */
import { stacksTotal } from "../../goods/stacks.ts";
import { placesOf, usualOf } from "../../conf.ts";
import type { BuildConfSet } from "../../types.ts";
import { gone } from "../know/chain.ts";
import { isLarder } from "../know/keep.ts";
import { HABITS } from "../know/habits.ts";
import { capOf } from "../know/keep.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { dist } from "../../common.ts";
import { inTurn } from "./stacks.ts";

export class Crews {
  staffed = -1e9;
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

  staff() {
    const { p, posts, demand } = this.b;
    this.staffed = p.s.time;
    this.piles();
    posts.look();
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

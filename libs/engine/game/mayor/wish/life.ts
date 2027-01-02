/** What its people live on: a fire, beds just in time, food looked ahead, comfort, light, a feast. */
import { lampKind } from "../../quarters/lamps.ts";
import { feteAsked } from "../../roads/street.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import { ageBeds, lackedAges } from "../know/ageBeds.ts";
import { SHOP_BUILDS } from "../act/idle.ts";
import { HABITS } from "../know/habits.ts";
import { homes } from "../lever/homes.ts";
import { single, trade } from "../lever/posts.ts";
import type { Wisher } from "./wish.ts";
import { WORTH } from "./worth.ts";
import { dist } from "../../common.ts";


export const fire: Wisher = function* ({ k }) {
  if (!k.p.all("campfire").length) yield { topic: "fire", why: "fire", worth: WORTH.fire(), act: () => single(k, k.p.def("campfire")) };
};

export const beds: Wisher = function* ({ k, x, beds }) {
  const wanted = k.demand.wanted(), aged = ageWorkOf(k.p.rules) ? ageBeds(k) : null, lack = aged ? lackedAges(aged) : [];
  // an age whose places nobody may hold weighs as if no bed were there at all
  const share = lack.some((a) => aged!.nobody.has(a)) ? 1 : lack.reduce((n, a) => n + aged!.lack.get(a)!, 0) / Math.max(1, wanted);
  if (beds < wanted || lack.length) yield { topic: "beds", why: "beds", worth: WORTH.beds(share > x.beds ? { ...x, beds: share } : x), act: () => homes(k, k.farthest()) };
};

/** Looked ahead, weighed by the hunger to come or by the one of today. */
export const food: Wisher = function* ({ k, needs, x }) {
  const larder = k.daily.larder(), hunger = k.daily.note.needs.find((n) => n.kind === "hunger")?.share ?? 0;
  if (!larder.share && !larder.later && !larder.thin) return void (k.studies.first = []);
  yield { topic: "food", why: "food", worth: Math.max(larder.share, hunger, larder.later ? WORTH.beds(x) : 0, WORTH.food(larder.thin)), act: () => {
    const { now, study, opens } = needs.food.best();
    needs.food.opens = opens;
    k.studies.first = study;
    return now ?? (study.length ? { do: "study", gates: study } : null);
  } };
};

export const comfort: Wisher = function* ({ k }) {
  yield { topic: "comfort", why: "comfort", worth: WORTH.comfort(), act: () => k.p.quarters.comfort() };
};

/** The town wants a feast before the great work opens: its shops bring it sooner. */
export const feast: Wisher = function* ({ k }) {
  const { p } = k;
  if (feteAsked(p.s, p.rules)) for (const id of SHOP_BUILDS) if (!p.all(id).length) yield { topic: "feast", why: "feast", worth: WORTH.feast(), act: () => trade(k, p.def(id)) };
};

export const light: Wisher = function* ({ k }) {
  const { p } = k;
  if (k.age < HABITS.wish.lightFrom) return;
  const dark = p.s.placed.find((q) => !q.part && !p.land.isOutpost(q) && (q.grow ? !lampKind(p.rules, p.def(q.build).grows) : p.def(q.build).extractor) && !p.s.placed.some((f) => p.def(f.build).light && dist(f, q) < HABITS.wish.lightReach));
  if (dark && k.open("campfire")) yield { topic: "light", why: "light", worth: WORTH.light(), act: () => single(k, p.def("campfire"), { x: dark.x, y: dark.y - 4 }) };
};

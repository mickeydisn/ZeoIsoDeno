/** The city as it stands: how many live there, who works, what is open. Counted from the state, nothing is decided here. */
import { placesOf, wantedOf } from "../../conf.ts";
import { bedsOf } from "../../research/effects.ts";
import { stagesDone } from "../../goals/monuments.ts";
import { availableBuilds } from "../../state.ts";
import { harvestRuleFor } from "../../rules/lookup.ts";
import type { BuildDef, Placed, UnlockDef } from "../../types.ts";
import { missingInput } from "../../work/workshops.ts";
import type { Hands } from "../act/hands.ts";
import { HABITS } from "../know/habits.ts";

/** Pieces in the reserves with which a workshop that lacks them waits for carriers. */
const HELD = 20;

export class City {
  constructor(readonly p: Hands) {}

  get age(): number {
    return Math.min(9, this.p.s.age);
  }

  people = (): number => this.p.s.citizens.length;
  /** Beds of the city, and out of it only those somebody sleeps in: `people` counts the miners of the hamlets too, and beds were built for them for ever. */
  beds = (): number => {
    const { p } = this, there = new Map<number, number>();
    for (const z of p.s.citizens) there.set(z.home, (there.get(z.home) ?? 0) + 1);
    return p.s.placed.reduce((n, q) => n + (p.land.isOutpost(q) ? Math.min(there.get(q.id) ?? 0, bedsOf(p.s, p.rules, q)) : bedsOf(p.s, p.rules, q)), 0);
  };
  /** Those of the city without a post of their own (a helper leaves its place when asked). */
  free = (): number => this.p.s.citizens.filter((z) => (z.job === null || z.helps) && z.phase !== "arriving" && !this.p.land.isOutpost(z)).length;
  crew = (q: Placed): number => this.p.crew(q.id).length;
  atWork = (q: Placed): number => this.p.crew(q.id).filter((z) => !z.why).length;

  open = (id: string): boolean => availableBuilds(this.p.s, this.p.rules).some((b) => b.id === id);
  /** A research that waits for a stage of a monument not done yet. */
  early = (u: UnlockDef): boolean => !!u.stage && stagesDone(this.p.s, this.p.rules, u.stage.build) < u.stage.n;
  /** What a nursery makes grow. */
  grown = (def: BuildDef): string | undefined => harvestRuleFor(this.p.rules, def.planter!.sheet, def.planter!.label)?.gives?.id;
  /** The reserves of the city. */
  reserves = (): Placed[] => this.p.role("depot").filter((d) => d.built && !this.p.land.isOutpost(d));

  /** Do many carriers find nothing to carry, or were many sent home for it? */
  unladen(): boolean {
    const { p } = this, spare = p.role("relay").filter((q) => q.built && !q.conf?.off).reduce((n, q) => n + placesOf(p.def(q.build), q) - wantedOf(p.def(q.build), q), 0);
    if (spare >= HABITS.lever.emptyPlaces) return true;
    const ids = new Set(p.role("relay").map((q) => q.id)), all = p.s.citizens.filter((z) => z.job !== null && ids.has(z.job));
    return all.filter((z) => z.why?.code === "nothing_to_carry").length > HABITS.know.unladen * all.length;
  }

  /** The workshops where somebody waits for what the reserves hold, once for each of them: too few carriers. */
  starving = (): Placed[] => this.p.s.citizens.flatMap((z) => {
    const q = z.job !== null && z.why && ["input_empty", "reserve_not_linked"].includes(z.why.code) ? this.p.at(z.job) : undefined;
    const w = q && this.p.def(q.build).workshop, no = w && missingInput(q!, w);
    return !!no && this.p.stored(no) > HELD ? [q!] : [];
  });

  /** People at those workshops. */
  starved = (): number => this.starving().length;
}

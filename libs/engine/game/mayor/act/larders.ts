/**
 * The larders: a reserve beside a busy workshop, kept full of what that workshop eats. The carriers then bring it full
 * loads from far away, and the workshop is fed from next door.
 */
import { stacksTotal } from "../../goods/stacks.ts";
import type { Placed } from "../../types.ts";
import { isLarder } from "../know/dry.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { larderCap } from "../lever/larders.ts";
import { dist } from "../../common.ts";

export class Larders {
  private at = -1e9;
  /** Since when nothing near a larder has lacked anything. */
  private quiet = new Map<number, number>();

  constructor(private b: Knowledge) {}

  /** Each pile beside a workshop that lacked something fetches it; the setting changes only when what lacks does. */
  serve(): void {
    const { p } = this.b, now = p.s.time;
    if (now - this.at < HABITS.lever.larderEvery) return;
    this.at = now;
    const piles = p.s.placed.filter((d) => d.build === "woodpile" && d.built && !p.land.isOutpost(d));
    const wants = this.b.dry.list(), near = (d: Placed, q: Placed) => dist(d, q) <= HABITS.lever.larderReach;
    const sets = new Map<Placed, string[]>(), room = (d: Placed) => stacksTotal(p.def(d.build), d);
    // what a larder already fetches and is still lacked beside it stays there
    for (const d of piles.filter(isLarder)) sets.set(d, Object.keys(d.conf!.stacks ?? {}).filter((id) => wants.some((w) => w.item === id && near(d, w.shop))));
    for (const w of wants) {
      if ([...sets].some(([d, items]) => items.includes(w.item) && near(d, w.shop))) continue;
      let pile = [...sets.keys()].find((d) => near(d, w.shop) && sets.get(d)!.length < room(d));
      // another pile: an ordinary one, the emptiest (one with its places shared out already is left as it is)
      if (!pile && sets.size < larderCap(this.b)) {
        const held = (d: Placed) => d.store.reduce((n, x) => n + x.n, 0);
        pile = piles.filter((d) => !sets.has(d) && !d.conf?.stacks && near(d, w.shop) && room(d) > 0).sort((a, b) => held(a) - held(b) || dist(a, w.shop) - dist(b, w.shop))[0];
        if (pile) sets.set(pile, []);
      }
      if (pile) sets.get(pile)!.push(w.item);
    }
    for (const [d, items] of sets) this.set(d, items.slice(0, room(d)), room(d), now);
  }

  private set(d: Placed, items: string[], total: number, now: number): void {
    const { p } = this.b;
    if (!items.length) {
      // nothing to fetch for a long while (or the game was just taken up again): an ordinary pile once more
      const since = this.quiet.get(d.id) ?? now;
      this.quiet.set(d.id, since);
      if (isLarder(d) && now - since > HABITS.know.dryForget * p.rules.settings.dayMinutes * 60) p.send({ type: "configure", id: d.id, set: { flow: null, stacks: null, priority: 1 } });
      return;
    }
    this.quiet.delete(d.id);
    const had = Object.keys(d.conf?.stacks ?? {});
    if (isLarder(d) && had.length === items.length && items.every((id) => had.includes(id))) return;
    const stacks: Record<string, number> = {};
    for (let i = 0; i < total; i++) stacks[items[i % items.length]] = (stacks[items[i % items.length]] ?? 0) + 1;
    p.send({ type: "configure", id: d.id, set: { flow: "in", stacks, priority: HABITS.lever.larderPriority as 0 | 1 | 2 } });
  }
}

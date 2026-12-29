/** The research: which one runs, and its vials brought to it. */
import type { UnlockDef } from "../types.ts";
import { outs } from "./plan.ts";
import type { Steps } from "./steps.ts";
import type { Brain } from "./brain.ts";

/** Seconds a research waits for a thing nobody has before another takes its turn. */
const STARVED = 120;

export class Studies {
  list: UnlockDef[] = [];
  /** Those that feed a hungry city: before all, even before one that runs (what it was given is kept). */
  first: UnlockDef[] = [];
  /** What the running research has been given, and since when nothing more came. */
  private fed = { state: "", since: 0 };
  /** What the next research waits for when none runs. */
  held?: string;
  constructor(private b: Brain) {}

  *research(): Steps {
    const { p } = this.b, now = p.s.research?.unlock;
    // the research the quest or the first wish waits for comes before the others, even one that runs
    const first = [...this.first, ...this.list.filter((u) => !this.first.includes(u))].filter((u) => !p.s.unlocks.includes(u.id));
    // one whose price nothing here can make yet would stop all the others
    const can = (u: UnlockDef) => {
      const fed = p.s.research?.unlock === u.id ? p.s.research.fed : p.s.kept?.[u.id] ?? {};
      return u.cost.every((c) => p.have(c.id) >= c.n - (fed[c.id] ?? 0) || p.recipe(c.id) || p.world.of(c.id).length > 0 || p.s.placed.some((q) => q.built && outs(p.def(q.build), c.id) > 0 && !p.land.isOutpost(q)));
    };
    const run0 = p.rules.unlocks.find((u) => u.id === now), held = !!run0 && can(run0);
    const ready = (list: UnlockDef[]) => list.filter((u) => u.id !== now && !this.b.early(u) && can(u)).filter((u) => !p.s.unlocks.includes(u.id) && (u.needs ?? []).every((n) => p.s.unlocks.includes(n)));
    // one that has waited long for a thing nobody brings gives way to those that can be paid at once: they may be what brings it
    const fedNow = JSON.stringify(p.s.research ?? null).replace(/"acc":[^,}]*/, "");
    if (fedNow !== this.fed.state || !run0) this.fed = { state: fedNow, since: p.s.time };
    const dry = !!run0 && p.s.time - this.fed.since > STARVED && run0.cost.some((c) => (p.s.research!.fed[c.id] ?? 0) < c.n && !p.have(c.id));
    const pays = (u: UnlockDef) => u.cost.every((c) => p.have(c.id) >= c.n - (p.s.kept?.[u.id]?.[c.id] ?? 0));
    const meanwhile = dry ? [...ready(first), ...ready(this.b.bill.unlocks)].find(pays) : undefined;
    if (meanwhile && !p.send({ type: "research", unlock: meanwhile.id }).some((e) => e.type === "refused")) this.b.billed = -1e9;
    const next = meanwhile ? undefined : ready(first)[0] ?? (held ? undefined : ready(this.b.bill.unlocks).sort((a, b) => a.cost.reduce((n, c) => n + c.n, 0) - b.cost.reduce((n, c) => n + c.n, 0))[0]);
    if (next && next.id !== now && !(held && first.some((u) => u.id === now) && (!this.first.includes(next) || this.first.some((u) => u.id === now)))) {
      const no = p.send({ type: "research", unlock: next.id }).some((e) => e.type === "refused");
      if (!no) this.b.billed = -1e9;
    }
    const stuck = p.s.research ? undefined : first.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n)) && !this.b.early(u));
    this.held = stuck?.cost.find((c) => p.have(c.id) < c.n)?.id;
    const run = p.s.research, u = run && p.rules.unlocks.find((x) => x.id === run.unlock);
    if (!u || p.land.isOutpost(p.pos)) return;
    for (const c of u.cost) {
      const left = c.n - (run!.fed[c.id] ?? 0);
      if (left <= 0 || p.held(c.id) >= Math.min(left, 3)) continue;
      const stock = p.have(c.id);
      if (stock > 0) yield* p.take(c.id, Math.min(left, 20));
      else if (p.recipe(c.id) && !p.lacks([{ id: c.id, n: Math.min(5, left) }])) yield* p.fetch(c.id, Math.min(5, left));
    }
    // no carrier yet: the player brings the vials to the studies too
    if (p.role("relay").length) return;
    const school = p.role("school")[0];
    if (school) for (const c of u.cost) if (p.held(c.id) > 4) ((yield* p.walkTo(school, 2)), p.send({ type: "deposit", id: school.id, item: c.id, n: p.held(c.id) - 3 }));
  }
}

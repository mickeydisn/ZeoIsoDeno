/** The research: which one runs, and its vials brought to it. */
import type { UnlockDef } from "../../types.ts";
import { outs } from "../../rules/lookup.ts";
import type { Steps } from "./steps.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { HABITS } from "../know/habits.ts";


export class Studies {
  /** What the running research has been given, and since when nothing more came. */
  private fed = { state: "", since: 0 };
  /** What the next research waits for when none runs. */
  held?: string;
  constructor(private b: Knowledge) {}

  /** Which research runs: only an order, given from wherever the mayor is, even while his hands are busy for long. */
  order(): void {
    const { p } = this.b, { studies } = this.b, now = p.s.research?.unlock;
    // the research the quest or the first wish waits for comes before the others, even one that runs
    const first = [...studies.first, ...studies.list.filter((u) => !studies.first.includes(u))].filter((u) => !p.s.unlocks.includes(u.id));
    // one whose price nothing here can make yet would stop all the others
    const made = (id: string, path: string[] = []): boolean => {
      if (p.world.of(id).length > 0 || p.s.placed.some((q) => q.built && outs(p.def(q.build), id) > 0 && !p.land.isOutpost(q))) return true;
      // (by hand: only with what it is made of)
      const r = path.includes(id) ? undefined : p.recipe(id);
      return !!r && r.in.every((c) => p.have(c.id) >= c.n || made(c.id, [...path, id]));
    };
    const can = (u: UnlockDef) => {
      const fed = p.s.research?.unlock === u.id ? p.s.research.fed : p.s.kept?.[u.id] ?? {};
      return u.cost.every((c) => p.have(c.id) >= c.n - (fed[c.id] ?? 0) || made(c.id));
    };
    const run0 = p.rules.unlocks.find((u) => u.id === now), held = !!run0 && can(run0);
    const ready = (list: UnlockDef[]) => list.filter((u) => u.id !== now && !this.b.early(u) && can(u)).filter((u) => !p.s.unlocks.includes(u.id) && (u.needs ?? []).every((n) => p.s.unlocks.includes(n)));
    // one that has waited long for a thing nobody brings gives way to those that can be paid at once: they may be what brings it
    const fedNow = JSON.stringify(p.s.research ?? null).replace(/"acc":[^,}]*/, "");
    if (fedNow !== this.fed.state || !run0) this.fed = { state: fedNow, since: p.s.time };
    const dry = !!run0 && p.s.time - this.fed.since > HABITS.act.studyStarved && run0.cost.some((c) => (p.s.research!.fed[c.id] ?? 0) < c.n && !p.have(c.id));
    const pays = (u: UnlockDef) => u.cost.every((c) => p.have(c.id) >= c.n - (p.s.kept?.[u.id]?.[c.id] ?? 0));
    // (or, with none, to one that has some of all it still asks: what it was given stays with it)
    const goes = (u: UnlockDef) => u.cost.every((c) => c.n <= (p.s.kept?.[u.id]?.[c.id] ?? 0) || p.have(c.id) > 0);
    const others = dry ? [...ready(first), ...ready(this.b.bill.unlocks)] : [], meanwhile = others.find(pays) ?? others.find(goes);
    if (meanwhile && !p.send({ type: "research", unlock: meanwhile.id }).some((e) => e.type === "refused")) this.b.stale();
    const next = meanwhile ? undefined : ready(first)[0] ?? (held ? undefined : this.cheapest(ready(this.b.bill.unlocks))[0]);
    if (next && next.id !== now && !(held && first.some((u) => u.id === now) && (!studies.first.includes(next) || studies.first.some((u) => u.id === now)))) {
      const no = p.send({ type: "research", unlock: next.id }).some((e) => e.type === "refused");
      if (!no) this.b.stale();
    }
    const stuck = p.s.research ? undefined : first.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n)) && !this.b.early(u));
    this.held = stuck?.cost.find((c) => p.have(c.id) < c.n)?.id;
  }

  /** The cheapest first; on the path to the great work, the order of the bill (the great work's own come first). */
  private cheapest(list: UnlockDef[]): UnlockDef[] {
    const price = (u: UnlockDef) => u.cost.reduce((n, c) => n + c.n, 0);
    return this.b.path ? list : list.sort((a, b) => price(a) - price(b));
  }

  /** The same, then its vials brought by hand. */
  *research(): Steps {
    const { p } = this.b;
    this.order();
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

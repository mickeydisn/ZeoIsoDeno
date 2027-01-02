/**
 * The mayor gets itself out of a block by one ladder, whatever the block. What it wants first (the quest, what its first
 * wish lacks, what holds the age back) and no more of it for minutes: the chain is walked down to what runs short
 * (scarce.ts), and for each sort, in order: free it, have more of it, get it from farther, and at last change goal. A
 * step that failed is tried again only when what it depended on has changed (know/aside.ts). At each review the same
 * table takes back the ground held for nothing, and tells which ore will lack.
 */
import { kindOf, unitsOf } from "../../growing/lookup.ts";
import type { ObjectiveDef, Stack } from "../../types.ts";
import { Hands } from "./hands.ts";
import { causeOf, makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Choice } from "../know/outlook.ts";
import { chain } from "../place/gates.ts";
import { STREETS } from "../place/landConfig.ts";
import { lacking } from "../see/atlas.ts";
import { type Move, OF_CAUSE, run, SCARCE, type Short, type Ways } from "./scarce.ts";
import type { Steps } from "./steps.ts";

/** Steps down a chain at most. */
const DEEP = 4;
const STEPS = ["libérer", "augmenter", "aller plus loin"];

/** Something wanted: how much of it there is, and how to tell what it lacks. */
interface Wanted {
  name: string;
  n: number;
  have: number;
  shorts: () => Short[];
  /** The act that waits for it, left when nothing helps. */
  act?: string;
  at?: number;
}

/** Since when it is watched, when it was seen last, the best there was of it and when that rose. */
interface Seen {
  from: number;
  seen: number;
  best: number;
  rose: number;
}

export class Unstick {
  private seen = new Map<string, Seen>();
  private trial: { name: string; move: Move; at: number; before: number; had: number } | null = null;
  private turn = -1;
  /** When it last looked: the hands may be away for long, that is no time the thing was not wanted. */
  private last = -1e9;

  /** `goal`: the price of the first wish that lacks something; `tell`: the journal. */
  constructor(private w: Ways, private goal: () => Stack[] | undefined, private tell: (c: Choice) => void) {}

  private get b(): Knowledge {
    return this.w.b;
  }

  /** Looks at what lacks, judges the last try, and takes the next step. True: the hands did something. */
  *tend(): Steps<boolean> {
    const { b } = this, { p, memory } = b;
    const stuck = this.watched().filter((x) => this.look(x));
    this.last = p.s.time;
    this.judge();
    if (p.saves.length && !this.lacks(p.saves[0].id)) p.saves = [];
    if (this.turn !== b.daily.note.turn) {
      this.turn = b.daily.note.turn;
      this.foresee();
      if (yield* this.waste()) return true;
    }
    if (!stuck.length || this.trial || memory.rests("unstick", HABITS.every.think)) return false;
    memory.mark("unstick");
    for (const x of stuck) if (yield* this.climb(x)) return true;
    return false;
  }

  /** `item` lacks now. True: it lacks for long, and no more of it comes. */
  private look({ name, n, have }: Wanted): boolean {
    const now = this.b.p.s.time, was = this.seen.get(name);
    if (!was || this.last - was.seen > HABITS.know.lost) return this.seen.set(name, { from: now, seen: now, best: have, rose: now }), false;
    was.seen = now;
    // (a crumb is no progress: a tenth of what is wanted)
    if (have >= was.best + Math.max(1, n / 10)) was.best = have, was.rose = now;
    return now - was.rose >= HABITS.act.blocked;
  }

  private lacks = (name: string): boolean => this.b.p.s.time - (this.seen.get(name)?.seen ?? -1e9) <= HABITS.know.lost / 2;

  private moved(name: string): void {
    const was = this.seen.get(name);
    if (was) was.rose = this.b.p.s.time;
  }

  // ---------- what is wanted, and what it lacks ----------

  private watched(): Wanted[] {
    const { b } = this, { p } = b, out: Wanted[] = [], quest = b.goals[0], lack = b.lacking;
    const known = (id: string) => p.rules.items.some((x) => x.id === id), thing = (item: string, n: number, act?: string): Wanted => ({ name: item, n, have: p.have(item), act, shorts: () => [this.short(item, n)] });
    if (quest) out.push({ name: quest.id, n: 1, have: this.progress(quest), shorts: () => this.needs(quest) });
    if (lack?.item) {
      // (what finds no place is no thing: the ground is what lacks)
      if (known(lack.item)) out.push({ ...thing(lack.item, this.goal()?.find((c) => c.id === lack.item)?.n ?? 1, lack.what), at: lack.at });
      else out.push({ name: `${lack.item} ${lack.what}`, n: 1, have: 0, act: lack.what, at: lack.at, shorts: () => [{ kind: "ground", n: 1 }] });
    }
    const end = b.outlook?.links.find((l) => l.item === b.outlook!.path.at(-1));
    if (end && !["enough", "research"].includes(end.cause) && (end.slack ?? 0) < 0 && end.item !== lack?.item) out.push({ ...thing(end.item, Math.min(20, end.need)), have: p.s.stats.produced[end.item] ?? 0 });
    return out;
  }

  private progress({ when: w }: ObjectiveDef): number {
    const { p } = this.b;
    if (w.type === "produced") return p.s.stats.produced[w.item] ?? 0;
    if (w.type === "population") return p.s.citizens.length;
    if (w.type === "grown") return p.all(w.build).reduce((n, q) => n + unitsOf(q.grow?.done ?? []).filter((u) => !w.kind || u === w.kind).length, 0);
    return w.type === "built" ? p.all(w.build).filter((q) => q.built).length : 0;
  }

  private short(item: string, n: number): Short {
    return { kind: OF_CAUSE[causeOf(this.b, item).cause], item, n };
  }

  /** What a quest lacks to be done. */
  private needs({ when: w }: ObjectiveDef): Short[] {
    const { b } = this, { p } = b, price = (cost: Stack[]) => cost.filter((c) => p.have(c.id) < c.n).map((c) => this.short(c.id, c.n));
    const study = (id?: string) => id && !p.s.unlocks.includes(id) ? (chain(p, id) ?? []).flatMap((u) => price(u.cost)) : [];
    if (w.type === "produced") return [this.short(w.item, 2)];
    if (w.type === "population") return [{ kind: "beds", n: w.n - p.s.citizens.length }];
    if (w.type === "unlocked") return study(w.unlock);
    if (w.type === "crafted") return price(p.rules.recipes.find((r) => r.id === w.recipe)?.in ?? []);
    if (w.type === "built") return price(p.cost(p.def(w.build)));
    if (w.type !== "grown") return [];
    const def = p.def(w.build), kind = w.kind ? kindOf(def.grows!, w.kind) : undefined;
    const ore = kind?.near === "ore" ? p.def(kind.gives!.work!.build).extractor!.item : undefined;
    const seat: Short[] = ore && !p.land.source(ore, true) ? [{ kind: "ore", item: ore, n: 1, build: w.build }, ...price(p.quarters.afar?.price(def, ore) ?? [])] : [];
    return [...study(kind?.unlock), ...seat, ...price(kind?.cost ?? p.cost(def))];
  }

  /** The things of the chain, down to what runs short, the deepest first. */
  private down(shorts: Short[]): Short[] {
    const { b } = this, { p } = b, out: Short[] = [], seen = new Set<string>();
    let level = shorts;
    for (let depth = 0; depth < DEEP && level.length; depth++) {
      const next: Short[] = [], add = (item: string, n: number) => next.push(this.short(item, n));
      for (const s of level) {
        const key = `${s.kind} ${s.item ?? ""}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(s);
        if (!s.item) continue;
        const { cause, by } = causeOf(b, s.item);
        if (cause === "input") add(by!, 2);
        for (const c of p.rules.unlocks.find((u) => cause === "research" && u.id === by)?.cost ?? []) if (p.have(c.id) < c.n) add(c.id, c.n);
        for (const q of makersOf(b, s.item).filter((q) => q.built)) {
          for (const c of p.def(q.build).workshop?.in ?? []) if (Hands.in(q.input, c.id) < c.n) add(c.id, 2 * c.n);
        }
        // what more of it would cost and the city lacks
        const act = this.w.means.act(s.item);
        for (const c of act?.do === "pay" ? act.cost : []) if (p.have(c.id) < c.n) add(c.id, c.n);
      }
      level = next;
    }
    return out.reverse();
  }

  // ---------- the ladder ----------

  /** The next step that has not failed on the city as it is. */
  private *climb(x: Wanted): Steps<boolean> {
    const { b } = this, { p, memory } = b, { failed } = memory, shorts = this.down(x.shorts()), why: string[] = [];
    if (!shorts.length) return false;
    for (const [step, label] of STEPS.entries()) {
      const tried: string[] = [];
      for (const s of shorts) {
        for (const lever of SCARCE[s.kind].ladder[step]) {
          for (const move of lever(this.w, s)) {
            if (failed.holds(move.key, move.on)) {
              tried.push(move.what);
              continue;
            }
            const before = move.gauge();
            if (!(yield* move.run())) {
              failed.put(move.key, move.on);
              tried.push(move.what);
              continue;
            }
            this.trial = { name: x.name, move, at: p.s.time, before, had: this.seen.get(x.name)?.best ?? x.have };
            this.tell({ at: p.s.time, why: `bloqué ${x.name}`, what: move.what, worth: 1, done: true });
            b.daily.asides.back(`bloqué ${x.name}`);
            return true;
          }
        }
      }
      why.push(`${label} : ${tried.length ? `sans effet (${[...new Set(tried)].join(", ")})` : "rien de possible"}`);
    }
    // change goal: what was kept for it is free again
    const last = shorts[0], act = x.act?.replace(/ \(.*\)$/, "");
    // (the generator the city waits for is not given up: more of what it lacks is tried again)
    if (act && act !== p.quarters.poweringAct) memory.leave(x.at === undefined ? act : `${act}#${x.at}`, last.item);
    for (const [key] of memory.savings) if (act && key.endsWith(`|${act}`)) memory.savings.delete(key);
    p.saves = [];
    why.push(act ? `changer : ${act} laissé de côté` : "changer : c'est la quête, les autres souhaits passent devant");
    const what = last.item ? `${SCARCE[last.kind].name} (${last.item})` : SCARCE[last.kind].name;
    b.daily.asides.put(`bloqué ${x.name}`, "stuck", `il manque : ${what}, depuis ${Math.round((p.s.time - (this.seen.get(x.name)?.rose ?? p.s.time)) / 60)} min ; ${why.join(" ; ")}`, last.item);
    return false;
  }

  /**
   * Did the last step move what was wanted? If not, it waits for what it depends on to change, and the next one is
   * taken; what it set stays only when it brought something of its own.
   */
  private judge(): void {
    const { trial, b } = this;
    if (!trial) return;
    const moved = !this.lacks(trial.name) || this.seen.get(trial.name)!.best > trial.had;
    if (!moved && b.p.s.time - trial.at < HABITS.act.wayProof) return;
    if (moved) b.memory.failed.drop(trial.move.key), this.moved(trial.name);
    else {
      b.memory.failed.put(trial.move.key, trial.move.on);
      if (trial.move.gauge() <= trial.before) b.p.saves = [];
    }
    this.trial = null;
  }

  // ---------- before it blocks ----------

  /** One thing held for nothing is taken back at each review. */
  private *waste(): Steps<boolean> {
    const { b } = this;
    for (const lever of SCARCE.shop.ladder[0]) {
      for (const move of lever(this.w, { kind: "shop", n: 1 })) {
        if (b.memory.failed.holds(move.key, move.on) || !(yield* move.run())) continue;
        this.tell({ at: b.p.s.time, why: "gaspillage", what: move.what, worth: 0, done: true });
        return true;
      }
    }
    return false;
  }

  /** The ore the age and the next will ask for and that is not near: said now, its research asked. */
  private foresee(): void {
    const { b } = this, { p } = b;
    b.prepared = [];
    for (const l of lacking(p.rules, p.s, p.world.reader.items, p.land.camp, STREETS)) {
      if (l.age > p.s.age + 1) continue;
      const gates = l.study ? chain(p, l.study) ?? [] : [];
      b.daily.asides.put(`manque ${l.item}`, "far", `${l.d === null ? "aucun gisement connu" : `le plus proche à ${l.d} cases`}${l.study ? `, recherche ${l.study}` : ""}`, l.item);
      const act = gates.length && run(this.w, { do: "study", gates }, "ahead");
      if (act && l.age <= p.s.age) b.prepared.push(...gates);
    }
  }
}

/** The bag: filled, emptied, made by hand or picked from the land. */
import { State, WALK } from "./state.ts";
import { outputRoom } from "../../../work/workshops.ts";
import { outCapOf } from "../../../goods/workshopStock.ts";
import type { Placed, Point, Stack } from "../../../types.ts";
import { animalsNear, GAME_HIDE, GAME_MEAT } from "../../../day/nourriture.ts";
import type { Plant } from "../../see/sight.ts";
import type { Steps } from "../steps.ts";
import { dist } from "../../../common.ts";
import { patches, without } from "../../see/atlas.ts";

/** Tiles about the tile of a patch that hold the rest of it. */
const PATCH = 48;
/** While something is being made: no errand for less than these seconds, none farther than these tiles. */
const SPARE = 4, ABOUT = 25;
/** Of those seconds, kept to pick once there. */
const PICKS = 2;
/** A plant the player does not see is taken last: as if it were so many tiles farther. */
const HIDDEN = 60;
/** And so does one whose second thing the city holds enough of. */
const SURPLUS = 60;

export abstract class Gather extends State {
  // ---------- the bag ----------

  /** Puts in the camp's reserves what the bag holds above `keep`. */
  /** What stays in the bag whatever is done meanwhile: the matter of the piece the quest asks for. */
  keeps: Stack[] = [];

  /** The same, for what a block waits for (unstick.ts). */
  saves: Stack[] = [];

  *empty(keep: Stack[] = []): Steps {
    for (const id of new Set(this.bag.slots.map((x) => x.id))) {
      for (let guard = 0; guard < 40; guard++) {
        const extra = this.held(id) - Math.max(State.in(keep, id), State.in(this.keeps, id), State.in(this.saves, id));
        const to = this.depots().filter((p) => this.roomOf(id, [p]) > 0).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
        if (extra <= 0 || !to) break;
        yield* this.walkTo(to, 2);
        const before = this.held(id);
        this.send({ type: "deposit", id: to.id, item: id, n: Math.min(extra, this.roomOf(id, [to])) });
        if (this.held(id) === before) break;
      }
    }
  }

  /** Brings the bag up to `n` of `item` from the reserves and the outputs of the workshops of the camp. */
  *take(item: string, n: number, from?: Placed[]): Steps {
    for (let guard = 0; guard < 60 && this.held(item) < n; guard++) {
      const near = (from?.map((p) => this.at(p.id)!) ?? [...this.depots(), ...this.made(item)]).filter((p) => p && State.in(p.store, item) > 0)
        .sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      const got = near && Math.min(n - this.held(item), State.in(near.store, item), this.bagRoom(item));
      if (!got) return;
      yield* this.walkTo(near, 2);
      const before = this.held(item);
      this.send({ type: "take", id: near.id, item, n: Math.min(got, State.in(this.at(near.id)?.store ?? [], item)) });
      if (this.held(item) === before) return;
    }
  }

  /**
   * When no carrier takes it (`left`), a workshop full of what `cost` lacks makes no more until the hands take it, and a price above what
   * it holds would never be met: they keep it in the bag. True: something was taken.
   */
  *relieve(cost: Stack[], left: (item: string) => boolean): Steps<boolean> {
    for (const c of cost) {
      if (!left(c.id)) continue;
      // (what a full workshop holds is not at hand: others wait for it too)
      if (this.held(c.id) + this.stored(c.id) >= c.n || !this.bagRoom(c.id)) continue;
      const full = this.made(c.id).filter((q) => !outputRoom(q, this.def(q.build).workshop!, outCapOf(this.s, this.rules, q))); // (no room for one more batch: 7 of 8 stop it too)
      const before = this.held(c.id);
      if (full.length) yield* this.take(c.id, c.n, full);
      if (this.held(c.id) > before) return true;
    }
    return false;
  }

  recipe = (item: string) => this.spare(item) ?? this.rules.recipes.find((r) => r.out.id === item && r.in.every((s) => !this.rules.items.find((i) => i.id === s.id)?.tool) && r.id !== "hide_rope" && r.id !== "galette" && !r.optional);

  /** The other way to make it, when the usual one has nothing left to start from: a rope of hide where no fiber grows any more. */
  protected spare = (item: string) => {
    if (item !== "rope" || this.have("fiber") + this.held("fiber") >= 3 || !(this.have("hide") + this.held("hide"))) return undefined;
    return this.rules.recipes.find((r) => r.id === "hide_rope" && (!r.needs || this.s.unlocks.includes(r.needs)));
  };

  /** Can `cost` be had now, with the reserves, the bag and the crafts by hand, without touching `kept`? The first thing that lacks, or null. */
  lacks(cost: Stack[], kept?: Set<string>): string | null {
    const pool = new Map<string, number>();
    const need = (id: string, n: number, depth: number): string | null => {
      if (kept?.has(id)) return id;
      const has = pool.get(id) ?? this.have(id), used = Math.min(has, n);
      pool.set(id, has - used);
      if (used >= n) return null;
      const r = depth < 5 ? this.recipe(id) : undefined;
      if (!r || !(r.at === "hand" || this.all(r.at).some((p) => p.built))) return id;
      const times = Math.ceil((n - used) / r.out.n);
      for (const s of r.in) {
        const no = need(s.id, s.n * times, depth + 1);
        if (no) return no;
      }
      return null;
    };
    for (const s of cost) {
      const no = need(s.id, s.n, 0);
      if (no) return no;
    }
    return null;
  }

  /** Brings the bag up to `n` of `item`, crafting what the reserves lack. */
  *fetch(item: string, n: number, depth = 0): Steps<boolean> {
    yield* this.take(item, n);
    const r = this.recipe(item);
    for (let guard = 0; guard < 12 && r && depth < 5 && this.held(item) < n; guard++) {
      const times = Math.min(10, Math.ceil((n - this.held(item)) / r.out.n));
      for (const s of r.in) if (!(yield* this.fetch(s.id, s.n * times, depth + 1))) return false;
      const table = r.at === "hand" ? null : this.all(r.at).filter((p) => p.built).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      if (table === undefined) return false;
      if (table) yield* this.walkTo(table, 2);
      this.send({ type: "craft", recipe: r.id, n: times });
      yield* this.as("craft", () => this.crafting(200));
    }
    return this.held(item) >= n;
  }

  /** What the hands may pick while something is being made, the most wanted first (brain.ts). */
  meanwhile: () => string[] = () => [];

  /** Seconds until all that is being crafted is made. */
  private get crafted(): number {
    return this.crafts.reduce((n, j) => n + (this.rules.recipes.find((r) => r.id === j.recipe)?.seconds ?? 0) - j.t, 0);
  }
  /** Is there still room in the bag for what is being made? */
  private get roomy(): boolean {
    const outs = new Map<string, number>();
    for (const j of this.crafts) {
      const out = this.rules.recipes.find((r) => r.id === j.recipe)?.out;
      if (out) outs.set(out.id, (outs.get(out.id) ?? 0) + out.n);
    }
    return [...outs].every(([id, n]) => this.bagRoom(id) >= n);
  }

  /** Waits for what is being crafted, `most` seconds at most. It is made wherever he is: the hands pick meanwhile. */
  protected *crafting(most: number): Steps {
    yield* this.until(() => !this.crafts.length, most, {
      moment: this.crafted > SPARE ? 0 : most,
      back: () => this.crafted < 1 || !this.roomy,
      // (no errand it would come back from with nothing)
      about: Math.min(ABOUT, (this.crafted - PICKS) * WALK),
    });
  }

  /**
   * Waits until `over`, `most` seconds at most: the one way to wait for what is made or grows without the hands. They never stand idle:
   * past a `moment` they pick `items` about, until `back` calls them. They may end some way off: whoever needs them there walks back.
   */
  *until(over: () => boolean, most: number, { items = this.meanwhile(), moment = SPARE, back = over, about = ABOUT }: { items?: string[]; moment?: number; back?: () => boolean; about?: number } = {}): Steps {
    const from = this.s.time, late = (t: number) => this.s.time - from >= t - 1e-6;
    while (!over() && !late(Math.min(moment, most))) yield* this.wait(1);
    const end = () => over() || back() || late(most);
    for (const item of items) if (!end()) yield* this.as("gather", () => this.picking(item, this.bagRoom(item), this.pos, about, end));
    while (!over() && !late(most)) yield* this.wait(1);
  }

  /** Makes a recipe by hand, `n` times (a tool too). */
  *craft(id: string, n = 1): Steps<boolean> {
    const r = this.rules.recipes.find((x) => x.id === id)!, table = r.at === "hand" ? null : this.all(r.at).find((q) => q.built);
    if (table === undefined || this.lacks(r.in.map((c) => ({ id: c.id, n: c.n * n })))) return false;
    yield* this.empty(r.in);
    // the rarest first, before somebody else takes it; what was found stays in the bag for the next try
    for (const c of [...r.in].sort((x, y) => this.have(x.id) / x.n - this.have(y.id) / y.n)) if (!(yield* this.fetch(c.id, c.n * n))) return false;
    if (table) yield* this.walkTo(table, 2);
    const ok = !this.send({ type: "craft", recipe: id, n }).some((e) => e.type === "refused");
    yield* this.as("craft", () => this.crafting(300));
    return ok;
  }

  // ---------- plants and ores ----------

  /** The city holds all it keeps of this (set by the knowledge, by age only). */
  enough: (item: string) => boolean = () => false;

  private stands = (p: Point) => {
    const t = this.s.harvested[`${p.x},${p.y}`];
    return t === undefined || (t !== null && t <= this.s.time);
  };

  /** The tiles the game draws bare, though what grew there still stands for the rules: the paths, and one tile round each building. */
  private beside(): Set<string> {
    const out = new Set(Object.keys(this.s.paths));
    for (const p of this.s.placed) for (const c of p.cells) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.add(`${c.x + dx},${c.y + dy}`);
    return out;
  }

  private round(item: string, at: Point, r: number): Plant[] {
    return this.world.around(at.x, at.y, r).filter((q) => q.item === item || q.also === item);
  }

  /** The nearest plant of it that stands, however far: past the land the mayor sees whole, patch by patch. */
  wild(item: string, from: Point): Point | undefined {
    let best: Point | undefined, far = Infinity;
    for (const q of this.world.of(item)) {
      const d = dist(q, from);
      if (d < far && this.stands(q)) [best, far] = [q, d];
    }
    if (best) return best;
    for (const t of patches(this.s, item, from)) {
      const q = this.round(item, t, 6).find(this.stands);
      if (q) return q;
      // (the whole patch, and it is forgotten when nothing of it will ever come back)
      const all = this.round(item, t, PATCH), other = all.find(this.stands);
      if (other) return other;
      if (all.every((z) => this.s.harvested[`${z.x},${z.y}`] === null)) this.send({ type: "atlas", atlas: without(this.s.atlas!, item, t) });
    }
  }

  /** Picks `n` more of `item` on the plants and ores, the nearest first. Gives what was picked. */
  *pick(item: string, n: number, near: Point = this.pos): Steps<number> {
    return yield* this.as("gather", () => this.picking(item, n, near));
  }

  protected *picking(item: string, n: number, near: Point, most = 260, over = () => false): Steps<number> {
    const start = this.held(item), goal = start + Math.min(n, this.bagRoom(item));
    yield* this.walkTo(near, 12);
    const bad = new Set<string>(), hidden = this.beside();
    const animal = item === "meat" || item === "hide";
    for (let guard = 0; guard < 200 && this.held(item) < goal && !over(); guard++) {
      let best: Plant | null = null, far = Infinity;
      const nearest = (list: readonly Plant[]) => {
        for (const p of list) {
          const k = `${p.x},${p.y}`, // (a plant that also gives a thing there is enough of stands farther: nothing would ever clear that pile)
          d = dist(p, this.pos) + (hidden.has(k) ? HIDDEN : 0) + (p.also && p.also !== item && this.enough(p.also) ? SURPLUS : 0);
          if (d < far && this.stands(p) && !bad.has(k)) [best, far] = [p, d];
        }
      };
      nearest(animal ? animalsNear(this.s.seed, this.pos.x, this.pos.y, 60).filter((a) => a.label === (item === "meat" ? GAME_MEAT : GAME_HIDE)) : this.world.of(item));
      // (out there, past the land seen whole: what stands round the hands)
      if (!animal && most >= 260 && far > 260) nearest(this.round(item, this.pos, 30));
      best = best as Plant | null;
      if (!best || far > most) break;
      yield* this.walkTo(best, 2);
      for (let hits = 0; hits < 400 && this.held(item) < goal && this.stands(best) && !over(); hits++) {
        const no = this.send({ type: "harvest", x: best.x, y: best.y, sheet: best.sheet, label: best.label }).find((e) => e.type === "refused");
        if (no?.type === "refused" && no.reason !== "gesture_busy") {
          if (no.reason === "bag_full" || no.reason === "ore_unknown") return this.held(item) - start;
          bad.add(`${best.x},${best.y}`);
          break;
        }
        yield* this.wait(this.rules.settings.gestureSeconds);
      }
    }
    return this.held(item) - start;
  }
}

/**
 * The town of « Les Mauvais Coups » as it is laid at the start (CITY.md, third pass): the burglary places and their watchers,
 * the gathering places with their crowd and hard job, the other targets, the gangs, and who joins as the night goes. Pure.
 */
import type { Spot } from "../beasts/arena.ts";
import { DECKS } from "../decks/decks.ts";
import type { Block, Grand } from "../grand/ground.ts";
import { about, spread } from "../grand/plan.ts";
import { far, type People } from "./people.ts";
import { type Actor, type Crowded, type Job, type Kind, N, type Part, PARTS, PURSE, type Site, type Target, type TargetKind, TARGETS } from "./table.ts";

/** What block of which game holds. */
const HOLDS: Record<string, TargetKind> = { feast: "burgle", mission: "safe", haul: "crate", dungeon: "loot", fire: "burn" };
const ORDER: Part[] = ["window", "till", "cellar", "shed", "safe"];
const HOUSES = ["Chez le notaire", "Chez la meunière", "Chez le drapier", "Chez l'apothicaire"];

export class Town {
  readonly targets: Target[] = [];
  readonly actors: Actor[] = [];
  readonly sites: Site[] = [];
  readonly crowds: Crowded[] = [];
  /** Who joins at that step of money (1 the first: rank 2). */
  readonly later: { step: number; kind: Kind; actor: Actor }[] = [];
  constructor(private grand: Grand, private people: People, private rng: () => number, private vault: Block, private start: Spot) {}

  private target(kind: TargetKind, at: Spot, more: Partial<Target> = {}): Target {
    const k = TARGETS[kind], of = more.part ? PARTS[more.part] : k;
    const t: Target = { id: this.targets.length, rank: 1, kind, x: at.x, y: at.y, z: this.people.ground(at.x, at.y), value: of.value, weight: of.weight, icon: of.icon, name: of.name, ready: kind !== "vault", wait: 0, someone: false, site: -1, danger: 0, who: "", crowd: false, ...more };
    this.targets.push(t);
    return t;
  }
  private any(all: Spot[]): Spot {
    return all[Math.floor(this.rng() * all.length)];
  }
  round(at: Spot, reach: number): Spot {
    const near = about(this.grand, at, reach);
    return near.length ? this.any(near) : at;
  }
  /** Somebody who stands where it sees that place from `near` to `reach` tiles, and at times looks away. */
  private watcher(kind: Kind, over: Spot, near: number, reach: number, every: number, away: number, more: Partial<Actor> = {}): Actor {
    const all = about(this.grand, over, Math.ceil(reach)).filter((p) => far(p, over) >= near && far(p, over) <= reach);
    const clear = all.filter((p) => this.people.sees(this.people.make(kind, p, Math.atan2(over.y - p.y, over.x - p.x)), over, 1.3));
    const from = clear.length ? this.any(clear) : all.length ? this.any(all) : over, base = Math.atan2(over.y - from.y, over.x - from.x);
    return this.people.make(kind, from, base, { post: { base, swing: Math.PI, every, away, phase: this.rng() * every }, ...more });
  }
  private walker(from: Spot, way: Spot[], pursed: boolean, more: Partial<Actor> = {}): Actor {
    const a = this.people.make("walker", from, this.rng() * 6.28, { way, purse: pursed ? PURSE.value : 0, wait: pursed ? 0 : 1e9, pause: this.rng() * 3, ...more });
    this.actors.push(a);
    return a;
  }
  private join(step: number, actor: Actor): void {
    this.later.push({ step, kind: actor.kind, actor });
  }

  lay(scale: number): void {
    const g = this.grand, own = g.blocks.filter((b) => b.deck), blocks = (own.length ? own : g.blocks).filter((b) => b !== this.vault);
    const kindOf = (b: Block): TargetKind => {
      const k = b.deck ? HOLDS[DECKS[b.deck].game] ?? "burgle" : "burgle";
      return k === "loot" && !b.roles.includes("lair") ? "burgle" : k;
    };
    // burglary places: the homes first, never the last block of a kind; spread over the town
    const count = new Map<TargetKind, number>();
    for (const b of blocks) count.set(kindOf(b), (count.get(kindOf(b)) ?? 0) + 1);
    const houses: Block[] = [], worth = (b: Block) => (kindOf(b) === "burgle" ? 100 : b.roles.includes("home") ? 50 : 0) + (kindOf(b) !== "burgle" && count.get(kindOf(b))! < 2 ? -1000 : 0) + Math.min(40, ...houses.map((h) => far(h.door, b.door))) + Math.min(10, far(b.door, this.start));
    while (houses.length < 3 && houses.length < blocks.length) {
      const b = blocks.filter((o) => !houses.includes(o)).reduce((a, c) => worth(c) > worth(a) ? c : a);
      houses.push(b), count.set(kindOf(b), count.get(kindOf(b))! - 1);
    }
    houses.forEach((b) => this.house(b.door));
    const most: Partial<Record<TargetKind, number>> = { loot: 2, burn: 2 }, had: Partial<Record<TargetKind, number>> = {};
    for (const b of blocks) {
      if (houses.includes(b)) continue;
      let kind = kindOf(b);
      if ((had[kind] ?? 0) >= (most[kind] ?? 99)) kind = "burgle";
      had[kind] = (had[kind] ?? 0) + 1;
      // (a home on its own is a window: what one starts with)
      const t = this.target(kind, b.door, kind === "burgle" ? { part: "window" } : { rank: kind === "loot" ? 4 : 3 });
      if (kind === "burgle") t.someone = this.rng() < N.home;
      if (kind === "loot") this.gang(t);
    }
    this.gathers(scale);
    this.target("vault", this.vault.door, { rank: 5 });
    for (const { block } of spread(g.blocks.map((block) => ({ block, n: 0 })), Math.min(N.walkers, g.blocks.length), this.rng)) this.stroller(block, 0);
    for (let k = g.blocks.length; k < N.walkers; k++) this.stroller(g.blocks[Math.floor(this.rng() * g.blocks.length)], k);
  }
  private stroller(block: Block, k: number): void {
    const from = this.round(block.door, 4);
    this.walker(from, this.people.round([from, this.round(block.door, 6), this.round(from, 8)]), k % N.pursed === 0);
  }
  private house(door: Spot): void {
    const site: Site = { id: this.sites.length, x: door.x, y: door.y, name: HOUSES[this.sites.length % HOUSES.length], parts: [], emptied: false };
    this.sites.push(site);
    const free = about(this.grand, door, 6).filter((p) => this.targets.every((t) => far(t, p) > 1.8)), at: Spot[] = [free[0] ?? door];
    while (at.length < ORDER.length) {
      // each about two tiles and a half from those already there
      const ok = free.filter((p) => at.every((q) => far(p, q) >= 2.4));
      at.push(ok[0] ?? this.any(free.length ? free : [door]));
    }
    ORDER.forEach((part, k) => site.parts.push(this.target("burgle", at[k], { part, site: site.id, rank: part === "window" ? 1 : part === "safe" ? 3 : 2, someone: part === "window" && this.rng() < N.home })));
    const [, , cellar, shed, safe] = site.parts;
    // one neighbour at once; at the second rank the others and the dogs; at the third a watchman at each house
    const neighbour = this.watcher("neighbour", cellar, 2.2, 3.6, 7, 3.2);
    if (site.id === 0) this.actors.push(neighbour);
    else this.join(1, neighbour);
    this.join(1, this.watcher("dog", shed, 2, 3, 6, 2.5, { tied: true }));
    const way = this.people.round([this.round(safe, 3), this.round(shed, 3), this.round(cellar, 3)]);
    this.join(2, this.people.make("watchman", way[0], 0, { way, pause: 1 }));
  }
  /** Two thugs about a loot, their backs to it. */
  private gang(t: Target): void {
    const spots = about(this.grand, t, 3).filter((p) => far(p, t) >= 1.6);
    for (let k = 0; k < 2 && spots.length; k++) {
      const p = spots[Math.floor((k + this.rng() * 0.6) / 2 * spots.length)];
      this.join(3, this.people.make("thug", p, Math.atan2(p.y - t.y, p.x - t.x), { spot: { x: t.x, y: t.y } }));
    }
  }
  /** Three gathering places, in the open and apart: a crowd in each, and its hard job. */
  private gathers(scale: number): void {
    const g = this.grand, grid = g.made.grid, all = [...g.inside].filter((_, k) => k % 7 === 0).map((i) => ({ x: grid.x + i % grid.w + 0.5, y: grid.y + Math.floor(i / grid.w) + 0.5 }));
    const roomy = all.map((p) => ({ p, room: about(g, p, 3).length })).filter((o) => o.room >= 25);
    const pool = roomy.length >= 8 ? roomy : all.map((p) => ({ p, room: about(g, p, 3).length }));
    const centres: Spot[] = [];
    while (centres.length < 3) {
      const score = (o: { p: Spot; room: number }) => o.room * 0.3 + Math.min(18, ...centres.map((c) => far(c, o.p)), far(o.p, this.vault.door)) * 2 + Math.min(10, far(o.p, this.start)) + Math.min(5, ...this.targets.map((t) => far(t, o.p))) * 3;
      centres.push(pool.reduce((a, b) => score(b) > score(a) ? b : a).p);
    }
    const names = [["Le marché", "La caisse du marché", "Attends que le marchand tourne le dos."], ["La place", "Le riche et ses gardes", "Vide sa poche par derrière quand le garde ne regarde plus."], ["La taverne", "La vitrine", "Deux guetteurs : frappe quand les deux regardent ailleurs, ou assommes-en un."]];
    centres.forEach((c, k) => {
      this.crowds.push({ x: c.x, y: c.y, radius: 3.5 * scale, name: names[k][0], job: names[k][1], how: names[k][2] });
      const spots = about(g, c, 3);
      for (let i = 0; i < N.crowd; i++) {
        const from = spots[Math.floor((i + this.rng()) / N.crowd * spots.length)] ?? c;
        this.walker(from, this.people.round([from, this.round(c, 2), this.round(c, 2)]), i % N.pursed === 0);
      }
    });
    const [market, square, tavern] = centres;
    const till = this.target("burgle", this.free(market), { part: "market" as Job, rank: 4 });
    this.join(3, this.watcher("bodyguard", till, 2, 3, 7, 3.2, { job: true }));
    const glass = this.target("burgle", this.free(tavern), { part: "showcase" as Job, rank: 4 });
    // two on either side, in step: both turn away together for a while
    const one = this.watcher("bodyguard", glass, 2, 3.2, 9, 4.5, { job: true });
    const other = this.watcher("bodyguard", { x: glass.x, y: glass.y }, 2, 3.2, 9, 4.5, { job: true });
    const opposite = about(g, glass, 3).filter((p) => far(p, glass) >= 2 && far(p, one) > 2.5);
    if (opposite.length) {
      const p = opposite.reduce((a, b) => far(b, one) > far(a, one) ? b : a), base = Math.atan2(glass.y - p.y, glass.x - p.x);
      Object.assign(other, { x: p.x, y: p.y, z: this.people.ground(p.x, p.y), look: base, way: [p], spot: p });
      other.post!.base = base;
    }
    other.post!.phase = one.post!.phase;
    this.join(3, one), this.join(3, other);
    // the rich one strolls about the square, a guard beside and one behind
    const way = this.people.round([this.round(square, 2), this.round(square, 4), this.round(square, 4)]);
    const rich = this.people.make("walker", way[0], 0, { way, purse: N.rich, rich: true });
    this.join(3, rich);
    for (const [ahead, side] of [[0.3, 1.4], [-1.1, -1.1]]) this.join(3, this.people.make("bodyguard", this.round(way[0], 1), 0, { job: true, with: { who: rich, ahead, side } }));
  }
  private free(c: Spot): Spot {
    return about(this.grand, c, 4).find((p) => this.targets.every((t) => far(t, p) > 2.5)) ?? c;
  }
}

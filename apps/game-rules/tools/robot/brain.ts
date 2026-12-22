/**
 * The robot's decisions, one at a time: finish the sites, feed the research, put up what lacks most,
 * bring what the far outposts dug, then work with its hands. Everything is read from the state, so a
 * game can be taken up again from a save.
 */
import { launchMissing } from "../../../../libs/engine/game/ending.ts";
import { placeOf } from "../../../../libs/engine/game/parts.ts";
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import { availableBuilds } from "../../../../libs/engine/game/state.ts";
import { housesBonus } from "../../../../libs/engine/game/walking.ts";
import type { BuildDef, Placed, Point, Stack } from "../../../../libs/engine/game/types.ts";
import { type Bill, billOf, outs, WILD } from "./plan.ts";
import { CAMP, dist, Player } from "./player.ts";

/** People wanted at each age, room in the camp's reserves, schools. */
const PEOPLE = [10, 30, 46, 60, 74, 88, 100, 112, 124];
const ROOM = [120, 700, 1200, 1800, 2600, 3400, 4200, 5000, 6000];
const SCHOOLS = [1, 2, 3, 3, 3, 3, 3, 3, 3];
/** A resource farther than this is dug from an outpost with its own huts and reserves. */
const FAR = 26;
const LIGHT = 22;

export class Brain {
  bill!: Bill;
  /** What the last building wanted lacked. */
  lack = "";
  private staffed = -1e9;
  private billed = -1e9;
  private asked: Stack[] = [];
  private visited = new Map<string, number>();

  constructor(readonly p: Player) {}

  private get age() {
    return Math.min(9, this.p.s.age);
  }

  private people = () => this.p.s.citizens.length;
  private beds = (at?: Point) => this.p.s.placed.reduce((n, q) => n + (!at || dist(q, at) < CAMP ? (this.p.def(q.build).houses ?? -9) + housesBonus(this.p.s, this.p.rules) : 0) * Number(!!this.p.def(q.build).houses), 0);
  private idle = () => this.p.s.citizens.filter((z) => z.job === null && z.phase !== "arriving" && dist(z, this.p.land.camp) < CAMP).length;
  private open = (id: string) => availableBuilds(this.p.s, this.p.rules).some((b) => b.id === id);

  /** One decision. Gives what was missing, or "" when something was done. */
  step(): string {
    const { p } = this;
    if (p.s.time - this.billed > 20) {
      this.bill = billOf(p, this.asked);
      this.billed = p.s.time;
    }
    if (p.s.time - this.staffed > 20) this.staff();
    this.research();
    this.tidy();
    for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
      const before = `${site.progress} ${JSON.stringify(site.due)}`;
      this.monument(site);
      p.work(site.id);
      const now = p.s.placed.find((q) => q.id === site.id)!;
      if (now.built || `${now.progress} ${JSON.stringify(now.due)}` !== before) return "";
    }
    if (this.haul()) return "";
    if (this.build()) return "";
    if (this.links()) return "";
    if (this.world()) return "";
    this.hands();
    return this.lack;
  }

  /** A post with nothing left to cut and no nursery beside it is taken back: its pieces serve elsewhere. */
  private tidy() {
    const { p } = this;
    const dry = p.s.placed.find((q) => q.empty === "plants_gone" && dist(q, p.pos) < CAMP && !p.s.placed.some((n) => p.def(n.build).planter && dist(n, q) < 7));
    if (!dry || p.s.inventory.slots.length > p.s.inventory.size - 3) return;
    p.walkTo(dry, 3);
    p.send({ type: "dismantle", id: dry.id });
  }

  // ---------- buildings ----------

  /** The buildings wanted, the most urgent first. */
  private wishes(): { id: string; at?: Point & { to?: Point } }[] {
    const { p, age } = this, out: { id: string; at?: Point & { to?: Point } }[] = [], n = (id: string) => p.all(id).length;
    const want = (id: string, at?: Point & { to?: Point }) => void out.push({ id, at });
    for (const id of ["campfire", "hut", "slab", "woodpile"]) if (!n(id)) want(id);
    if (p.depots().length && p.space() < 25) want("woodpile");
    if (p.s.ended) return out; // the rocket left: what is made now is for the hold (colony.ts)
    if (age === 1) for (const [id, most] of [["hut", 2], ["gatherer", 1], ["fibrepicker", 1], ["hut", 3], ["gatherer", 2], ["hut", 4]] as const) if (n(id) < most) want(id);
    if (age > 1) for (const id of ["carpenter", "fibrepicker"]) if (!n(id)) want(id);
    const shops = p.s.placed.filter((q) => p.def(q.build).workshop && !q.conf?.off).length;
    const relays = p.role("relay").length + p.s.placed.filter((q) => !q.built && p.def(q.build).role === "relay").length;
    if (shops && !relays && this.open("relay")) want("relay");
    const goal = PEOPLE[age - 1];
    if (this.people() + 2 > this.beds() && this.beds() < goal && this.idle() < 4) want(this.best("houses", ["tower", "brickhouse", "timberhouse", "cabane_b", "hut"]));
    if (p.space() < 60 || p.capacity() < ROOM[age - 1] * Math.min(1, 0.12 + this.people() / goal)) want(this.best("capacity", ["sortinghouse", "coldroom", "warehouse", "granary", "woodpile"]));
    if (relays < Math.ceil(shops / 2.5) && relays * 2 < this.people() / 3) want("relay");
    if (n("school") < Math.min(SCHOOLS[age - 1], 1 + this.people() / 10)) want("school");
    // light: a post out of every light works half at night
    if (age >= 2) {
      const dark = p.s.placed.find((q) => (p.def(q.build).extractor || p.def(q.build).workshop) && !p.s.placed.some((f) => p.def(f.build).light && dist(f, q) < LIGHT));
      if (dark) want("campfire", dark);
    }
    if (!p.all(this.bill.monument.id).length && (age > 1 || this.people() >= 5) && this.open(this.bill.monument.id)) want(this.bill.monument.id);
    this.power(want);
    // the makers that lack, then more of those that have too much to do
    const T = this.horizon();
    const makers = [...this.bill.minutes].filter(([id]) => this.open(id)).map(([id, m]) => {
      const def = p.def(id), stands = p.all(id).filter((q) => q.empty !== "plants_gone").length, crew = this.crewOf(def);
      return { id, def, stands, load: m / T / crew - stands * 0.95 };
    }).filter((x) => x.stands ? x.load > 0.3 && x.stands < 7 && this.people() > this.jobs() : this.bill.missing.includes(x.id));
    makers.sort((a, b) => Number(!!a.stands) - Number(!!b.stands) || (a.stands ? b.load - a.load : a.def.age - b.def.age));
    for (const m of makers) {
      const item = m.def.extractor?.item, src = item && !WILD.includes(item) ? p.land.source(item) : null;
      if (src && dist(src, p.land.camp) > FAR) continue; // an outpost: see `trip`
      want(m.id, this.grid(m.def));
    }
    if (this.open("nursery_tree") && n("nursery_tree") < Math.min(8, n("gatherer") + 1)) want("nursery_tree", p.all("gatherer")[n("nursery_tree") % Math.max(1, n("gatherer"))]);
    if ((this.bill.need.get("grain") ?? 0) > 60 && this.open("field") && n("field") < 4) want("field", p.all("reaper")[0] ?? p.all("grainpicker")[0]);
    if (age >= 2 && this.people() > 8) for (const [id, most] of [["fontaine", 3], ["banc", 1]] as const) if (n(id) < most) want(id);
    if (age >= 2 && n("hunter") < Math.ceil(this.people() / 25)) want("hunter");
    return out;
  }

  /** The biggest of the list that the camp can pay now, else the last. */
  private best(_: "houses" | "capacity", list: string[]) {
    return list.find((id) => this.open(id) && !this.p.lacks(this.p.cost(this.p.def(id)))) ?? list.at(-1)!;
  }

  /** People that work at one building of this kind. */
  private crewOf = (def: BuildDef) => def.extractor ? (def.extractor.item === "wood" || def.extractor.item === "fiber" ? 1 : placesOf(def)) : Math.min(this.idle() > 8 ? 4 : this.people() > 40 ? 3 : 2, placesOf(def));
  private jobs = () => this.p.s.placed.reduce((n, q) => n + (q.conf?.off ? 0 : q.conf?.crew ?? (this.p.def(q.build).role === "relay" ? 2 : placesOf(this.p.def(q.build)) ? 1 : 0)), 0);

  /** Minutes in which the camp can do its whole bill. */
  private horizon() {
    const hands = Math.max(1, (this.people() - this.p.role("relay").length * 2 - this.p.role("school").length) * 0.85);
    // half of the camp without a job: a few machines are the brake, they get more people and more of them
    const idle = this.idle() / Math.max(1, this.people());
    return Math.max(idle > 0.25 ? 2.5 : 5, [...this.bill.minutes].filter(([id]) => this.open(id)).reduce((n, [, m]) => n + m, 0) / hands * (idle > 0.25 ? 0.5 : 1));
  }

  private build(): boolean {
    const { p } = this, short = new Set<string>();
    this.asked = [];
    this.lack = "";
    for (const w of this.wishes()) {
      const cost = p.cost(p.def(w.id));
      const no = p.lacks(cost, short);
      if (!no) {
        const at = w.at ? { x: w.at.x, y: w.at.y } : undefined;
        if (p.raise(w.id, at, false, w.at?.to)) {
          this.billed = -1e9;
          return true;
        }
        this.lack ||= `${w.id}: no place`;
        continue;
      }
      this.lack ||= `${w.id}: ${no}`;
      short.add(no);
      if (this.asked.length < 12) this.asked.push(...cost);
    }
    return false;
  }

  /** The materials of the next stage of a monument, in the bag and the reserves beside it. */
  private monument(site: Placed) {
    const { p } = this, def = p.def(site.build), stage = def.stages?.[site.stage ?? 99];
    if (!stage || site.due) return;
    const f = site.costFactor ?? 1;
    const cost = stage.cost.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * f)) }));
    if (site.progress < (site.stage! / def.stages!.length) - 1e-6 || p.lacks(cost)) return;
    p.empty(cost);
    // the outputs of the workshops do not count for the monument: they go to the bag
    for (const c of cost) if (p.held(c.id) + p.stored(c.id, p.depots(site, 29)) < c.n) p.fetch(c.id, c.n);
  }

  // ---------- power ----------

  /** Where the next pole goes: by the power plant, then step by step along a straight line to a machine without power. */
  private wire(plant: Placed, users: Placed[]): (Point & { to?: Point }) | null {
    const { p } = this, r = p.def("pole").pole!.radius - 0.5, line = p.all("pole").filter((x) => dist(x, plant) < r), rest = p.all("pole").filter((x) => !line.includes(x));
    if (!line.length) return { x: plant.x, y: plant.y };
    for (let i = 0; i < line.length; i++) for (const x of [...rest]) if (dist(x, line[i]) <= r * 2) line.push(...rest.splice(rest.indexOf(x), 1));
    const dark = users.find((q) => !line.some((x) => dist(x, q) < r));
    if (!dark) return null;
    const last = line.sort((a, b) => dist(a, dark) - dist(b, dark))[0];
    return { x: last.x, y: last.y, to: { x: dark.x, y: dark.y } };
  }

  /** An electric machine stands near the power plant; a steam one by the steam engine that has the most left to give (the grid reaches 12 steps of path). */
  private grid(def: BuildDef): Point | undefined {
    const { p } = this;
    if (!def.power?.needs) return undefined;
    if (def.power.grid === "electric") return p.s.placed.find((q) => p.def(q.build).power?.fuel && p.def(q.build).power!.grid === "electric");
    const steam = p.s.placed.filter((q) => p.def(q.build).power?.grid === "steam");
    const left = (g: Placed) => steam.filter((q) => dist(q, g) < 10).reduce((n, q) => n + (p.def(q.build).power!.gives ?? 0) - (p.def(q.build).power!.needs ?? 0), 0);
    return steam.filter((g) => p.def(g.build).power!.gives).sort((a, b) => left(b) - left(a))[0];
  }

  private power(want: (id: string, at?: Point & { to?: Point }) => void) {
    const { p } = this;
    for (const grid of ["steam", "electric"] as const) {
      const users = p.s.placed.filter((q) => p.def(q.build).power?.needs && p.def(q.build).power!.grid === grid && dist(q, p.land.camp) < 90);
      const gen = p.rules.builds.find((b) => b.power?.gives && !b.power.sun && b.power.grid === grid)!;
      const gives = p.all(gen.id).length * gen.power!.gives!, asks = users.reduce((n, q) => n + (q.conf?.off ? 0 : p.def(q.build).power!.needs!), 0);
      const soon = this.bill.missing.map((id) => p.def(id)).find((d) => d.power?.grid === grid && d.power.needs && this.open(d.id));
      if (this.open(gen.id) && (soon || asks > gives) && gives < asks + (soon?.power!.needs ?? 0)) want(gen.id, p.all(gen.id)[0]);
      // a steam machine out of reach of every engine gets one beside it
      const cold = grid === "steam" && this.open(gen.id) && users.find((q) => q.built && !q.conf?.off && !p.all(gen.id).some((g) => dist(g, q) < 10));
      if (cold) want(gen.id, cold);
      if (grid === "electric" && this.open("pole") && p.all(gen.id)[0]) {
        const mid = (q: Placed) => ({ ...q, x: q.cells.reduce((n, c) => n + c.x, 0) / q.cells.length, y: q.cells.reduce((n, c) => n + c.y, 0) / q.cells.length }); // the reach is counted from the middle
        const at = this.wire(mid(p.all(gen.id)[0]), users.filter((q) => q.built).map(mid));
        if (at) want("pole", at);
      }
    }
  }

  // ---------- the people ----------

  /** Shares the people between the buildings, from the minutes of work each kind has left. */
  private staff() {
    const { p } = this, T = this.horizon();
    this.staffed = p.s.time;
    const byKind = new Map<string, Placed[]>();
    for (const q of p.s.placed) if (q.built && (p.def(q.build).workshop || p.def(q.build).extractor)) (byKind.get(q.build) ?? byKind.set(q.build, []).get(q.build)!).push(q);
    for (const [id, list] of byKind) {
      const def = p.def(id), item = def.extractor?.item ?? def.workshop!.out[0].id, stock = p.have(item);
      const minutes = this.bill.minutes.get(id) ?? 0, base = ["wood", "stone", "fiber", "meat", "plank"].includes(item) && stock < 60 + 15 * this.age;
      let rest = Math.max(minutes / T, minutes > 0 || base ? 0.5 : 0);
      const priority = (stock < 12 && minutes > 0) || item === "wood" ? 2 : 1;
      for (const q of list) {
        const far = dist(q, p.land.camp) > CAMP;
        const crew = far ? (minutes > 0 ? placesOf(def) : 0) : Math.min(this.crewOf(def), Math.max(0, Math.ceil(rest - 0.15)));
        rest -= crew;
        const set: Record<string, unknown> = {};
        if (!!q.conf?.off !== (crew === 0)) set.off = crew === 0;
        if (crew && (q.conf?.crew ?? 1) !== crew) set.crew = crew;
        if (crew && (q.conf?.priority ?? 1) !== priority) set.priority = priority;
        if (Object.keys(set).length) p.send({ type: "configure", id: q.id, set });
      }
    }
  }

  // ---------- research ----------

  private research() {
    const { p } = this;
    if (!p.s.research) {
      const ready = this.bill.unlocks.filter((u) => !p.s.unlocks.includes(u.id) && (u.needs ?? []).every((n) => p.s.unlocks.includes(n)) && !u.cost.some((c) => p.have(c.id) < Math.min(3, c.n) && !p.recipe(c.id)));
      const next = ready.sort((a, b) => a.cost.reduce((n, c) => n + c.n, 0) - b.cost.reduce((n, c) => n + c.n, 0))[0];
      if (next) {
        p.send({ type: "research", unlock: next.id });
        this.billed = -1e9;
      }
    }
    const run = p.s.research, u = run && p.rules.unlocks.find((x) => x.id === run.unlock);
    if (!u || dist(p.pos, p.land.camp) > CAMP + 10) return;
    const carried = p.role("relay").length > 0;
    for (const c of u.cost) {
      const left = c.n - (run!.fed[c.id] ?? 0);
      if (left <= 0 || p.held(c.id) >= Math.min(left, 3)) continue;
      const stock = p.have(c.id);
      if (stock > 0) p.take(c.id, Math.min(left, 20));
      else if (p.recipe(c.id) && !p.lacks([{ id: c.id, n: Math.min(5, left) }])) p.fetch(c.id, Math.min(5, left));
    }
    if (carried) return;
    // no carrier yet: the player brings the vials to the school too
    const school = p.role("school")[0];
    if (school) for (const c of u.cost) if (p.held(c.id) > 4) (p.walkTo(school, 2), p.send({ type: "deposit", id: school.id, item: c.id, n: p.held(c.id) - 3 }));
  }

  // ---------- the player's hands ----------

  private raws(): string[] {
    return [...this.bill.need.keys()].filter((i) => this.p.world.of(i).length > 0 && !this.p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !this.p.s.unlocks.includes(u.id)));
  }

  private hands() {
    const { p } = this;
    if (!p.role("relay").length && this.feed()) return;
    // what no building makes (pots, wheels) but a workshop asks: made by hand, put in the reserves
    for (const q of p.s.placed.filter((x) => x.built && !x.conf?.off)) {
      for (const c of p.def(q.build).workshop?.in ?? []) {
        const n = Math.min(10, this.bill.need.get(c.id) ?? 0);
        if (n < 1 || !p.recipe(c.id) || p.rules.builds.some((b) => outs(b, c.id) > 0) || p.have(c.id) + Player.in(q.input, c.id) >= Math.max(4, c.n * 2) || p.lacks([{ id: c.id, n: n + p.have(c.id) }])) continue;
        p.fetch(c.id, n + p.have(c.id));
        p.walkTo(q, 2);
        return void p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(p.held(c.id), p.def(q.build).workshop!.inCap - Player.in(q.input, c.id)) });
      }
    }
    if (!p.s.tools.length || p.s.tools.length < 3) {
      const tool = ["axe", "pickaxe", "knife"].find((t) => !p.s.tools.includes(t));
      const r = p.rules.recipes.find((x) => x.out.id === tool);
      if (r && p.all("slab")[0]?.built && !p.lacks(r.in) && r.in.every((c) => p.fetch(c.id, c.n))) {
        p.walkTo(p.all("slab")[0], 2);
        p.send({ type: "craft", recipe: r.id, n: 1 });
        return p.wait(5);
      }
    }
    // first what the most urgent building waits for, then the raw thing the camp will be short of first: its stock against what is still to do
    const list = this.raws().map((item) => {
      const need = this.bill.need.get(item)!, stock = p.have(item), src = p.land.source(item)!;
      const far = dist(src, p.land.camp) > FAR;
      const rate = p.s.placed.filter((q) => q.built && !q.conf?.off && dist(q, p.land.camp) < CAMP).reduce((n, q) => n + outs(p.def(q.build), item), 0);
      const since = far ? Math.min(1, (p.s.time - (this.visited.get(item) ?? -1e9)) / 400) : 1;
      return { item, need, far, src, short: Math.max(0, need - rate * 4) / (stock + 25) * since };
    }).filter((x) => x.short > 0 && !(x.far && this.p.s.time - (this.visited.get(x.item) ?? -1e9) < 60));
    list.sort((a, b) => b.short * (b.far ? 0.8 : 1) - a.short * (a.far ? 0.8 : 1));
    const wanted = this.lack.split(": ")[1], first = list.find((x) => x.item === wanted) ?? (wanted && p.world.of(wanted).length && dist(p.land.source(wanted)!, p.land.camp) <= FAR ? { item: wanted, need: 30, far: false, src: p.land.camp } : undefined);
    const top = first ?? list[0];
    const full = p.depots().length > 0 && p.space() < 15;
    if (!top || (full && (top !== first || p.bagRoom(top.item) < 30))) {
      if (full) this.lack ||= "reserves full";
      p.empty();
      return p.wait(4);
    }
    if (top.far) return this.trip(top.item, top.src, top.need);
    p.empty([]);
    p.pick(top.item, Math.max(20, Math.min(top.need, 60)), p.pos);
    p.empty([]);
  }

  /** Without a carrier the player feeds the workshops and empties them. */
  private feed(): boolean {
    const { p } = this;
    let did = false;
    for (const q of p.s.placed.filter((x) => x.built && p.def(x.build).workshop && !x.conf?.off)) {
      for (const c of p.def(q.build).workshop!.in) {
        const n = p.def(q.build).workshop!.inCap - Player.in(q.input, c.id);
        if (n < c.n * 2 || p.have(c.id) < c.n) continue;
        p.take(c.id, Math.min(n, p.have(c.id)));
        if (!p.held(c.id)) continue;
        p.walkTo(q, 2);
        p.send({ type: "deposit", id: q.id, item: c.id, n: Math.min(n, p.held(c.id)) });
        did = true;
      }
    }
    return did;
  }

  /** The outposts not too far get a road (and a bridge): the people of the camp work there, the carriers go and fetch. */
  private links(): boolean {
    const { p } = this;
    if (!p.s.unlocks.includes("pont")) return false;
    for (const mine of p.s.placed.filter((q) => q.built && p.def(q.build).extractor && dist(q, p.land.camp) > CAMP && dist(q, p.land.camp) < 62)) {
      const k = `road ${mine.x},${mine.y}`;
      if (p.s.time - (this.visited.get(k) ?? -1e9) < 300) continue;
      this.visited.set(k, p.s.time);
      const way = p.land.link(mine);
      if (!way) continue;
      if (way.wet && (p.lacks([{ id: "wood", n: way.wet * 2 }]) || !p.fetch("wood", way.wet * 2))) continue;
      if (p.send({ type: "path", tiles: way.tiles, on: true }).some((e) => e.type === "pathChanged")) return true;
    }
    return false;
  }

  /** What the camp is out of and an outpost has ready comes first: a run of a minute, and the machines go on. */
  private haul(): boolean {
    const { p } = this;
    if (p.space() < 100) return false;
    for (const item of this.raws()) {
      const need = this.bill.need.get(item)!, src = p.land.source(item)!;
      if (need < 40 || p.have(item) > Math.min(80, need / 3) || dist(src, p.land.camp) <= FAR || p.s.time - (this.visited.get(item) ?? -1e9) < 90) continue;
      if (p.stored(item, p.depots(src, 20)) < 100) continue;
      this.trip(item, src, need);
      return true;
    }
    return false;
  }

  /** Goes to a far resource: builds or enlarges the outpost when much is asked, loads its reserves, digs the rest by hand. */
  private trip(item: string, src: Point, need: number) {
    const { p } = this;
    this.visited.set(item, p.s.time);
    const dry = p.s.placed.filter((q) => dist(q, src) < 20 && q.empty === "plants_gone" && p.def(q.build).extractor?.item === item).length;
    if (dry > 1 && p.stored(item, p.depots(src, 20)) < 60 && p.land.leave(item, src)) src = p.land.source(item)!;
    const rate = (b: BuildDef) => b.extractor!.perMin * placesOf(b);
    const def = p.rules.builds.filter((b) => b.extractor?.item === item && !b.power && this.open(b.id)).sort((a, b) => rate(b) - rate(a))[0];
    p.empty();
    const list: string[] = [], here = p.s.placed.filter((q) => dist(q, src) < 20);
    const n = (id: string) => here.filter((q) => q.build === id).length;
    if (def && this.people() >= 10 && p.role("relay").length && need > 60) {
      if (!n("campfire")) list.push("campfire");
      const mines = Math.min(this.age >= 7 ? 5 : 3, Math.round(0.4 + need / (def.extractor!.perMin * placesOf(def) * 12)));
      for (let k = n(def.id); k < mines; k++) list.push(def.id);
      const beds = here.reduce((k, q) => k + (p.def(q.build).houses ?? 0), 0);
      for (let k = beds; k < mines * placesOf(def); k += 2) list.push("hut");
      const full = p.capacity(p.depots(src, 20));
      for (let k = full; k < Math.min(need, 120 + 120 * this.age); k += 60) list.push("woodpile");
    }
    // what can be paid now, within the bag
    const load: Stack[] = [], go: string[] = [];
    for (const id of list) {
      const next = [...load];
      for (const c of p.cost(p.def(id))) {
        const k = next.findIndex((x) => x.id === c.id);
        if (k < 0) next.push({ ...c });
        else next[k] = { id: c.id, n: next[k].n + c.n };
      }
      if (p.lacks(next) || next.reduce((k, x) => k + Math.ceil(x.n / 20), 0) > p.s.inventory.size - 2) break;
      load.splice(0, load.length, ...next);
      go.push(id);
    }
    if (list.length && !go.includes(def!.id) && !n(def!.id)) go.length = load.length = 0;
    for (const c of load) p.fetch(c.id, c.n);
    p.as("trip", () => p.walkTo(src, 6));
    for (const id of go) p.raise(id, src, true);
    const depots = p.depots(src, 20), free = () => p.bagRoom(item), want = Math.min(need * 1.3 + 80, 20 * (p.s.inventory.size - 1));
    p.take(item, Math.min(want, p.held(item) + free()), depots);
    const dug = p.held(item);
    if (p.held(item) < Math.min(want, here.some((q) => q.build === def?.id) ? 80 : 160 + 40 * this.age)) p.pick(item, Math.min(want, 160 + 40 * this.age) - p.held(item), src);
    if (Deno.env.get("ROBOT_LOG")) console.log(`    trip ${item}: need ${need}, built ${go.join(" ") || "-"} of ${list.join(" ") || "-"}, took ${dug}, brings ${p.held(item)}, ${((p.s.time - this.visited.get(item)!) / 60).toFixed(1)} min`);
    p.as("trip", () => p.walkTo(p.land.camp, 8));
    p.empty();
    this.billed = -1e9;
  }

  // ---------- the world: parts of the capsule, the launch ----------

  private world(): boolean {
    const { p } = this, { rules } = p;
    for (const part of rules.parts ?? []) {
      if (part.age > p.s.age || p.s.found?.[part.id] !== undefined || this.people() < 5) continue;
      if (p.s.time - (this.visited.get(part.id) ?? -1e9) < 600) continue;
      this.visited.set(part.id, p.s.time);
      p.empty();
      p.as("trip", () => p.walkTo(placeOf(p.s, rules, part), 4));
      p.send({ type: "findPart", id: part.id });
      p.as("trip", () => p.walkTo(p.land.camp, 8));
      return true;
    }
    for (const part of rules.parts ?? []) {
      if (p.s.ended || p.s.found?.[part.id] === undefined || p.have(part.fixed) || p.lacks([{ id: part.fixed, n: 1 }]) || p.role("launchpad")[0]?.store.some((x) => x.id === part.fixed)) continue;
      return p.fetch(part.fixed, 1);
    }
    const pad = p.role("launchpad")[0];
    if (!pad || p.s.launch || p.s.ended) return false;
    const missing = launchMissing(p.s, rules);
    if (!missing.length) return p.send({ type: "launch" }), true;
    for (const m of missing) {
      if (!p.have(m.id)) continue;
      p.take(m.id, Math.min(m.n, p.have(m.id)));
      if (!p.held(m.id)) continue;
      p.walkTo(pad, 2);
      p.send({ type: "deposit", id: pad.id, item: m.id, n: Math.min(m.n, p.held(m.id)) });
      return true;
    }
    return false;
  }
}

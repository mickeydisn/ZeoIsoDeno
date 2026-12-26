/**
 * The robot's decisions, one at a time: finish the sites, feed the research, put up what lacks most,
 * bring what the far outposts dug, then work with its hands. Everything is read from the state, so a
 * game can be taken up again from a save.
 */
import { SHOP_AGE, SHOP_BUILDS } from "./street.ts";
import { growCost, growMissing, growRoom } from "../../../../libs/engine/game/growing.ts";
import { sizeOf } from "../../../../libs/engine/game/levels.ts";
import { launchMissing } from "../../../../libs/engine/game/ending.ts";
import { placeOf } from "../../../../libs/engine/game/parts.ts";
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import { availableBuilds } from "../../../../libs/engine/game/state.ts";
import { bedsOf } from "../../../../libs/engine/game/walking.ts";
import { takesHands } from "../../../../libs/engine/game/handHelp.ts";
import { missingInput } from "../../../../libs/engine/game/workshops.ts";
import type { BuildDef, Placed, Point, Stack } from "../../../../libs/engine/game/types.ts";
import { rankHomes, rankStudies } from "./city.ts";
import { type Bill, billOf, outs, WILD } from "./plan.ts";
import { FAR, Outposts } from "./outposts.ts";
import { CAMP, dist, Player } from "./player.ts";
import { gridSpot, power } from "./power.ts";

/** People wanted at each age, room in the camp's reserves, schools. */
const PEOPLE = [10, 30, 46, 60, 74, 88, 100, 112, 124];
const ROOM = [120, 700, 1200, 1800, 2600, 3400, 4200, 5000, 6000];
const SCHOOLS = [1, 2, 3, 3, 3, 3, 3, 3, 3];
const LIGHT = 22;
/** The home of age 1, which grows unit by unit (growing.ts). */
const HOME = "grow_home1";

export class Brain {
  bill!: Bill;
  /** What the last building wanted lacked. */
  lack = "";
  private staffed = -1e9;
  billed = -1e9;
  private asked: Stack[] = [];
  readonly visited = new Map<string, number>();

  private out = new Outposts(this);

  constructor(readonly p: Player) {}

  get age() {
    return Math.min(9, this.p.s.age);
  }

  people = () => this.p.s.citizens.length;
  private beds = (at?: Point) => this.p.s.placed.reduce((n, q) => n + (!at || dist(q, at) < CAMP ? bedsOf(this.p.s, this.p.rules, q) || this.p.def(q.build).houses || 0 : 0), 0);
  private idle = () => this.p.s.citizens.filter((z) => z.job === null && z.phase !== "arriving" && dist(z, this.p.land.camp) < CAMP).length;
  open = (id: string) => availableBuilds(this.p.s, this.p.rules).some((b) => b.id === id);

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
    if (this.grow()) return "";
    if (this.out.haul()) return "";
    if (this.sow()) return "";
    if (this.build()) return "";
    if (this.out.links()) return "";
    if (this.world()) return "";
    this.hands();
    return this.lack;
  }

  /** A field sows from the reserves: the first wheat is picked by hand and put there. */
  private sow(): boolean {
    const { p } = this;
    if (!p.all("field").some((f) => f.built) || p.stored("grain") > 3 || !p.depots().length || !p.land.source("grain")) return false;
    const before = p.stored("grain");
    p.pick("grain", 10, p.pos);
    if (!p.held("grain")) return false;
    p.empty([]);
    // the reserves are full: nothing was put down, and to try again for ever kept it from building the next one
    return p.stored("grain") > before;
  }

  /** A post with nothing left to cut and no nursery beside it is taken back: its pieces serve elsewhere. */
  private tidy() {
    const { p } = this;
    const dry = p.s.placed.find((q) => q.empty === "plants_gone" && !p.def(q.build).extractor?.restPerMin && dist(q, p.pos) < CAMP && !p.s.placed.some((n) => p.def(n.build).planter && dist(n, q) < 7));
    if (!dry || p.s.inventory.slots.length > p.s.inventory.size - 3) return;
    p.walkTo(dry, 3);
    p.send({ type: "dismantle", id: dry.id });
  }

  // ---------- buildings ----------

  /** Brings their pieces to the growing buildings that have an order. */
  private grow(): boolean {
    const { p } = this;
    for (const q of p.s.placed.filter((x) => x.grow?.order && x.built && dist(x, p.land.camp) <= CAMP + 10)) {
      const missing = growMissing(p.rules, q, q.input);
      if (!missing.length || p.lacks(missing)) continue;
      const before = JSON.stringify(missing);
      p.supplyGrow(q);
      const now = p.s.placed.find((x) => x.id === q.id)!;
      if (JSON.stringify(growMissing(p.rules, now, now.input)) !== before) return true;
    }
    return false;
  }

  /** More beds in the homes that stand: "ordered", "waits" (some are coming already), or "place" another home. */
  private enlarge(): "ordered" | "waits" | "place" {
    const { p } = this, homes = p.all(HOME).filter((q) => dist(q, p.land.camp) <= CAMP + 10), def = p.def(HOME), units = [{ kind: "hut", n: 1 }];
    // (a start the generator refused is asked again only when the game is read again: it is not waited for)
    if (homes.some((q) => !q.built || (q.grow!.order && (q.grow!.grown.length || !q.grow!.order.asked)))) return "waits";
    const q = homes.find((q) => q.grow!.grown.length && !p.full.has(q.id) && !growRoom(def.grows!, q.grow!.done, units, p.s.unlocks, sizeOf(def, q)).refused && !p.lacks(growCost(def.grows!, units, q.grow!.done)));
    if (!q) return "place";
    p.send({ type: "growOrder", id: q.id, units });
    return "ordered";
  }

  /** The buildings wanted, the most urgent first. */
  private wishes(): { id: string; at?: Point & { to?: Point } }[] {
    const { p, age } = this, out: { id: string; at?: Point & { to?: Point } }[] = [], n = (id: string) => p.all(id).length;
    const want = (id: string, at?: Point & { to?: Point }) => void out.push({ id, at });
    for (const id of ["campfire", HOME, "slab", "woodpile"]) if (!n(id) && !(id === HOME && n("hut"))) want(id);
    if (p.depots().length && p.space() < 25) want("woodpile");
    if (p.s.ended) return out; // the rocket left: what is made now is for the hold (colony.ts)
    // homes are counted in beds, the others in buildings
    if (age === 1) for (const [id, most] of [[HOME, 4], ["gatherer", 1], ["fibrepicker", 1], [HOME, 6], ["gatherer", 2], [HOME, 8]] as const) if ((id === HOME ? this.beds() : n(id)) < most) want(id);
    if (age > 1) for (const id of ["carpenter", "fibrepicker"]) if (!n(id)) want(id);
    const shops = p.s.placed.filter((q) => p.def(q.build).workshop && !q.conf?.off).length;
    const relays = p.role("relay").length + p.s.placed.filter((q) => !q.built && p.def(q.build).role === "relay").length;
    if (shops && !relays && this.open("relay")) want("relay");
    const goal = PEOPLE[age - 1];
    if (age >= SHOP_AGE) for (const id of SHOP_BUILDS) if (!n(id) && this.open(id)) want(id);
    for (const h of rankHomes(p.s, p.rules)) if (n(h.id) < h.most && this.open(h.id)) want(h.id, h.id === "grainpicker" ? p.all("field")[0] : undefined);
    if (this.people() + 2 > this.beds() && this.beds() < goal && this.idle() < 4) want(this.best("houses", ["tower", "brickhouse", "timberhouse", "cabane_b", HOME]));
    if (p.space() < 60 || p.capacity() < ROOM[age - 1] * Math.min(1, 0.12 + this.people() / goal)) want(this.best("capacity", ["sortinghouse", "coldroom", "warehouse", "granary", "woodpile"]));
    if (relays < Math.ceil(shops / 2.5) && relays * 2 < this.people() / 3) want("relay");
    if (n("school") + n("grow_research1") < Math.min(SCHOOLS[age - 1], 1 + this.people() / 10)) want("grow_research1");
    // light: a post out of every light works half at night
    if (age >= 2) {
      const dark = p.s.placed.find((q) => (p.def(q.build).extractor || p.def(q.build).workshop) && !p.s.placed.some((f) => p.def(f.build).light && dist(f, q) < LIGHT));
      if (dark) want("campfire", dark);
    }
    if (!p.all(this.bill.monument.id).length && (age > 1 || this.people() >= 5) && this.open(this.bill.monument.id)) want(this.bill.monument.id);
    power(p, this, want);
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
      want(m.id, gridSpot(p, m.def));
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
      if (!this.open(w.id)) continue;
      if (w.id === HOME) {
        const how = this.enlarge();
        if (how === "ordered") return true;
        if (how === "waits") continue;
      }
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
      // the rank asks for bread: its wheat post and its oven keep one person
      const baking = (item === "bread" || item === "grain") && rankHomes(p.s, p.rules).some((h) => h.id === "bakery");
      let rest = Math.max(baking ? 1 : 0, minutes / T, minutes > 0 || base ? 0.5 : 0);
      const priority = (stock < 12 && minutes > 0) || item === "wood" ? 2 : 1;
      for (const q of list) {
        const far = dist(q, p.land.camp) > CAMP;
        // where people help by themselves (lively.ts), a building nobody asked anything of goes on, up to a small stock, as a player leaves it
        const spare = !!p.rules.settings.lively && !far && stock < 30 + 10 * this.age && (def.workshop?.in ?? []).every((c) => p.have(c.id) > 40);
        let crew = far ? (minutes > 0 ? placesOf(def) : 0) : Math.min(this.crewOf(def), Math.max(0, Math.ceil(rest - 0.15)));
        rest -= crew;
        if (!crew && spare) crew = 1;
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
      const ready = this.bill.unlocks.filter((u) => !p.s.unlocks.includes(u.id) && (u.age ?? 0) <= p.s.age && (u.needs ?? []).every((n) => p.s.unlocks.includes(n)) && !u.cost.some((c) => p.have(c.id) < Math.min(3, c.n) && !p.recipe(c.id)));
      // what the next rank asks is studied first
      const first = new Set(rankStudies(p.s, p.rules).map((u) => u.id));
      for (const id of first) for (const need of p.rules.unlocks.find((u) => u.id === id)?.needs ?? []) first.add(need);
      const next = ready.sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)) || a.cost.reduce((n, c) => n + c.n, 0) - b.cost.reduce((n, c) => n + c.n, 0))[0];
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

  raws(): string[] {
    return [...this.bill.need.keys()].filter((i) => this.p.world.of(i).length > 0 && !this.p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !this.p.s.unlocks.includes(u.id)));
  }

  private hands() {
    const { p } = this;
    if (!p.role("relay").length && this.feed()) return;
    if (this.lend()) return;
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
    if (top.far) return this.out.trip(top.item, top.src, top.need);
    p.empty([]);
    p.pick(top.item, Math.max(20, Math.min(top.need, 60)), p.pos);
    p.empty([]);
  }

  /** What is waited for comes out of a workshop: the hands go there (handHelp.ts), or to the one that makes what it lacks. */
  private lend(): boolean {
    const { p } = this;
    if (!p.rules.settings.handHelp) return false;
    const site = p.s.placed.find((q) => !q.built), stage = site && p.def(site.build).stages?.[site.stage ?? 99];
    const wanted = [...(stage?.cost ?? []).filter((c) => p.have(c.id) < Math.round(c.n * (site!.costFactor ?? 1))).map((c) => c.id), this.lack.split(": ")[1], ...(p.role("launchpad").length ? launchMissing(p.s, p.rules).map((c) => c.id) : [])];
    const maker = (item: string, depth: number): Placed | null => {
      for (const q of p.s.placed.filter((x) => outs(p.def(x.build), item) > 0 && takesHands(p.rules, p.def(x.build), x) && dist(x, p.land.camp) < CAMP)) {
        const no = q.cycle !== undefined ? null : missingInput(q, p.def(q.build).workshop!);
        if (!no) return q;
        const before = depth < 3 ? maker(no, depth + 1) : null;
        if (before) return before;
      }
      return null;
    };
    for (const item of wanted) {
      const q = item && maker(item, 0);
      if (q && p.help(q, 6)) return true;
    }
    return false;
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

/**
 * The rules of « Le Rempart », an outpost that digs. Mines stand on the patches of ore; what they bring rides the belts of « La Fonderie »
 * (foundry/run.ts) to the way out, several mines on one belt, and each wave asks for so many at once. The monsters go for the mines. Resources come
 * in for ever by the gate and ride to the turrets, that shoot as long as their own comes; walls bar the way as long as their stones do (walls.ts). One takes
 * the waves one by one; each that is held brings new things. Tiles of the world, seconds. Pure.
 */
import { LINE_HEX, type Link, type LinkState } from "../foundry/chain.ts";
import { back, clash, dirOf, farOf, groundOf, stepOf, turned } from "../foundry/ground.ts";
import { cash } from "../foundry/money.ts";
import { addMachine } from "../foundry/place.ts";
import { rated } from "../foundry/ride.ts";
import { step as roll } from "../foundry/run.ts";
import { load, save } from "../foundry/save.ts";
import { trackState } from "../foundry/status.ts";
import { CLEAR, type Dir, type Make, type Parcel, type Piece, type Plant, type Track } from "../foundry/types.ts";
import type { Stars } from "../linked/core.ts";
import { type Feed, feedOf, type Field, ORE, parcelOf, type Patch, square } from "./field.ts";
import { BARRED, BUILT, FAR, flow, NEAR, stepTo, trace } from "./paths.ts";
import { ARM, AXES, type Axis, BLOW, FIRST_ARM, LONG, MID, needOf, OUTWARD, planOf, STOP, WALL } from "./walls.ts";

export type WeaponId = "arrow" | "hammer" | "fire" | "lance" | "chain";
/** The machines of the belts: one ends the belt it is laid in, and others begin at its ways out; of `join`, one comes in by the side. */
export type BoxId = "split" | "trio" | "sort" | "join";
export type Kind = WeaponId | "wall" | "mine" | BoxId;
export interface Weapon {
  name: string;
  says: string;
  color: string;
  cost: number;
  /** The wave held that brings it; 0: there from the start. */
  wave: number;
  /** Which of the two resources it shoots. */
  eats: 0 | 1;
  reach: number;
  /** Seconds between two shots, what one takes from a life. */
  every: number;
  harm: number;
  /** Rounds one parcel gives, and how many it holds. */
  fills: number;
  holds: number;
  splash?: number;
  stuns?: number;
  /** Through all in its line. */
  pierces?: boolean;
  /** So many more struck, one from the next. */
  links?: number;
}
export const WEAPONS: Record<WeaponId, Weapon> = {
  arrow: { name: "Flèches", says: "Vite, un monstre à la fois", color: "#ffe08a", cost: 30, wave: 0, eats: 0, reach: 4.5, every: 0.5, harm: 9, fills: 5, holds: 20 },
  hammer: { name: "Marteau", says: "De près, étourdit tout", color: "#c9ced6", cost: 45, wave: 0, eats: 0, reach: 2.6, every: 1.3, harm: 20, fills: 3, holds: 9, splash: 2.6, stuns: 0.8 },
  fire: { name: "Braises", says: "Brûle autour de sa cible", color: "#ff8a3c", cost: 50, wave: 1, eats: 1, reach: 4, every: 1.1, harm: 15, fills: 3, holds: 9, splash: 1.4 },
  lance: { name: "Lance", says: "Traverse toute une file", color: "#8fb7ff", cost: 60, wave: 3, eats: 0, reach: 6, every: 1.1, harm: 22, fills: 3, holds: 9, pierces: true },
  chain: { name: "Foudre", says: "Saute de monstre en monstre", color: "#b98cff", cost: 75, wave: 4, eats: 1, reach: 4.5, every: 0.9, harm: 16, fills: 3, holds: 9, links: 3 },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const BOXES: Record<BoxId, { name: string; says: string; color: string; cost: number; wave: number; /** Its ways besides the one it is laid by. */ outs: 2 | 3 }> = {
  split: { name: "Partage", says: "2 sorties, chacune son tour", color: "#43c7ff", cost: 15, wave: 0, outs: 2 },
  trio: { name: "Grand partage", says: "3 sorties, chacune son tour", color: "#6ee08a", cost: 30, wave: 2, outs: 3 },
  sort: { name: "Tri", says: "2 sorties, une par ressource", color: "#ff7ab6", cost: 25, wave: 1, outs: 2 },
  join: { name: "Réunion", says: "Le minerai de 2 voies part sur une seule", color: "#ffc94a", cost: 15, wave: 0, outs: 2 },
};
export const BOX_IDS = Object.keys(BOXES) as BoxId[];
/** What digs: it stands on a patch, and sends a parcel of its ore every so many seconds. The monsters go for it; down, it is built again at half its cost. */
export const MINE = { name: "Mine", says: "Se pose sur un gisement. Mène son minerai à la Sortie, et protège-la : c’est elle que visent les monstres", color: "#ffc94a", cost: 40, again: 20, wave: 0, life: 700, every: 4 } as const;
export const KINDS: readonly Kind[] = [...WEAPON_IDS, "wall", "mine", ...BOX_IDS];
export const isWeapon = (k: Kind): k is WeaponId => k in WEAPONS;
export const isBox = (k: Kind): k is BoxId => k in BOXES;
export const thing = (k: Kind) => isWeapon(k) ? WEAPONS[k] : isBox(k) ? BOXES[k] : k === "mine" ? MINE : WALL;
/** What a thing is fed with; undefined: a machine, whatever comes, or a mine, nothing. */
export const eatsOf = (k: Kind): Feed | undefined => isBox(k) || k === "mine" ? undefined : isWeapon(k) ? WEAPONS[k].eats : WALL.eats;
/** The pieces of belt each wave held brings (by the wave after it, as the orders of « La Fonderie »). */
export const LOCKS: Partial<Record<Make, number>> = { elevator: 3, jump: 3, launch: 3, hill: 4, twist: 5, dive: 5, loop: 6, bigloop: 6 };

export const COSTS = { start: 800, wave: 160, kill: 5 };
export const WAVES = 6, /** Mines lost at most for the second star. */ FINE = 2, /** Parcels of ore each belt asked for brings before the wave is over. */ EACH = 6, MOST = { boxes: 40, foes: 90 };
export type FoeRole = "hunter" | "brute" | "caster" | "boss";
export const FOES: Record<FoeRole, { life: number; speed: number; harm: number; size: number; half: number }> = {
  hunter: { life: 22, speed: 1.3, harm: 5, size: 0.9, half: 0.25 },
  brute: { life: 65, speed: 0.9, harm: 10, size: 1.2, half: 0.35 },
  caster: { life: 32, speed: 1.05, harm: 6, size: 1, half: 0.25 },
  boss: { life: 320, speed: 0.65, harm: 40, size: 2.1, half: 0.5 },
};
/** What the age (1 to 7) makes of it: more monsters, tougher ones; the arms follow, a little behind. */
export const ageOf = (age: number) => ({ many: 1 + 0.05 * (age - 1), life: 1 + 0.25 * (age - 1), harm: 1 + 0.22 * (age - 1) });
/** `mines`: how many must send their ore out at once. */
export interface Wave { foes: FoeRole[]; ways: number; mines: number }
export function wavesOf(age = 1): Wave[] {
  return Array.from({ length: WAVES }, (_, i) => {
    const n = i + 1, foes: FoeRole[] = Array.from({ length: Math.round((7 + 4 * i) * ageOf(age).many) }, (_, k): FoeRole => n >= 3 && k % 5 === 4 ? "brute" : n >= 4 && k % 6 === 2 ? "caster" : "hunter");
    if (n === WAVES) foes.push("boss");
    return { foes, ways: n < 3 ? 1 : n < 5 ? 2 : 3, mines: Math.ceil(n / 2) };
  });
}

/** A monster: come by the way `lane`, on a way of its own, so many tiles along. */
export interface Foe { id: number; role: FoeRole; folk: number; lane: number; way: number[]; at: number; off: number; x: number; y: number; life: number; whole: number; look: number; turn: number; stun: number; struck: number; cool: number }
/** What the player set down. `ports`: its way in, then, of a machine, the ways it may have: ahead, right, left (of `join`, those of the sides come in). `open`: those it has. Of a mine: its way out alone. */
export interface Box {
  kind: Kind;
  m: number;
  cell: number;
  /** From its way in to its middle; of a mine, from it to its way out. */
  toward: Dir;
  ports: number[];
  open: boolean[];
  x: number;
  y: number;
  /** Of a sorter: the resource of its first way out; of a mine: which of the two tiles of that side it leaves by. */
  picks: 0 | 1;
  /** Of a splitter: the way out served last. */
  last: number;
  ammo: number;
  cool: number;
  aim: number;
  shot: number;
  /** Of a wall: its way, its tiles on each side at most, and the life of each, from one end to the other; of a mine, its life. */
  axis: Axis;
  arm: number;
  parts: number[];
  /** Seconds since a parcel of the other resource came in. */
  wrong: number;
  /** Of a wall: when its last stones came; of a mine, seconds to its next parcel. */
  took: number[];
  next: number;
  /** Taken away: its place in the numbers is kept. */
  gone?: true;
}
/** What is seen for a moment: a shot from a to b, a blast. */
export type Spark = { kind: "shot"; ax: number; ay: number; bx: number; by: number; color: string; left: number } | { kind: "blast"; x: number; y: number; r: number; left: number };
export type Event = "wave" | "held" | "kill" | "hurt" | "blast" | "shot" | "won" | "lost" | "place" | "dry" | "bump" | "fall" | "ruin";
/** Where a machine would stand in a belt: its tile, its way, its ways out, and the one the rest of the belt leaves by. */
export interface CutAt { cell: number; toward: Dir; open: boolean[]; rest: number }
/** A game put away. */
export interface Kept { v: 7; plant: { earned: number }; held: number; fallen: number; /** Kind, tile, side, good picked, taken away, what it holds, its ways out, the way of a wall, its tiles, its arm. */ boxes: [Kind, number, Dir, 0 | 1, 0 | 1, number, boolean[], Axis, number[], number][] }

export class Siege {
  readonly p: Plant;
  boxes: Box[] = [];
  readonly foes: Foe[] = [];
  sparks: Spark[] = [];
  events: Event[] = [];
  /** Mines lost to the monsters. */
  fallen = 0;
  /** Parcels of ore gone out since the wave began, and when the last ones did. */
  sent = 0;
  private out: number[] = [];
  /** Waves held. */
  held = 0;
  /** The most waves ever held, in any game: what they brought stays. */
  ever = 0;
  running = false;
  over: "won" | "lost" | null = null;
  time = 0;
  readonly waves: Wave[];
  /** The ways of the monsters, from where they gather to the mine they go for (none yet: to the patches), and all their tiles. */
  lanes: number[][] = [];
  trodden: ReadonlySet<number> = new Set();
  private mapped = "";
  private way: Int32Array = new Int32Array();
  /** The tiles of wall that stand: whose, and which of its tiles. */
  private standing = new Map<number, [Box, number]>();
  private readonly of: ReturnType<typeof ageOf>;
  private readonly base: { machines: number; ports: number };
  private queue: FoeRole[] = [];
  private clock = 0;
  private ids = 0;
  private turn = 0;
  private rng: () => number;

  constructor(readonly field: Field, seed: number, readonly folks = 1, readonly age = 1) {
    this.p = field.p, this.waves = wavesOf(age), this.of = ageOf(age);
    for (const w of this.waves) w.mines = Math.min(w.mines, field.patches.length);
    this.base = { machines: this.p.machines.length, ports: this.p.ports.length };
    let s = (seed % 2147483646) + 1;
    this.rng = () => (s = (s * 48271) % 2147483647) / 2147483647;
    // (the waves are to the belts what the orders are in « La Fonderie »: one list of ways in and out for all)
    const ports = [...field.doors, field.stones, field.ship];
    this.p.orders = this.waves.map((_, i) => ({ n: i + 1, title: `Vague ${i + 1}`, teaches: "", shop: field.gate, ports, goal: -1, wanted: 1e9, got: 0, pep: 0, star: 1e9, state: i ? "shut" : "open", wild: false }));
    this.opens();
  }
  /** What the waves held opened. */
  private opens(): void {
    this.p.orders.forEach((o, i) => o.state = i < this.held ? "done" : i === this.held ? "open" : "shut");
    this.p.locks = Object.fromEntries(Object.entries(LOCKS).filter(([, n]) => n > this.ever + 1));
    const ports = this.p.orders[0].ports;
    ports.splice(0, Infinity, ...this.doors, ...(this.level >= WALL.wave ? [this.field.stones] : []), this.field.ship, ...this.boxes.filter((b) => !b.gone).flatMap((b) => [b.ports[0], ...b.ports.slice(1).filter((_, i) => b.open[i])]));
    // (what leaves by each way out of a sorter is seen on it)
    for (const b of this.boxes) if (b.kind === "sort" && !b.gone) this.outs(b).forEach((k, i) => { const g = i ? 1 - b.picks : b.picks; this.p.ports[k].gives = parcelOf(this.field.goods[g].good, g); });
    // (and a machine on the stones gives stones, one on the ore gives ore)
    for (const b of this.boxes) if (isBox(b.kind) && b.kind !== "sort" && !b.gone) for (const k of this.outs(b)) { const g = this.passes(k)[0] ?? 0; this.p.ports[k].gives = parcelOf(this.field.goods[g].good, g); }
    this.shrinks();
  }
  /** Each line has the style of what it carries: a monorail for the arms, wood for the ore, plain track for the stones of the walls. */
  dress(): void {
    for (const t of this.p.tracks) {
      const good = "port" in t.from ? this.passes(t.from.port) : [], style = good.some((g) => g >= ORE) ? "wood" : good.includes(2) ? undefined : "mono";
      const { style: _was, ...look } = t.look ?? {};
      t.look = style ? { ...look, style } : Object.keys(look).length ? look : undefined;
    }
  }
  /** The ways out a machine has, in the order ahead, right, left. */
  outs(box: Box): number[] { return box.kind === "mine" ? [box.ports[0]] : box.ports.slice(1).filter((_, i) => box.open[i] && !(box.kind === "join" && i)); }
  /** Its ways in. */
  ins(box: Box): number[] { return box.kind === "mine" ? [] : [box.ports[0], ...(box.kind === "join" ? box.ports.slice(2).filter((_, i) => box.open[i + 1]) : [])]; }
  private get doors(): number[] { return this.held >= 3 ? this.field.doors : this.field.doors.slice(0, 1); }
  middle(cell: number): { x: number; y: number } {
    const { x, y, w } = this.p.grid;
    return { x: x + cell % w + 0.5, y: y + Math.floor(cell / w) + 0.5 };
  }
  /** Waves held, here or ever: what is open. */
  get level(): number { return Math.max(this.held, this.ever); }
  get wave(): Wave | undefined { return this.waves[this.held]; }
  get gold(): number { return cash(this.p); }
  /** Monsters of this wave still to fall. */
  get left(): number { return this.queue.length + this.foes.length; }
  /** The ways the next wave, or this one, comes by. */
  get ways(): number[][] { return this.over ? [] : this.lanes.slice(0, this.wave?.ways ?? 0); }
  /** How many of the two resources come by the gate. */
  get mixed(): boolean { return this.level >= 1; }
  get turrets(): (Box & { kind: WeaponId })[] { return this.boxes.filter((b): b is Box & { kind: WeaponId } => !b.gone && isWeapon(b.kind)); }
  boxAt(cell: number): Box | undefined { return this.boxes.find((b) => !b.gone && this.p.machines[b.m].cells.includes(cell)); }
  nameOf(i: Feed): string { return this.field.goods[i].good; }

  /** No turret is armed yet, but a line that works goes to one. */
  get awaits(): boolean { return !this.turrets.some((t) => t.ammo) && this.links().some((l) => l.state === "ok" && this.turrets.some((t) => t.ports[0] === l.door)); }
  ready(): boolean {
    if (!this.wave || this.running || this.over || this.shipping < this.wave.mines) return false;
    this.running = true, this.sent = 0, this.queue = [...this.wave.foes], this.clock = 0, this.events.push("wave"), this.maps();
    return true;
  }

  // ---- the mines
  get mines(): Box[] { return this.boxes.filter((b) => !b.gone && b.kind === "mine"); }
  /** Those the monsters have not brought down. */
  get standingMines(): Box[] { return this.mines.filter((b) => b.parts[0] > 0); }
  /** How whole the mines are, in hundredths. */
  get life(): number { const all = this.mines; return all.length ? Math.round(all.reduce((n, b) => n + b.parts[0], 0) / (all.length * MINE.life) * 100) : 100; }
  patchAt(cell: number): Patch | undefined { return this.field.patches.find((o) => o.cells.includes(cell)); }
  mineOn(o: Patch): Box | undefined { return this.mines.find((b) => b.cell === o.core[0]); }
  /** What a mine brings. */
  oreOf(b: Box): Feed { return ORE + (this.field.patches.find((o) => o.core[0] === b.cell)?.ore ?? 0) as Feed; }
  /** Mines that stand and whose ore gets out. */
  get shipping(): number { return this.standingMines.filter((b) => this.leads(b.ports[0])).length; }
  /** Whether what leaves here gets to the way out, from belt to belt. */
  private leads(k: number): boolean {
    for (const seen = new Set<number>(); !seen.has(k);) {
      seen.add(k);
      const t = this.outOf(k), to = t?.to && "port" in t.to ? t.to.port : -1;
      if (!t || to < 0 || rated(this.p, t).stops) return false;
      if (to === this.field.ship) return true;
      const box = this.boxes.find((b) => !b.gone && b.kind === "join" && this.ins(b).includes(to));
      if (!box) return false;
      k = box.ports[1];
    }
    return false;
  }
  /** Parcels of ore that go out in a minute, by what the last half did. */
  get rate(): number { return this.out.length * 2; }
  /** What the wave still waits for. */
  get owed(): number { return this.running ? Math.max(0, this.wave!.mines * EACH - this.sent) : 0; }
  /** Where a mine could let its ore out: its side and which of its two tiles, the nearest to the way out first. */
  private mouths(core: readonly number[]): [Dir, 0 | 1][] {
    const { p } = this, to = p.ports[this.field.ship].cell;
    return ([0, 1, 2, 3] as Dir[]).flatMap((d) => ([0, 1] as const).map((k) => ({ d, k, c: stepOf(p.grid, this.rim(core[0], d, k), d) })))
      .filter(({ d, k }) => this.side(this.rim(core[0], d, k), d)).sort((a, b) => farOf(p.grid, a.c, to) - farOf(p.grid, b.c, to)).map(({ d, k }) => [d, k]);
  }
  /** The tile of a mine its way out is beside. */
  private rim(corner: number, d: Dir, k: 0 | 1): number { return square(this.p.grid.w, corner)[[[1, 3], [2, 3], [0, 2], [0, 1]][d][k]]; }
  whyMine(o: Patch): string {
    if (this.mineOn(o)) return "Ce gisement a déjà sa mine";
    return o.core.map((c) => this.free(c, true)).find(Boolean) ?? (this.mouths(o.core).length ? this.short("mine") : "Aucune voie ne pourrait en sortir");
  }
  placeMine(o: Patch): string {
    const why = this.whyMine(o);
    if (why) return why;
    const [[d, k]] = this.mouths(o.core);
    this.p.earned -= MINE.cost, this.stand("mine", o.core[0], d, k, []), this.opens(), this.events.push("place");
    return "";
  }
  /** One that fell, built again; its belt is still there. */
  rebuild(b: Box): string {
    if (b.parts[0] > 0) return "Elle est debout";
    if (this.gold < MINE.again) return `Il te manque ${MINE.again - this.gold} pièces d’or`;
    return this.p.earned -= MINE.again, b.parts[0] = MINE.life, this.maps(), this.events.push("place"), "";
  }
  private digs(dt: number): void {
    for (const b of this.standingMines) {
      const queue = this.p.ports[b.ports[0]].queue ??= [];
      b.next = Math.max(0, b.next - dt);
      if (!b.next && !queue.length && this.outOf(b.ports[0])?.to) b.next = MINE.every, queue.push(parcelOf(this.field.goods[this.oreOf(b)].good, this.oreOf(b)));
    }
    const { queue } = this.p.ports[this.field.ship];
    // (what is no ore counts for nothing)
    for (const parcel of queue!.splice(0)) if (feedOf(parcel) >= ORE) this.sent++, this.out.push(this.time);
    while (this.out.length && this.time - this.out[0] > 30) this.out.shift();
  }

  // ---- where the monsters go
  /** The tiles that bar them: while they come, those of wall that stand; before, all a wall will have. */
  private barred(): Set<number> {
    return new Set(this.running ? this.standing.keys() : this.walls.flatMap((b) => this.plan(b.cell, b.axis, b).filter((c) => c >= 0)));
  }
  /** Their ways, reckoned again if a mine, a wall or a thing in the way came or went. */
  maps(): void {
    const { p, field } = this, bars = this.barred(), mines = this.standingMines, aims = mines.length ? mines.flatMap((b) => p.machines[b.m].cells) : this.mines.length ? [] : field.patches.flatMap((o) => o.core);
    const key = [aims, [...bars].sort(), [...p.house.keys()].length, this.running].join(";");
    if (key === this.mapped) return;
    this.mapped = key;
    const own = this.owns, costs = (c: number) => bars.has(c) ? BARRED : own(c) ? BUILT : 0;
    const goals = mines.length ? [...new Set(aims.flatMap((c) => NEAR.map((n) => stepTo(p, c, n))))].filter((c) => c >= 0) : aims;
    this.way = flow(p, goals, costs, own), this.lanes = field.heads.map((c) => trace(p, this.way, c, costs, own)), this.trodden = new Set(this.lanes.flat());
    if (mines.length) for (const f of this.foes) f.way = trace(p, this.way, f.way[Math.min(f.way.length - 1, Math.round(f.at))], costs, own), f.at = 0;
  }
  /** A thing the player set down: at worst, they force their way through it. */
  private owns = (c: number): boolean => { const m = this.p.house.get(c); return m !== undefined && m >= this.base.machines; };
  /** The mine a monster has come to. */
  private prey(f: Foe): Box | undefined {
    const near = (b: Box) => Math.hypot(b.x + 0.5 - f.x, b.y + 0.5 - f.y);
    return this.standingMines.filter((b) => near(b) < 2.6).sort((a, b) => near(a) - near(b))[0];
  }

  // ---- the walls
  get walls(): Box[] { return this.boxes.filter((b) => !b.gone && b.kind === "wall"); }
  /** The tile of wall that stands there. */
  wallAt(cell: number): Box | undefined { return this.standing.get(cell)?.[0]; }
  /** The tiles a wall may have there, from one end to the other; -1: something is in the way. */
  plan(cell: number, axis: Axis, own?: Box): number[] {
    return planOf(this.p, cell, axis, own?.arm ?? FIRST_ARM, (c) => { const at = this.standing.get(c); return !!at && at[0] !== own; });
  }
  private stands(): void {
    this.standing.clear();
    for (const b of this.walls) { const all = this.tiles(b); b.parts.forEach((life, i) => life > 0 && all[i] >= 0 && this.standing.set(all[i], [b, i])); }
    this.maps();
  }
  /** All the places of a wall, free or not; -1: out of the ground. */
  private tiles(b: Box): number[] {
    const { w, h } = this.p.grid, [dx, dy] = AXES[b.axis];
    return b.parts.map((_, i) => { const x = b.cell % w + dx * (i - MID), y = Math.floor(b.cell / w) + dy * (i - MID); return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x; });
  }
  /** What was laid since across a wall has its place: the wall stops before it. */
  shrinks(): void {
    for (const b of this.walls) this.plan(b.cell, b.axis, b).forEach((c, i) => { if (c < 0) b.parts[i] = 0; });
    this.stands();
  }
  /** A stone laid: where nothing stands first, from the middle outward, then on the weakest. */
  private builds(b: Box, dt: number): void {
    // (each tile wears; one worn out is down)
    const had = b.parts.filter((n) => n > 0).length;
    b.parts = b.parts.map((n) => Math.max(0, n - WALL.wears * dt));
    if (b.parts.filter((n) => n > 0).length < had) this.stands();
    while (b.took.length && this.time - b.took[0] > 30) b.took.shift();
    const whole = WALL.life - WALL.heals;
    if ((b.cool -= dt) > 0 || !b.ammo || b.parts.every((n) => n > whole)) return;
    b.cool = WALL.every;
    const all = this.plan(b.cell, b.axis, b), on = (c: number) => this.foes.some((f) => f.way[Math.round(f.at)] === c);
    let best = -1;
    for (const i of OUTWARD) {
      if (all[i] < 0 || b.parts[i] > whole || (i !== MID && !b.parts[i] && !b.parts[i + Math.sign(MID - i)])) continue;
      // (not on a monster's head)
      if (!b.parts[i] && on(all[i])) continue;
      if (best < 0 || b.parts[i] < b.parts[best]) best = i;
    }
    if (best < 0) return;
    const anew = !b.parts[best];
    b.ammo--, b.parts[best] = Math.min(WALL.life, b.parts[best] + WALL.heals);
    if (anew) this.stands();
  }
  /** The parcels a minute a wall asks for, by the tiles it really has, and those it gets. */
  flux(b: Box): { tiles: number; needs: number; gets: number } {
    const tiles = this.plan(b.cell, b.axis, b).filter((c) => c >= 0).length;
    return { tiles, needs: needOf(tiles), gets: b.took.length * 2 };
  }
  /** A wall longer or shorter by a tile on each side. */
  resize(b: Box, by: 1 | -1): string {
    if (b.arm + by < 1) return "C’est le plus petit mur";
    if (b.arm + by > ARM) return "C’est le plus grand mur";
    return b.arm += by, this.opens(), "";
  }
  /** A wall turned to its next way; it is built anew. */
  turnWall(b: Box): string {
    b.axis = (b.axis + 1) % 4 as Axis, b.parts.fill(0);
    return this.opens(), "";
  }

  // ---- what the player sets down
  /** Why nothing may stand on a tile; "": it may. `road`: even where the monsters walk. */
  free(cell: number, road = false): string {
    const { p } = this;
    if (cell < 0 || p.grid.level[cell] < 0) return "C’est le vide";
    if (p.house.has(cell)) return this.boxAt(cell) ? "La place est prise" : "Un bâtiment est là";
    if (p.grid.solid[cell]) return "Un arbre ou une pierre est là";
    if (p.portAt.has(cell)) return "C’est l’entrée ou la sortie d’une voie";
    if (this.standing.has(cell)) return "Un mur est là";
    if (!road && this.trodden.has(cell)) return "Les monstres passent ici";
    const ground = groundOf(p, cell);
    return clash(p, cell, ground, ground + CLEAR - 1) ? "Une voie passe ici" : "";
  }
  /** Whether a way in or out may be on this side of a tile. */
  private side(cell: number, d: Dir): boolean {
    const { p } = this, c = stepOf(p.grid, cell, d), ground = c < 0 ? -1 : p.grid.level[c];
    return ground >= 0 && !p.house.has(c) && !p.grid.solid[c] && !p.portAt.has(c) && Math.abs(ground - p.grid.level[cell]) <= 1 && !clash(p, c, ground, ground + CLEAR - 1)
      && [0, 1, 2, 3].some((e) => { const n = stepOf(p.grid, c, e as Dir); return n >= 0 && n !== cell && p.grid.level[n] >= 0 && !p.house.has(n) && Math.abs(p.grid.level[n] - ground) <= 1; });
  }
  /** The ways a turret could be turned on a tile, the one that looks at the gate first; of a wall, its line comes from beside it if it can. */
  turns(cell: number, axis?: Axis): Dir[] {
    const { p } = this, from = p.ports[axis === undefined ? this.field.doors[0] : this.field.stones].cell, far = (d: Dir) => farOf(p.grid, stepOf(p.grid, cell, back(d)), from) + (d % 2 === axis ? 1000 : 0);
    return ([0, 1, 2, 3] as Dir[]).filter((d) => this.side(cell, back(d))).sort((a, b) => far(a) - far(b) || a - b);
  }
  private short(kind: Kind): string {
    return (this.boxes.filter((b) => !b.gone).length >= MOST.boxes ? "Plus de place dans la ville" : "") || (this.gold < thing(kind).cost ? `Il te manque ${thing(kind).cost - this.gold} pièces d’or` : "");
  }
  /** Why a turret may not be set here; "": it may. */
  why(kind: WeaponId, cell: number): string {
    return this.free(cell) || (this.turns(cell).length ? "" : "Aucune voie ne pourrait y arriver") || this.short(kind);
  }
  /** The same of a wall. */
  whyWall(cell: number, axis: Axis): string {
    return this.free(cell, true) || (this.turns(cell, axis).length ? "" : "Aucune voie ne pourrait y arriver") || this.short("wall");
  }
  placeWall(cell: number, axis: Axis): string {
    const why = this.whyWall(cell, axis);
    if (why) return why;
    this.p.earned -= WALL.cost, this.stand("wall", cell, this.turns(cell, axis)[0], 0, [], axis), this.opens(), this.events.push("place");
    return "";
  }
  /** "": it stands. */
  place(kind: WeaponId, cell: number, turn = 0): string {
    const why = this.why(kind, cell);
    if (why) return why;
    const ways = this.turns(cell);
    this.p.earned -= thing(kind).cost, this.stand(kind, cell, ways[turn % ways.length], 0, []), this.opens(), this.events.push("place");
    return "";
  }
  private stand(kind: Kind, cell: number, toward: Dir, picks: 0 | 1, open: readonly boolean[], axis: Axis = 0): Box {
    const { p } = this, mine = kind === "mine", m = addMachine(p, "box", "box", mine ? square(p.grid.w, cell) : [cell], (p.grid.level[cell] + 4) * 0.32), { goods } = this.field, gun = !isBox(kind);
    p.machines[m].name = thing(kind).name;
    const eats = eatsOf(kind) ?? 0, { item, wrap, paint } = parcelOf(goods[eats].good, eats);
    // (a way out it does not use keeps its place in the numbers, and is not there for anybody)
    const port = (d: Dir, out: boolean, on: boolean, from = cell, good = goods[0].good, feed = 0): number => {
      const c = stepOf(p.grid, from, d), i = p.ports.length;
      p.ports.push({ m, cell: c, toward: back(d), out, held: 0, wait: 0, order: on ? -1 : 0, queue: [], ...(out ? { gives: parcelOf(good, feed) } : { open: true, wants: { item, wrap, paint } }) });
      if (on) p.portAt.set(c, i);
      return i;
    };
    const box: Box = { kind, m, cell, toward, ports: [], open: gun ? [] : [0, 1, 2].map((i) => !!open[i]), ...this.middle(cell), picks, last: 0, ammo: 0, cool: 0, aim: 0, shot: 9, wrong: 9, axis, arm: FIRST_ARM, parts: kind === "wall" ? Array(LONG).fill(0) : mine ? [MINE.life] : [], took: [], next: 1 };
    const ore = this.oreOf(box);
    box.ports = mine ? [port(toward, true, true, this.rim(cell, toward, picks), goods[ore].good, ore)]
      : [port(back(toward), false, true), ...(gun ? [] : [0, 1, -1].map((turn, i) => port(turned(toward, turn), kind !== "join" || !i, !!open[i])))];
    return this.boxes.push(box), box;
  }
  private clears(box: Box): void {
    const { p } = this, mine = (e: Track["from"] | Track["to"]) => !!e && "port" in e && box.ports.includes(e.port);
    p.tracks = p.tracks.filter((t) => !mine(t.from));
    for (const t of p.tracks) if (mine(t.to)) t.to = undefined, t.riders = [], t.stuck = "";
    for (const k of box.ports) if (p.ports[k].order < 0) p.portAt.delete(p.ports[k].cell), p.ports[k].order = 0;
    for (const c of p.machines[box.m].cells) p.house.delete(c);
    p.machines[box.m].target = "gone", box.gone = true;
  }
  /** A turret turned to its next way, if no belt comes to it yet. */
  rotate(box: Box): string {
    if (this.lineOf(box)) return "Enlève d’abord sa voie";
    if (box.kind === "mine") {
      const { cell, parts } = box;
      this.clears(box);
      const ways = this.mouths(square(this.p.grid.w, cell)), i = ways.findIndex(([d, k]) => d === box.toward && k === box.picks), [d, k] = ways[(i + 1) % ways.length];
      this.stand("mine", cell, d, k, []).parts = parts, this.opens();
      return ways.length > 1 ? "" : "Il n’y a qu’une sortie possible ici";
    }
    this.clears(box);
    const ways = this.turns(box.cell), i = ways.indexOf(box.toward), next = this.stand(box.kind, box.cell, ways[(i + 1) % ways.length], box.picks, []);
    next.ammo = box.ammo, this.opens();
    return ways.length > 1 ? "" : "Il n’y a qu’un sens possible ici";
  }
  /** Taken away and paid back whole; "": done. The belt that came to a turret is open again; a machine gives its belt back, whole. */
  remove(box: Box): string {
    const { p } = this, on = this.into(box.ports[0]), lines = this.outs(box).flatMap((k) => this.outOf(k) ?? []).filter((t) => t.to || t.path.length > 1);
    if (this.ins(box).slice(1).some((k) => this.into(k)) && (on || lines.length)) return "Enlève d’abord la voie qui arrive de côté";
    if (box.kind === "mine") return this.p.earned += box.parts[0] > 0 ? MINE.cost : MINE.cost - MINE.again, this.clears(box), this.opens(), this.events.push("place"), "";
    if (lines.length > 1) return "Garde une seule des voies qui en sortent, puis enlève-le";
    this.p.earned += thing(box.kind).cost, this.clears(box);
    const [off] = lines;
    if (on && off) {
      delete on.path[on.path.length - 1].face;
      on.path.push({ cell: box.cell, h: groundOf(p, box.cell), make: "belt" }, ...off.path), on.to = off.to;
    }
    return this.opens(), this.events.push("place"), "";
  }
  /** Of a sorter: its two ways out change places. */
  swap(box: Box): string {
    return box.picks = box.picks ? 0 : 1, this.opens(), "";
  }
  /** What all that stands cost. */
  get spent(): number { return this.boxes.reduce((n, b) => n + (b.gone ? 0 : thing(b.kind).cost), 0); }

  // ---- the machines of the belts
  /** What a machine laid after piece `at` of a belt, on the way `d`, would be; or why not. `near`: what waits for its line, a way out looks there. */
  cutAt(kind: BoxId, t: Track, at: number, d: Dir, near?: number): CutAt | string {
    const { p } = this, of = BOXES[kind], [q, next, after] = t.path.slice(at, at + 3), plain = (x: Piece) => x.make === "belt" && x.fixed === undefined && x.h === groundOf(p, x.cell);
    const good = "port" in t.from ? this.passes(t.from.port) : [], ore = good.some((g) => g >= ORE);
    if (ore !== (kind === "join")) return ore ? "Ici passe du minerai : prends une Réunion" : "Elle réunit le minerai des mines : va sur une de leurs voies";
    if (kind === "sort" && good.includes(2)) return "Ici, il ne passe que des pierres : prends un Partage";
    if (of.wave > this.level) return `Gagne d’abord la vague ${of.wave}`;
    if (!next && t.to) return "La voie est finie ici : recule pour la couper";
    if (at < 1) return "Avance d’abord d’une case";
    if (!plain(q)) return "Il se pose au sol, après des rails simples";
    const cell = stepOf(p.grid, q.cell, d), had = p.tracks;
    if (next) {
      if (next.cell !== cell) return "Ici, il coupe la voie droit devant";
      if (t.path.length < at + 4) return "Trop près du bout : recule";
      if (!plain(next) || !plain(after) || next.arc) return "Il se pose au sol, sur des rails simples";
    }
    // (the piece it takes the place of, and those at its ways in and out, are not in the way)
    p.tracks = had.flatMap((o) => o !== t ? [o] : [{ ...t, path: t.path.slice(0, at) }, ...(next ? [{ ...t, path: t.path.slice(at + 3) }] : [])]);
    try {
      const no = this.free(cell);
      if (no) return no;
      const ways = [d, turned(d, 1), turned(d, -1)], free = ways.map((e) => this.side(cell, e)), rest = next ? ways.indexOf(dirOf(p.grid, cell, after.cell)) : -1;
      if (!this.side(cell, back(d)) || (rest >= 0 && !free[rest])) return "Pas la place ici";
      if (ore && (rest > 0 || !free[0])) return "Elle se pose là où la voie va tout droit";
      const far = (i: number) => near === undefined ? i : farOf(p.grid, stepOf(p.grid, cell, ways[i]), near);
      const list = [0, 1, 2].filter((i) => free[i]).sort((a, b) => Number(b === rest) - Number(a === rest) || (ore ? Number(!b) - Number(!a) : 0) || (rest < 0 ? Number(!b) - Number(!a) : 0) || far(a) - far(b)).slice(0, of.outs);
      if (list.length < of.outs) return ore ? "Il faut un côté libre pour l’autre voie" : `Il faut ${of.outs} sorties libres autour`;
      return this.short(kind) || { cell, toward: d, open: [0, 1, 2].map((i) => list.includes(i)), rest };
    } finally {
      p.tracks = had;
    }
  }
  /** The machine laid: the belt ends on it, and what followed leaves it by a way out. */
  cut(kind: BoxId, t: Track, at: number, d: Dir, near?: number): Box | string {
    const got = this.cutAt(kind, t, at, d, near);
    if (typeof got === "string") return got;
    const { p } = this, path = t.path.slice(at + 2), { to, riders } = t;
    p.earned -= BOXES[kind].cost;
    t.path.length = at + 1, t.path[at].face = d, t.riders = riders.filter((r) => r.at < at), t.stuck = "";
    const box = this.stand(kind, got.cell, d, 0, got.open);
    t.to = { port: box.ports[0] };
    if (path.length) {
      const from = box.ports[got.rest + 1], eater = this.turrets.find((b) => to && "port" in to && b.ports[0] === to.port), eats = eater ? WEAPONS[eater.kind].eats : 0;
      p.tracks.push({ id: p.nextId++, from: { port: from }, to, path, look: t.look, riders: riders.filter((r) => r.at >= at + 2).map((r) => ({ ...r, at: r.at - at - 2, on: undefined, trick: undefined })), stuck: "", stuckAt: 0 });
      // (the line that was there keeps its resource)
      if (kind === "join") box.picks = 0;
      else if (this.outs(box)[0] !== from) box.picks = eats ? 0 : 1;
      else box.picks = eats;
    }
    return this.opens(), this.events.push("place"), box;
  }
  /** Another side for a way out of a machine: this one opens, one with no belt shuts. */
  turnOut(box: Box, i: number): string {
    const { p } = this, outs = isBox(box.kind) ? BOXES[box.kind].outs : 0, idle = [0, 1, 2].find((n) => box.open[n] && !(box.kind === "join" && !n) && !this.outOf(box.ports[n + 1]) && !this.into(box.ports[n + 1])), full = box.open.filter(Boolean).length >= outs;
    if (box.open[i] || !outs) return "";
    if (!this.side(box.cell, turned(box.toward, [0, 1, -1][i]))) return "Pas la place de ce côté";
    if (full && idle === undefined) return "Tous ses côtés ont leur voie : enlèves-en une";
    const set = (n: number, on: boolean) => {
      const k = box.ports[n + 1];
      box.open[n] = on, p.ports[k].order = on ? -1 : 0, on ? p.portAt.set(p.ports[k].cell, k) : p.portAt.delete(p.ports[k].cell);
    };
    if (full) set(idle!, false);
    return set(i, true), this.opens(), "";
  }
  /** A machine is part of its belts: with none left, it goes, paid back. `but`: a way in whose belt is being built again. True: one went. */
  tidy(but?: number): boolean {
    const idle = this.boxes.filter((b) => !b.gone && isBox(b.kind) && b.ports[0] !== but && !this.ins(b).some((k) => this.into(k)) && !this.outs(b).some((k) => this.outOf(k)));
    for (const b of idle) this.remove(b);
    return idle.length > 0;
  }
  /** The best place in the belts for a machine that would feed a turret left without a way out. */
  offer(box: Box): { kind: BoxId; track: Track; at: number } | undefined {
    const { p } = this, door = p.ports[box.ports[0]].cell, eats = eatsOf(box.kind) ?? 0, mine = box.kind === "mine";
    let best: { kind: BoxId; track: Track; at: number } | undefined, least = Infinity;
    for (const track of p.tracks) {
      if (!track.to || !("port" in track.from) || !("port" in track.to)) continue;
      const good = this.passes(track.from.port), { port } = track.to, end = this.turrets.find((b) => b.ports[0] === port);
      if (mine ? !good.some((g) => g >= ORE) || this.before(track.from.port).has(box.m) : !good.includes(eats)) continue;
      const kind: BoxId = mine ? "join" : good.length > 1 && end && WEAPONS[end.kind].eats !== eats ? "sort" : "split";
      for (let at = 1; at < track.path.length - 3; at++) {
        const got = this.cutAt(kind, track, at, dirOf(p.grid, track.path[at].cell, track.path[at + 1].cell), door);
        if (typeof got === "string") continue;
        const far = farOf(p.grid, got.cell, door);
        if (far < least) least = far, best = { kind, track, at };
      }
    }
    return best;
  }

  // ---- the lines: what comes in by each way in, from where
  /** The line that ends at a way in. */
  private into = (k: number): Track | undefined => this.p.tracks.find((t) => t.to && "port" in t.to && t.to.port === k);
  /** The line that leaves a way out. */
  outOf = (k: number): Track | undefined => this.p.tracks.find((t) => "port" in t.from && t.from.port === k);
  /** The line of a thing: that which comes to it, or of a mine, that which leaves it. */
  lineOf(box: Box): Track | undefined { return box.kind === "mine" ? this.outOf(box.ports[0]) : this.into(box.ports[0]); }
  /** Whose line it is: of the ore, what it leaves; else what it feeds. */
  ownerOf(l: Link): Box | undefined {
    const from = l.from.kind === "building" ? l.from.port : -1;
    return this.boxes.find((b) => !b.gone && (b.kind === "mine" ? b.ports[0] === from : b.kind === "join" && b.ports[1] === from)) ?? this.boxes.find((b) => !b.gone && b.kind !== "mine" && b.ports[0] === l.door);
  }
  /** The line of this thing in the list: of a join, the one that leaves it. */
  linkOf(box: Box, links: readonly Link[] = this.links()): Link | undefined { return links.find((l) => this.ownerOf(l) === box); }
  /** Which resources leave by a way out. */
  passes(k: number, seen: readonly number[] = []): Feed[] {
    if (k === this.field.stones) return [2];
    if (this.field.doors.includes(k)) return this.mixed ? [0, 1] : [0];
    const box = this.boxes.find((b) => b.ports.includes(k));
    if (!box || seen.includes(box.m)) return [];
    if (box.kind === "mine") return [this.oreOf(box)];
    const all = [...new Set(this.ins(box).flatMap((i) => { const t = this.into(i); return t && "port" in t.from ? this.passes(t.from.port, [...seen, box.m]) : []; }))];
    return box.kind !== "sort" ? all : all.filter((g) => (g === box.picks) === (k === this.outs(box)[0]));
  }
  /** The boxes a way out may not feed: those it comes from. */
  private before(k: number, found = new Set<number>()): Set<number> {
    const box = this.boxes.find((b) => b.ports.includes(k));
    if (!box || found.has(box.m)) return found;
    found.add(box.m);
    for (const i of this.ins(box)) { const t = this.into(i); if (t && "port" in t.from) this.before(t.from.port, found); }
    return found;
  }
  /** What a thing needs, or, of a machine, what waits at its ways out. */
  private needs(box: Box, seen: readonly Box[] = []): Feed | undefined {
    const own = eatsOf(box.kind);
    if (own !== undefined || seen.includes(box)) return own;
    for (const k of this.outs(box)) {
      const to = this.outOf(k)?.to, next = to && "port" in to ? this.boxes.find((b) => !b.gone && b.ports[0] === to.port) : undefined, got = next && this.needs(next, [...seen, box]);
      if (got !== undefined) return got;
    }
  }
  /** For each turret and box with no line yet, the way out it could come from: the boxes first, they feed the others. */
  private sources(): Map<Box, number> {
    const { p } = this, found = new Map<Box, number>(), here = this.boxes.filter((b) => !b.gone && b.kind !== "mine" && b.kind !== "join"), fed = new Set(here.filter((b) => this.into(b.ports[0])));
    const taken = new Set(p.tracks.flatMap((t) => t.to && "port" in t.from ? [t.from.port] : []));
    for (const box of here.filter((b) => !fed.has(b)).sort((a, b) => Number(isBox(b.kind)) - Number(isBox(a.kind)))) {
      const eats = eatsOf(box.kind), walled = this.needs(box) === 2, cell = p.ports[box.ports[0]].cell;
      // (the stones and the arms are two streams: neither is offered what the other brings)
      const outs = [...(walled ? [this.field.stones] : this.doors), ...[...fed].flatMap((b) => this.outs(b).filter((k) => !this.before(k).has(box.m)))].filter((k) => { const good = this.passes(k); return !taken.has(k) && (!good.length || good.includes(2) === walled); });
      // (a line already begun is the one meant)
      const bad = (k: number) => { const good = this.passes(k); return (this.outOf(k) ? -1000 : 0) + farOf(p.grid, p.ports[k].cell, cell) + (!good.length ? 20 : eats === undefined || good.includes(eats) ? 0 : 60); };
      fed.add(box);
      if (!outs.length) continue;
      const from = outs.reduce((a, b) => bad(b) < bad(a) ? b : a);
      taken.add(from), found.set(box, from);
    }
    return found;
  }
  /** The lines of the ore: one for each mine and each join, to the way out or to the side of a join. */
  private ores(add: (from: number, door: number, track: Track | undefined, state: LinkState, why: string) => void): void {
    const { p, field } = this, here = this.boxes.filter((b) => !b.gone), joins = here.filter((b) => b.kind === "join"), doors = [field.ship, ...joins.flatMap((b) => this.ins(b))];
    const free = new Set(doors.filter((k) => !this.into(k))), sources = [...this.mines, ...joins].map((b) => ({ b, k: b.kind === "mine" ? b.ports[0] : b.ports[1], t: this.outOf(b.kind === "mine" ? b.ports[0] : b.ports[1]) }));
    for (const { b, k, t } of sources) {
      const to = t?.to && "port" in t.to ? t.to.port : -1;
      if (t && to >= 0) {
        // (gone to a turret: the line of that turret says so)
        if (!doors.includes(to)) continue;
        const state = t.stuck.startsWith("Ça attend") ? "ok" : trackState(p, t);
        if (b.kind === "mine" && b.parts[0] <= 0) add(k, to, t, "error", "Mine détruite : reconstruis-la");
        else if (!this.passes(k).length) add(k, to, t, "error", "Rien ne vient : relie une mine");
        else if (!this.leads(k) && state === "ok") add(k, to, t, "error", "La suite de la voie est coupée");
        else add(k, to, t, state, t.stuck && state !== "ok" ? t.stuck : state === "error" ? "Le wagon n’arrive pas au bout" : "Marche");
        continue;
      }
      // (the side of a join waits for a mine; never for what comes out of it)
      const fit = [...free].filter((d) => { const j = joins.find((o) => o.ports.includes(d)); return !j || !this.before(d).has(b.m) && !this.after(k, j); });
      const door = fit.sort((c, d) => farOf(p.grid, p.ports[c].cell, p.ports[k].cell) - farOf(p.grid, p.ports[d].cell, p.ports[k].cell))[0];
      if (door === undefined) { add(k, field.ship, t, t ? "todo" : "locked", "Ajoute une Réunion sur la voie d’une autre mine"); continue; }
      free.delete(door), add(k, door, t, "todo", t ? "Voie à finir" : "Voie à créer");
    }
  }
  /** Whether this way out is one of what comes out of that join. */
  private after(k: number, join: Box): boolean { return this.before(k).has(join.m); }
  /** One line for each turret and each machine, each after the one that feeds it: laid, or from where it could come. A thing keeps the colour of its line. */
  links(): Link[] {
    const { p } = this, used = new Set<Track>(), found: Link[] = [], sources = this.sources();
    const add = (from: number, door: number, track: Track | undefined, state: LinkState, why: string) => {
      const n = found.length + 1, g = this.passes(from)[0] ?? 0, ours = g >= ORE, own = this.boxes.findIndex((b) => ours ? b.ports[b.kind === "join" ? 1 : 0] === from : b.ports[0] === door);
      if (track) used.add(track);
      found.push({ n, hex: LINE_HEX[(own < 0 ? n - 1 : own) % LINE_HEX.length], gives: parcelOf(this.field.goods[g].good, g), from: { kind: "building", port: from }, to: { kind: "building", port: door }, steps: [], door, track, state, why, cut: !track?.to });
    };
    this.ores(add);
    const here = this.boxes.filter((b) => !b.gone && b.kind !== "mine" && b.kind !== "join"), order: Box[] = [], feeds = (b: Box) => { const t = this.into(b.ports[0]); return t && "port" in t.from ? t.from.port : sources.get(b); };
    const down = (outs: readonly number[]) => { for (const k of outs) for (const b of here) if (!order.includes(b) && feeds(b) === k) order.push(b), down(this.outs(b)); };
    down([...this.field.doors, this.field.stones]), order.push(...here.filter((b) => !order.includes(b)));
    for (const box of order) {
      const k = box.ports[0], laid = this.into(k), eats = eatsOf(box.kind), walled = this.needs(box) === 2, from = sources.get(box);
      if (laid && "port" in laid.from) {
        const good = this.passes(laid.from.port), waits = laid.stuck.startsWith("Ça attend"), state = waits ? "ok" : trackState(p, laid);
        if (!good.length) add(laid.from.port, k, laid, "error", "Rien ne vient : relie la machine d’avant");
        else if (eats !== undefined && !good.includes(eats)) add(laid.from.port, k, laid, "error", `Il lui faut : ${this.nameOf(eats)}`);
        else add(laid.from.port, k, laid, state, waits ? "Plein : ça attend" : laid.stuck || (state === "error" ? "Le wagon n’arrive pas au bout" : eats !== undefined && good.length > 1 ? "Marche à moitié : un Tri donne plus" : "Marche"));
      } else if (from === undefined) add(walled ? this.field.stones : this.field.doors[0], k, undefined, "locked", eats === undefined ? "La sortie de la Porte est prise : démolis sa voie" : "Ajoute une machine de partage sur une voie");
      else {
        const begun = this.outOf(from);
        add(from, k, begun, "todo", begun ? "Voie à finir" : "Voie à créer");
      }
    }
    // (begun from a way out nothing waits for: it must not be lost from sight)
    for (const t of p.tracks) if (!used.has(t) && "port" in t.from) t.to && "port" in t.to ? add(t.from.port, t.to.port, t, "error", "La Sortie ne prend que du minerai") : add(t.from.port, t.from.port, t, "todo", this.passes(t.from.port).includes(2) ? "À finir : pose un mur au bout" : "À finir : pose une tourelle au bout");
    return found;
  }

  // ---- the time
  step(dt: number): void {
    const { p } = this, had = p.earned;
    this.gives();
    roll(p, dt);
    // (the thrill of a belt pays nothing here: gold comes from the waves)
    p.earned = had, p.orders[0].got = 0;
    this.digs(dt), this.shares(dt);
    for (const s of this.sparks) s.left -= dt;
    this.sparks = this.sparks.filter((s) => s.left > 0), this.time += dt;
    if (!this.running) return;
    this.comes(dt), this.walk(dt), this.shoots(dt);
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const f = this.foes[i];
      if (f.life <= 0) p.earned += COSTS.kill, this.events.push("kill");
      if (f.life <= 0) this.foes.splice(i, 1);
    }
    if (!this.standingMines.length) return void (this.running = false, this.over = "lost", this.events.push("lost"));
    // (held once they are all down and the ore is out)
    if (this.queue.length || this.foes.length || this.owed) return;
    for (const b of this.standingMines) b.parts[0] = MINE.life;
    this.running = false, this.held++, this.ever = Math.max(this.ever, this.held), p.earned += COSTS.wave, this.events.push("held"), this.opens(), this.maps();
    if (this.held >= WAVES) this.over = "won", this.events.push("won");
  }
  /** The gate never runs dry: each way out has its next parcel ready, the two resources by turns once both come. */
  private gives(): void {
    const { goods } = this.field, all = goods[0].many + goods[1].many;
    for (const k of this.doors) {
      const q = this.p.ports[k].queue ??= [];
      if (q.length) continue;
      // (so many of each, well mixed)
      const a = Math.max(1, Math.round(4 * goods[0].many / all)), i = this.mixed ? (this.turn++ * 3) % 4 : 0, g = this.mixed && i >= Math.min(3, a) ? 1 : 0;
      q.push(parcelOf(goods[g].good, g));
    }
    const stones = this.p.ports[this.field.stones].queue ??= [];
    if (!stones.length) stones.push(parcelOf(goods[2].good, 2));
  }
  /** What came into the boxes goes on, or into the turrets. */
  private shares(dt: number): void {
    const { p } = this;
    for (const box of this.boxes) {
      if (box.gone || box.kind === "mine") continue;
      if (box.kind === "join") { this.joins(box); continue; }
      box.wrong += dt;
      const queue = p.ports[box.ports[0]].queue ??= [];
      if (box.kind === "wall") this.builds(box, dt);
      if (!isBox(box.kind)) {
        const w = isWeapon(box.kind) ? WEAPONS[box.kind] : WALL;
        // (what is not its own is thrown away; full, it takes no more: its belt fills up, and the boxes serve the others)
        while (queue.length) {
          if (feedOf(queue[0]) !== w.eats) box.wrong = 0;
          else if (box.ammo + w.fills > w.holds) break;
          else box.ammo += w.fills, box.kind === "wall" && box.took.push(this.time);
          queue.shift();
        }
        continue;
      }
      while (queue.length) {
        const good = feedOf(queue[0]), outs = this.outs(box), open = (k: number) => !!this.outOf(k)?.to && !rated(p, this.outOf(k)!).stops;
        const fit = box.kind === "sort" ? outs.filter((k, i) => (good === box.picks) === (i === 0)) : outs, ready = fit.filter(open);
        // (nobody waits for this one: a sorter lets it go, so that the other still comes through)
        if (!ready.length) { if (box.kind === "sort" && outs.some(open)) { queue.shift(); continue; } break; }
        const room = ready.filter((k) => !p.ports[k].queue!.length).sort((a, b) => (outs.indexOf(a) - box.last + 2 * outs.length - 1) % outs.length - (outs.indexOf(b) - box.last + 2 * outs.length - 1) % outs.length)[0];
        // (one resource nobody can take now must not stop the other)
        if (room === undefined && box.kind === "sort" && queue.length > 1) { queue.shift(); continue; }
        if (room === undefined) break;
        box.last = outs.indexOf(room), p.ports[room].queue!.push(queue.shift()!);
      }
    }
  }
  /** What comes in by the two ways of a join goes out by turns. */
  private joins(box: Box): void {
    const { p } = this, ins = this.ins(box), out = p.ports[box.ports[1]].queue ??= [];
    if (out.length || !this.outOf(box.ports[1])?.to) return;
    for (let n = 1; n <= ins.length; n++) {
      const i = (box.last + n) % ins.length, parcel = p.ports[ins[i]].queue?.shift();
      if (parcel) return void (box.last = i, out.push(parcel));
    }
  }
  private comes(dt: number): void {
    if (!this.queue.length || this.foes.length >= MOST.foes || (this.clock -= dt) > 0) return;
    const role = this.queue.shift()!, lane = Math.floor(this.rng() * this.wave!.ways), life = FOES[role].life * (1 + 0.12 * this.held) * this.of.life;
    this.foes.push({ id: ++this.ids, role, folk: role === "boss" ? 0 : this.ids % this.folks, lane, way: this.lanes[lane], at: 0, off: (this.rng() - 0.5) * 0.5, ...this.middle(this.lanes[lane][0]), life, whole: life, look: 0, turn: this.rng(), stun: 0, struck: 9, cool: 0.5 });
    this.clock = 0.9 - Math.min(0.5, this.held * 0.09);
  }
  private walk(dt: number): void {
    for (const f of this.foes) {
      const of = FOES[f.role], lane = f.way;
      f.struck += dt, f.cool -= dt;
      if (f.stun > 0) { f.stun -= dt; continue; }
      if (f.at >= lane.length - 1) {
        // (there: it strikes the mine until one of them is down)
        const mine = f.cool <= 0 ? this.prey(f) : undefined;
        if (!mine) continue;
        f.cool = BLOW, mine.parts[0] = Math.max(0, mine.parts[0] - of.harm), f.look = Math.atan2(mine.y + 0.5 - f.y, mine.x + 0.5 - f.x), this.events.push("hurt");
        if (!mine.parts[0]) this.fallen++, this.p.ports[mine.ports[0]].queue = [], this.events.push("ruin"), this.maps();
        continue;
      }
      // (a wall across its way: it stops before it, and strikes it)
      const next = Math.floor(f.at) + 1, wall = this.standing.get(lane[next]), most = wall ? Math.max(f.at, next - 1 + STOP) : lane.length - 1;
      if (wall && f.at >= most && f.cool <= 0) {
        const [b, i] = wall;
        f.cool = BLOW, b.parts[i] = Math.max(0, b.parts[i] - of.harm), this.events.push(b.parts[i] ? "bump" : "fall");
        if (!b.parts[i]) this.stands();
      }
      f.at = Math.min(most, f.at + of.speed * dt), f.turn += of.speed * dt * 0.9;
      const k = Math.min(lane.length - 2, Math.floor(f.at)), a = this.middle(lane[k]), b = this.middle(lane[k + 1]), u = f.at - k, dx = b.x - a.x, dy = b.y - a.y;
      const x = a.x + dx * u - dy * f.off, y = a.y + dy * u + dx * f.off, ease = Math.min(1, dt * 8);
      f.x += (x - f.x) * ease, f.y += (y - f.y) * ease, f.look = Math.atan2(dy, dx);
    }
  }
  private hit(f: Foe, harm: number, stuns = 0): void {
    f.life -= harm, f.struck = 0, f.stun = Math.max(f.stun, f.role === "boss" ? 0 : stuns);
  }
  private blast(x: number, y: number, r: number, harm: number, stuns = 0): void {
    for (const f of this.foes) if (Math.hypot(f.x - x, f.y - y) <= r + FOES[f.role].half) this.hit(f, harm, stuns);
    this.sparks.push({ kind: "blast", x, y, r, left: 0.3 });
  }
  /** Of those within reach, the one furthest on its way; for a jump of lightning, the nearest not struck yet. */
  private target(x: number, y: number, reach: number, but?: ReadonlySet<Foe>): Foe | undefined {
    let best: Foe | undefined, least = Infinity;
    for (const f of this.foes) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d > reach || f.life <= 0 || but?.has(f)) continue;
      const s = but ? d : f.way.length - f.at;
      if (s < least) best = f, least = s;
    }
    return best;
  }
  private shoots(dt: number): void {
    const shot = (ax: number, ay: number, bx: number, by: number, color: string) => this.sparks.push({ kind: "shot", ax, ay, bx, by, color, left: 0.12 });
    for (const t of this.turrets) {
      t.cool -= dt, t.shot += dt;
      if (t.cool > 0 || !t.ammo) continue;
      const w = WEAPONS[t.kind], harm = w.harm * this.of.harm, { x, y } = t, f = this.target(x, y, w.reach);
      if (!f) continue;
      t.cool = w.every, t.ammo--, t.aim = Math.atan2(f.y - y, f.x - x), t.shot = 0, this.events.push("shot");
      if (!t.ammo) this.events.push("dry");
      if (t.kind === "hammer") this.blast(x, y, w.splash!, harm, w.stuns), this.events.push("blast");
      else if (w.splash) shot(x, y, f.x, f.y, w.color), this.blast(f.x, f.y, w.splash, harm);
      else if (w.pierces) {
        const dx = Math.cos(t.aim), dy = Math.sin(t.aim);
        for (const o of this.foes) {
          const u = (o.x - x) * dx + (o.y - y) * dy;
          if (u > 0 && u <= w.reach && Math.abs((o.x - x) * dy - (o.y - y) * dx) <= 0.35 + FOES[o.role].half) this.hit(o, harm);
        }
        shot(x, y, x + dx * w.reach, y + dy * w.reach, w.color);
      } else {
        const struck = new Set<Foe>([f]);
        let from = f;
        this.hit(f, harm), shot(x, y, f.x, f.y, w.color);
        for (let n = 0; n < (w.links ?? 0); n++) {
          const next = this.target(from.x, from.y, 2.2, struck);
          if (!next) break;
          struck.add(next), this.hit(next, harm * 0.7), shot(from.x, from.y, next.x, next.y, w.color), from = next;
        }
      }
    }
  }

  // ---- how it went
  /** One for the waves held, two more for the mines that never fell. */
  get stars(): Stars {
    return this.over !== "won" ? 0 : 1 + Number(this.fallen <= FINE) + Number(!this.fallen) as Stars;
  }
  get score(): number { return this.held * 100 + (this.over === "won" ? Math.max(0, 500 - 100 * this.fallen) : 0); }
  save(): Kept {
    return { v: 7, plant: save(this.p) as Kept["plant"], held: this.held, fallen: this.fallen, boxes: this.boxes.map((b) => [b.kind, b.cell, b.toward, b.picks, b.gone ? 1 : 0, b.ammo, [...b.open], b.axis, [...b.parts], b.arm]) };
  }
  /** As it was kept: a game put away, or the step before. */
  load(kept: Kept | undefined): void {
    if (kept?.v !== 7 || !Array.isArray(kept.boxes)) return;
    const { p } = this, old = this.boxes.filter((b) => !b.gone), rode = new Map(p.tracks.map((t) => [t.id, { far: t.path.length, riders: t.riders }]));
    for (const b of old) this.clears(b);
    p.tracks = [], p.machines.length = this.base.machines, p.ports.length = this.base.ports;
    this.boxes = [];
    for (const [kind, cell, toward, picks, gone, ammo, open, axis, parts, arm] of kept.boxes) {
      if (!KINDS.includes(kind)) continue;
      const box = this.stand(kind, cell, toward, picks, open, axis), had = old.find((b) => b.cell === cell && b.kind === kind);
      // (one step back does not change what a turret holds now)
      box.ammo = had?.ammo ?? (isBox(kind) || kind === "mine" ? 0 : Math.max(0, Math.min(isWeapon(kind) ? WEAPONS[kind].holds : WALL.holds, Number(ammo) || 0)));
      box.arm = Math.max(1, Math.min(ARM, Number(arm) || FIRST_ARM));
      if (kind === "wall" || kind === "mine") box.parts = box.parts.map((_, i) => Math.max(0, Math.min(kind === "mine" ? MINE.life : WALL.life, Number((had?.axis === axis ? had.parts : parts)?.[i]) || 0)));
      if (gone) this.clears(box);
    }
    this.held = Math.max(0, Math.min(WAVES, kept.held | 0)), this.fallen = Math.max(0, kept.fallen | 0), this.ever = Math.max(this.ever, this.held);
    this.opens(), load(p, kept.plant), this.opens();
    // (nor does it empty the lines that stay)
    for (const t of p.tracks) { const was = rode.get(t.id); if (t.to && was?.far === t.path.length) t.riders = was.riders; }
    p.earned = Number(kept.plant.earned) || 0;
    this.over = this.held >= WAVES ? "won" : null, this.events.length = 0;
  }
}

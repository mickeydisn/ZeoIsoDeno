/**
 * The rules of « Le Rempart », an outpost that digs. Mines stand on the patches of ore; what they bring rides the belts of « La Fonderie »
 * (foundry/run.ts) to the way out, several mines on one belt, and each wave asks for so many at once. The monsters go for the mines. Resources come
 * in for ever by the gate and ride to the turrets, that shoot as long as their own comes; walls bar the way as long as their stones do (walls.ts). One takes
 * the waves one by one; each that is held brings new things. Tiles of the world, seconds. Pure.
 */
import { type End, LINE_HEX, type Link, type LinkState, openSays } from "../foundry/chain.ts";
import { back, clash, farOf, groundOf, stepOf, turned } from "../foundry/ground.ts";
import { cash } from "../foundry/money.ts";
import { addMachine } from "../foundry/place.ts";
import { rated } from "../foundry/ride.ts";
import { step as roll } from "../foundry/run.ts";
import { load, save } from "../foundry/save.ts";
import { trackState } from "../foundry/status.ts";
import { dirAt, settleAll, takeOut } from "../foundry/track.ts";
import { CLEAR, type Dir, isLoose, type Make, type Parcel, type Piece, type Plant, type Track } from "../foundry/types.ts";
import type { Stars } from "../linked/core.ts";
import { type Feed, feedOf, type Field, ORE, parcelOf, type Patch, square } from "./field.ts";
import { BARRED, BUILT, FAR, flow, NEAR, stepTo, trace } from "./paths.ts";
import { ARM, AXES, type Axis, BLOW, FIRST_ARM, LONG, MID, needOf, OUTWARD, planOf, STOP, WALL } from "./walls.ts";

export type WeaponId = "arrow" | "hammer" | "fire" | "lance" | "chain";
/** The machines of the belts, set down as the turrets are: one belt ends on them, others begin at their ways out; of `join`, one comes in by the side. */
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
  join: { name: "Réunion", says: "2 voies arrivent, une seule repart", color: "#ffc94a", cost: 15, wave: 0, outs: 2 },
};
/** The sides of a machine by their number, from the way it looks: ahead, right, left. */
export const TURNS = [0, 1, -1] as const;
/** The sides of a machine that may be open, in the order of TURNS: one ahead and one beside, or both beside. */
export const SHAPES: Partial<Record<BoxId, readonly (readonly boolean[])[]>> = {
  split: [[true, true, false], [true, false, true], [false, true, true]],
  sort: [[true, true, false], [true, false, true], [false, true, true]],
  // (of a join, the side ahead is its way out; with both others open, nothing comes from behind)
  join: [[true, true, false], [true, false, true], [true, true, true]],
};
/** Whether a machine has its way in behind. */
export const behind = (kind: Kind, open: readonly boolean[]): boolean => !(kind === "join" && open[1] && open[2]);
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
  /** What the waves held opened; the lines that wait beside a way in or out are joined to it. */
  opens(): void {
    this.p.orders.forEach((o, i) => o.state = i < this.held ? "done" : i === this.held ? "open" : "shut");
    this.p.locks = Object.fromEntries(Object.entries(LOCKS).filter(([, n]) => n > this.ever + 1));
    const ports = this.p.orders[0].ports;
    ports.splice(0, Infinity, ...this.doors, ...(this.level >= WALL.wave ? [this.field.stones] : []), this.field.ship, ...this.boxes.filter((b) => !b.gone).flatMap((b) => this.portsOn(b)));
    settleAll(this.p);
    // (what leaves by each way out of a sorter is seen on it)
    for (const b of this.boxes) if (b.kind === "sort" && !b.gone) this.outs(b).forEach((k, i) => { const g = i ? 1 - b.picks : b.picks; this.p.ports[k].gives = parcelOf(this.field.goods[g].good, g); });
    // (and a machine on the stones gives stones, one on the ore gives ore)
    for (const b of this.boxes) if (isBox(b.kind) && b.kind !== "sort" && !b.gone) for (const k of this.outs(b)) { const g = this.passes(k)[0] ?? 0; this.p.ports[k].gives = parcelOf(this.field.goods[g].good, g); }
    this.shrinks();
  }
  /** Each line has the style of what it carries: a monorail for the arms, wood for the ore, plain track for the stones of the walls. */
  dress(): void {
    for (const t of this.p.tracks) {
      const good = "port" in t.from ? this.passes(t.from.port) : [];
      // (nothing comes yet: it stays as it is)
      if (!good.length) continue;
      const style = good.some((g) => g >= ORE) ? "wood" : good.includes(2) ? undefined : "mono";
      const { style: _was, ...look } = t.look ?? {};
      t.look = style ? { ...look, style } : Object.keys(look).length ? look : undefined;
    }
  }
  /** The ways in and out of a thing that are open. */
  portsOn(box: Box): number[] { return box.ports.filter((_, n) => n ? box.open[n - 1] : behind(box.kind, box.open)); }
  /** Its first way in; of a mine, its way out. */
  doorOf(box: Box): number { return this.ins(box)[0] ?? box.ports[0]; }
  /** The ways out a machine has, in the order ahead, right, left. */
  outs(box: Box): number[] { return box.kind === "mine" ? [box.ports[0]] : box.ports.slice(1).filter((_, i) => box.open[i] && !(box.kind === "join" && i)); }
  /** Its ways in. */
  ins(box: Box): number[] { return box.kind === "mine" ? [] : this.portsOn(box).filter((k) => !this.p.ports[k].out); }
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
  /** Whether ore that leaves here gets to the way out, from belt to belt. */
  private leads(k: number, seen = new Set<number>()): boolean {
    if (seen.has(k)) return false;
    seen.add(k);
    const t = this.outOf(k), to = t?.to && "port" in t.to ? t.to.port : -1;
    if (!t || to < 0 || rated(this.p, t).stops) return false;
    if (to === this.field.ship) return true;
    const box = this.boxes.find((b) => !b.gone && isBox(b.kind) && this.ins(b).includes(to));
    return !!box && this.outs(box).some((o) => this.passes(o).some((g) => g >= ORE) && this.leads(o, seen));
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
  /** The open end of a line, or the beginning of a loose one, that waits on a tile for something to be set beside it. */
  private waits(cell: number, end: "in" | "out"): boolean {
    const { p } = this, plain = (q: Piece) => q.cell === cell && q.make === "belt" && q.fixed === undefined && q.h === groundOf(p, cell);
    return cell >= 0 && p.tracks.some((t) => end === "in" ? !t.to && (t.path.length > 1 || isLoose(t)) && plain(t.path.at(-1)!) : isLoose(t) && plain(t.path[0]));
  }
  /** Whether a way in, or out, may be on this side of a tile: free, or a line waits there. */
  private sided(cell: number, d: Dir, end: "in" | "out"): boolean {
    const c = stepOf(this.p.grid, cell, d);
    return this.side(cell, d) || (c >= 0 && !this.p.portAt.has(c) && this.waits(c, end));
  }
  /** Whether a machine turned this way has room on all the sides it opens; `has`: those it has already. */
  private fits(kind: BoxId, cell: number, toward: Dir, open: readonly boolean[], has?: readonly boolean[]): boolean {
    return (!behind(kind, open) || (!!has && behind(kind, has)) || this.sided(cell, back(toward), "in")) && TURNS.every((t, i) => !open[i] || has?.[i] || this.sided(cell, turned(toward, t), kind === "join" && i ? "in" : "out"));
  }
  /** The sides a machine turned this way would open, those where a line waits first; undefined: too few are free. */
  private opening(kind: BoxId, cell: number, toward: Dir): boolean[] | undefined {
    const { p } = this, join = kind === "join", many = BOXES[kind].outs, lined = (d: Dir) => this.waits(stepOf(p.grid, cell, d), "in");
    // (two lines that come from both sides, and none from behind)
    if (join && !lined(back(toward)) && lined(turned(toward, 1)) && lined(turned(toward, -1)) && this.fits(kind, cell, toward, [true, true, true])) return [true, true, true];
    const n = [0, 1, 2].filter((i) => this.sided(cell, turned(toward, TURNS[i]), join && i ? "in" : "out"))
      .map((i) => ({ i, w: join && !i ? 2 : Number(this.waits(stepOf(p.grid, cell, turned(toward, TURNS[i])), join && i ? "in" : "out")) })).sort((a, b) => b.w - a.w || a.i - b.i).slice(0, many).map((o) => o.i);
    return n.length < many || (join && !n.includes(0)) ? undefined : [0, 1, 2].map((i) => n.includes(i));
  }
  /** The ways a thing could be turned on a tile: first where lines wait for it, then as it looks at the gate; of a wall, its line comes from beside it if it can. */
  turns(cell: number, kind: Kind, axis?: Axis): Dir[] {
    const { p, field } = this, box = isBox(kind) ? kind : undefined, from = p.ports[kind === "wall" ? field.stones : field.doors[0]].cell, far = (d: Dir) => farOf(p.grid, stepOf(p.grid, cell, back(d)), from) + (kind === "wall" && d % 2 === axis ? 1000 : 0);
    const n = (d: Dir) => 4 * Number(this.waits(stepOf(p.grid, cell, back(d)), "in")) + (box ? TURNS.filter((t, i) => this.waits(stepOf(p.grid, cell, turned(d, t)), box === "join" && i ? "in" : "out")).length : 0);
    return ([0, 1, 2, 3] as Dir[]).filter((d) => this.sided(cell, back(d), "in") && (!box || this.opening(box, cell, d))).map((d) => ({ d, n: n(d), far: far(d) })).sort((a, b) => b.n - a.n || a.far - b.far || a.d - b.d).map((o) => o.d);
  }
  private short(kind: Kind): string {
    return (this.boxes.filter((b) => !b.gone).length >= MOST.boxes ? "Plus de place dans la ville" : "") || (this.gold < thing(kind).cost ? `Il te manque ${thing(kind).cost - this.gold} pièces d’or` : "");
  }
  /** Why a thing may not be set here; "": it may. `toward`: turned that way. */
  why(kind: Exclude<Kind, "mine">, cell: number, axis: Axis = 0, toward?: Dir): string {
    const of = thing(kind);
    if (of.wave > this.level) return `Gagne d’abord la vague ${of.wave}`;
    const no = this.free(cell, kind === "wall");
    if (no) return no;
    const ways = this.turns(cell, kind, axis);
    return (!ways.length || (toward !== undefined && !ways.includes(toward)) ? isBox(kind) ? `Il lui faut ${BOXES[kind].outs + 1} côtés libres` : "Aucune voie ne pourrait y arriver" : "") || this.short(kind);
  }
  /** "": it stands. A machine set on a plain piece of a line takes its place: what came goes into it, what followed leaves it. */
  place(kind: Exclude<Kind, "mine">, cell: number, axis: Axis = 0, toward?: Dir): string {
    const { p } = this, on = isBox(kind) ? this.pieceAt(cell) : undefined;
    if (on) {
      const had = { all: [...p.tracks], next: p.nextId, each: p.tracks.map((t) => ({ t, was: { ...t, path: [...t.path] } })) }, d = dirAt(p, on.t, on.k);
      takeOut(p, on.t, on.k);
      const why = this.why(kind, cell, 0, d) || (this.place(kind, cell, 0, d), on.t.to ? "" : "Pas la place ici");
      if (!why) return "";
      // (all as it was)
      if (this.boxAt(cell)) this.remove(this.boxAt(cell)!);
      for (const { t, was } of had.each) { for (const k of Object.keys(t) as (keyof Track)[]) if (!(k in was)) delete t[k]; Object.assign(t, was); }
      return p.tracks = had.all, p.nextId = had.next, why;
    }
    const why = this.why(kind, cell, axis, toward);
    if (why) return why;
    const d = toward ?? this.turns(cell, kind, axis)[0];
    p.earned -= thing(kind).cost;
    const box = this.stand(kind, cell, d, 0, isBox(kind) ? this.opening(kind, cell, d)! : [], axis);
    this.opens(), this.events.push("place");
    // (a sorter gives each line that was there what it goes to)
    if (kind === "sort") {
      const [a, b] = this.outs(box).map((k) => this.needs(k)), g = a === 0 || a === 1 ? a : b === 0 || b === 1 ? 1 - b : 0;
      if (g !== box.picks) box.picks = g as 0 | 1, this.opens();
    }
    return "";
  }
  /** The plain piece of a line on the ground of a tile, one a machine may take the place of. */
  pieceAt(cell: number): { t: Track; k: number } | undefined {
    const { p } = this, plain = (q?: Piece) => !q || (q.make === "belt" && q.fixed === undefined && q.h === groundOf(p, q.cell));
    for (const t of p.tracks) {
      const k = t.path.findIndex((q) => q.cell === cell && plain(q));
      if (k > 0 && (k > 1 || isLoose(t)) && plain(t.path[k - 1]) && plain(t.path[k + 1]) && !(t.to && k >= t.path.length - 2)) return { t, k };
    }
  }
  /** Where a thing would go at piece `at` of a line, led on the way `d`: its tile, turned so that the line comes into it; or why not. */
  atEnd(kind: Exclude<Kind, "mine">, t: Track, at: number, d: Dir): { cell: number; axis: Axis } | string {
    const { p } = this, q = t.path[at], cell = stepOf(p.grid, q.cell, d), axis = (1 - d % 2) as Axis;
    if (at < t.path.length - 1) {
      const on = isBox(kind) && t.path[at + 1].cell === cell ? this.pieceAt(cell) : undefined;
      return !on || on.t !== t ? "Va au bout de la voie, ou sur un bout droit au sol" : thing(kind).wave > this.level ? `Gagne d’abord la vague ${thing(kind).wave}` : this.short(kind) || { cell, axis };
    }
    if (t.to) return "Cette voie est finie";
    if (at < 1 && !isLoose(t)) return "Avance d’abord d’une case";
    if (q.make !== "belt" || q.fixed !== undefined || q.h !== groundOf(p, q.cell)) return "Finis par un rail simple, au sol";
    return this.why(kind, cell, axis, d) || { cell, axis };
  }
  /** It is set there, and the line is its way in. */
  ends(kind: Exclude<Kind, "mine">, t: Track, at: number, d: Dir): Box | string {
    const got = this.atEnd(kind, t, at, d);
    if (typeof got === "string") return got;
    return this.place(kind, got.cell, got.axis, at < t.path.length - 1 ? undefined : d) || this.boxes.at(-1)!;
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
      : [port(back(toward), false, behind(kind, open)), ...(gun ? [] : TURNS.map((turn, i) => port(turned(toward, turn), kind !== "join" || !i, !!open[i])))];
    return this.boxes.push(box), box;
  }
  /** It goes; its lines stay, open. */
  private clears(box: Box): void {
    const { p } = this;
    this.shuts(box.ports);
    for (const c of p.machines[box.m].cells) p.house.delete(c);
    p.machines[box.m].target = "gone", box.gone = true;
  }
  /** These ways in and out are shut; their lines stay, open. */
  private shuts(ports: readonly number[]): void {
    const { p } = this, mine = (e: Track["from"] | Track["to"]) => !!e && "port" in e && ports.includes(e.port);
    p.tracks = p.tracks.filter((t) => !mine(t.from) || t.path.length > 1);
    for (const t of p.tracks) if (mine(t.from)) t.first = dirAt(p, t, 0), t.from = { port: -1 }, t.riders = [], t.stuck = "";
    for (const t of p.tracks) if (mine(t.to)) t.to = undefined, t.riders = [], t.stuck = "";
    for (const k of ports) if (p.ports[k].order < 0) p.portAt.delete(p.ports[k].cell), p.ports[k].order = 0;
  }
  /** Turned to its next way; its lines stay where they are, and are joined again where they meet it. */
  rotate(box: Box): string {
    if (box.kind === "mine") {
      const { cell, parts } = box;
      this.clears(box);
      const ways = this.mouths(square(this.p.grid.w, cell)), i = ways.findIndex(([d, k]) => d === box.toward && k === box.picks), [d, k] = ways[(i + 1) % ways.length];
      this.stand("mine", cell, d, k, []).parts = parts, this.opens();
      return ways.length > 1 ? "" : "Il n’y a qu’une sortie possible ici";
    }
    this.clears(box);
    if (isBox(box.kind)) {
      // (the next side where it has room as it is; else, where it has room with other sides open)
      const { kind, cell } = box, round = [1, 2, 3].map((n) => turned(box.toward, n)), same = round.find((d) => this.fits(kind, cell, d, box.open)), other = round.find((d) => this.sided(cell, back(d), "in") && this.opening(kind, cell, d)), d = same ?? other;
      this.stand(kind, cell, d ?? box.toward, box.picks, same !== undefined || d === undefined ? box.open : this.opening(kind, cell, d)!), this.opens();
      return d === undefined ? "Il n’y a qu’un sens possible ici" : "";
    }
    const ways = this.turns(box.cell, box.kind), i = ways.indexOf(box.toward), d = ways[(i + 1) % ways.length] ?? box.toward;
    const next = this.stand(box.kind, box.cell, d, box.picks, []);
    next.ammo = box.ammo, this.opens();
    return ways.length > 1 ? "" : "Il n’y a qu’un sens possible ici";
  }
  /** Taken away and paid back whole; "": done. Its lines stay. */
  remove(box: Box): string {
    this.p.earned += box.kind === "mine" && box.parts[0] <= 0 ? MINE.cost - MINE.again : thing(box.kind).cost;
    return this.clears(box), this.opens(), this.events.push("place"), "";
  }
  /** Of a sorter: its two ways out change places. */
  swap(box: Box): string {
    return box.picks = box.picks ? 0 : 1, this.opens(), "";
  }
  /** What all that stands cost. */
  get spent(): number { return this.boxes.reduce((n, b) => n + (b.gone ? 0 : thing(b.kind).cost), 0); }

  // ---- the machines of the belts
  /** Whether a machine has room to open these sides in place of its own. */
  mayShape(box: Box, open: readonly boolean[]): boolean { return isBox(box.kind) && this.fits(box.kind, box.cell, box.toward, open, box.open); }
  /** A machine opens these sides in place of its own; the lines of those it shuts stay, open. "": done. */
  shape(box: Box, open: readonly boolean[]): string {
    if (!this.mayShape(box, open)) return "Pas la place de ce côté";
    const { p } = this, had = this.portsOn(box), outs = this.outs(box), goes = (k: number) => outs.indexOf(k) ? 1 - box.picks : box.picks;
    box.open = [...open];
    const now = this.portsOn(box);
    this.shuts(had.filter((k) => !now.includes(k)));
    for (const k of now) p.ports[k].order = -1, p.portAt.set(p.ports[k].cell, k);
    // (the side a sorter keeps still gives the same)
    const kept = this.outs(box).findIndex((k) => outs.includes(k));
    if (box.kind === "sort" && kept >= 0) { const g = goes(this.outs(box)[kept]); box.picks = (kept ? 1 - g : g) as 0 | 1; }
    return this.opens(), this.events.push("place"), "";
  }
  // ---- the lines: what comes in by each way in, from where
  /** The line that ends at a way in. */
  private into = (k: number): Track | undefined => this.p.tracks.find((t) => t.to && "port" in t.to && t.to.port === k);
  /** The line that leaves a way out. */
  outOf = (k: number): Track | undefined => this.p.tracks.find((t) => "port" in t.from && t.from.port === k);
  /** The line of a thing: that which comes to it, or of a mine, that which leaves it. */
  lineOf(box: Box): Track | undefined { return box.kind === "mine" ? this.outOf(box.ports[0]) : this.into(this.doorOf(box)); }
  /** The thing a line comes to, else the one it leaves. */
  ownerOf(l: Link): Box | undefined {
    const of = (e: End) => e.kind === "building" ? this.boxes.find((b) => !b.gone && b.ports.includes(e.port)) : undefined;
    return of(l.to) ?? of(l.from);
  }
  /** The line of this thing in the list: that which comes to it; of a mine, that which leaves it. */
  linkOf(box: Box, links: readonly Link[] = this.links()): Link | undefined {
    const k = this.doorOf(box);
    return links.find((l) => { const e = box.kind === "mine" ? l.from : l.to; return e.kind === "building" && e.port === k; });
  }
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
  /** What passes at a way in or out: what a thing eats; else what comes there now. */
  carries(k: number): Feed[] {
    const box = this.boxes.find((b) => !b.gone && b.ports.includes(k)), eats = box && !this.p.ports[k].out ? eatsOf(box.kind) : undefined, t = this.into(k);
    if (this.p.ports[k].out) {
      const good = this.passes(k);
      // (a sorter says what it sorts before anything comes to it)
      return good.length || box?.kind !== "sort" ? good : [k === this.outs(box)[0] ? box.picks : 1 - box.picks as Feed];
    }
    return k === this.field.ship ? [ORE] : eats !== undefined ? [eats] : t && "port" in t.from && t.from.port >= 0 ? this.passes(t.from.port) : [];
  }
  /** What a way out of a machine leads to, from belt to belt. */
  private needs(k: number, seen: readonly number[] = []): Feed | undefined {
    const to = this.outOf(k)?.to, next = to && "port" in to && !seen.includes(to.port) ? this.boxes.find((b) => !b.gone && this.ins(b).includes(to.port)) : undefined;
    if (!next || !isBox(next.kind)) return next && eatsOf(next.kind);
    for (const o of this.outs(next)) { const got = this.needs(o, [...seen, (to as { port: number }).port]); if (got !== undefined) return got; }
  }
  /** The nearest way out with no line that could feed this way in: one that gives what it asks, if there is one. */
  nearest(door: number): number | undefined {
    const { p, field } = this, box = this.boxes.find((b) => !b.gone && b.ports.includes(door)), eats = box && eatsOf(box.kind), cell = p.ports[door].cell;
    const outs = [...this.doors, ...(this.level >= WALL.wave ? [field.stones] : []), ...this.boxes.filter((b) => !b.gone && b !== box).flatMap((b) => this.outs(b))].filter((k) => !this.outOf(k));
    const fit = (k: number) => { const good = this.passes(k); return !good.length ? 1 : door === field.ship ? Number(good.some((g) => g >= ORE)) * 2 : eats === undefined || good.includes(eats) ? 2 : 0; };
    return outs.map((k) => ({ k, fit: fit(k), far: farOf(p.grid, p.ports[k].cell, cell) })).filter((o) => o.fit).sort((a, b) => b.fit - a.fit || a.far - b.far)[0]?.k;
  }
  /** How a line goes. */
  private stateOf(t: Track): [LinkState, string] {
    const { p, field } = this, to = t.to && "port" in t.to ? t.to.port : -1;
    if (to < 0 || isLoose(t) || !("port" in t.from)) return ["todo", openSays(t)];
    const { port } = t.from, good = this.passes(port), from = this.boxes.find((b) => b.ports.includes(port)), box = this.boxes.find((b) => b.ports.includes(to)), eats = box && eatsOf(box.kind);
    if (from?.kind === "mine" && from.parts[0] <= 0) return ["error", "Mine détruite : reconstruis-la"];
    if (!good.length) return ["todo", "Rien n’arrive avant elle"];
    if (to === field.ship && !good.some((g) => g >= ORE)) return ["error", "La Sortie ne prend que du minerai"];
    if (eats !== undefined && !good.includes(eats)) return ["error", `Il lui faut : ${this.nameOf(eats)}`];
    if (t.stuck.startsWith("Ça attend")) return box && isBox(box.kind) && !this.outs(box).some((k) => this.outOf(k)?.to) ? ["todo", "Rien ne repart encore"] : ["ok", "Plein : ça attend"];
    const state = trackState(p, t);
    return [state, t.stuck || (state === "error" ? "Le wagon n’arrive pas au bout" : eats !== undefined && good.length > 1 ? "Marche à moitié : un Tri donne plus" : "Marche")];
  }
  /** Every line there is, open or not, those of the ore first; then what has none yet: what waits for something, what gives to nobody. A line keeps its colour. */
  links(): Link[] {
    const { p, field } = this, found: Link[] = [], open: End = { kind: "open" }, at = (port: number): End => ({ kind: "building", port });
    const add = (from: End, to: End, hue: number, state: LinkState, why: string, track?: Track) => {
      const g = from.kind === "building" ? this.passes(from.port)[0] : undefined, door = to.kind === "building" ? to.port : from.kind === "building" ? from.port : -1;
      found.push({ n: found.length + 1, hex: LINE_HEX[hue % LINE_HEX.length], ...(g === undefined ? {} : { gives: parcelOf(field.goods[g].good, g) }), from, to, steps: [], door, track, state, why, cut: !track?.to });
    };
    const rank = (t: Track) => { const g = "port" in t.from ? this.passes(t.from.port)[0] : undefined; return g === undefined ? 3 : g >= ORE ? 0 : g === 2 ? 2 : 1; };
    for (const { t } of p.tracks.map((t) => ({ t, r: rank(t) })).sort((a, b) => a.r - b.r)) add("port" in t.from && !isLoose(t) ? at(t.from.port) : open, t.to && "port" in t.to ? at(t.to.port) : open, t.id, ...this.stateOf(t), t);
    const here = this.boxes.filter((b) => !b.gone);
    for (const b of here) if (b.kind === "mine" && !this.outOf(b.ports[0])) add(at(b.ports[0]), open, b.ports[0], "todo", "Son minerai n’a pas de voie");
    for (const b of here) if (b.kind !== "mine" && !isBox(b.kind) && !this.into(b.ports[0])) add(open, at(b.ports[0]), b.ports[0], "todo", "Rien n’arrive");
    for (const k of [...this.doors, ...(this.level >= WALL.wave ? [field.stones] : [])]) if (!this.outOf(k)) add(at(k), open, k, "todo", "Aucune voie n’en part");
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

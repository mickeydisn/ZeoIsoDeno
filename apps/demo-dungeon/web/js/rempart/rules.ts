/**
 * The rules of « Le Rempart ». Resources come in for ever by the gate and ride the belts of « La Fonderie » (foundry/run.ts)
 * to the turrets; machines laid in a belt end it and share or sort what it brings between new ones; a turret shoots what walks within its reach as long as its own
 * resource comes. One takes the waves one by one; each that is held brings new things. Tiles of the world, seconds. Pure.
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
import { type Field, parcelOf } from "./field.ts";

export type WeaponId = "arrow" | "hammer" | "fire" | "lance" | "chain";
/** The machines of the belts: one ends the belt it is laid in, and others begin at its ways out. */
export type BoxId = "split" | "trio" | "sort";
export type Kind = WeaponId | BoxId;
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
export const BOXES: Record<BoxId, { name: string; says: string; color: string; cost: number; wave: number; /** Its ways out. */ outs: 2 | 3 }> = {
  split: { name: "Partage", says: "2 sorties, chacune son tour", color: "#43c7ff", cost: 15, wave: 0, outs: 2 },
  trio: { name: "Grand partage", says: "3 sorties, chacune son tour", color: "#6ee08a", cost: 30, wave: 2, outs: 3 },
  sort: { name: "Tri", says: "2 sorties, une par ressource", color: "#ff7ab6", cost: 25, wave: 1, outs: 2 },
};
export const BOX_IDS = Object.keys(BOXES) as BoxId[];
export const KINDS: readonly Kind[] = [...WEAPON_IDS, ...BOX_IDS];
export const isWeapon = (k: Kind): k is WeaponId => k in WEAPONS;
export const thing = (k: Kind) => isWeapon(k) ? WEAPONS[k] : BOXES[k];
/** The pieces of belt each wave held brings (by the wave after it, as the orders of « La Fonderie »). */
export const LOCKS: Partial<Record<Make, number>> = { elevator: 3, jump: 3, launch: 3, hill: 4, twist: 5, dive: 5, loop: 6, bigloop: 6 };

export const COSTS = { start: 420, wave: 160, kill: 5 };
export const WAVES = 6, HEART = { life: 100, fine: 60, best: 90 }, MOST = { boxes: 40, foes: 90 };
export type FoeRole = "hunter" | "brute" | "caster" | "boss";
export const FOES: Record<FoeRole, { life: number; speed: number; harm: number; size: number; half: number }> = {
  hunter: { life: 22, speed: 1.3, harm: 5, size: 0.9, half: 0.25 },
  brute: { life: 65, speed: 0.9, harm: 10, size: 1.2, half: 0.35 },
  caster: { life: 32, speed: 1.05, harm: 6, size: 1, half: 0.25 },
  boss: { life: 320, speed: 0.65, harm: 40, size: 2.1, half: 0.5 },
};
/** What the age (1 to 7) makes of it: more monsters, tougher ones; the arms follow, a little behind. */
export const ageOf = (age: number) => ({ many: 1 + 0.05 * (age - 1), life: 1 + 0.25 * (age - 1), harm: 1 + 0.22 * (age - 1) });
export interface Wave { foes: FoeRole[]; ways: number }
export function wavesOf(age = 1): Wave[] {
  return Array.from({ length: WAVES }, (_, i) => {
    const n = i + 1, foes: FoeRole[] = Array.from({ length: Math.round((7 + 4 * i) * ageOf(age).many) }, (_, k): FoeRole => n >= 3 && k % 5 === 4 ? "brute" : n >= 4 && k % 6 === 2 ? "caster" : "hunter");
    if (n === WAVES) foes.push("boss");
    return { foes, ways: n < 3 ? 1 : n < 5 ? 2 : 3 };
  });
}

/** A monster: on the way `lane`, so many tiles along. */
export interface Foe { id: number; role: FoeRole; folk: number; lane: number; at: number; off: number; x: number; y: number; life: number; whole: number; look: number; turn: number; stun: number; struck: number; cool: number; /** It got to the store. */ gone?: true }
/** What the player set down. `ports`: its way in, then, of a machine, the ways out it may have: ahead, right, left. `open`: those it has. */
export interface Box {
  kind: Kind;
  m: number;
  cell: number;
  /** From its way in to its middle. */
  toward: Dir;
  ports: number[];
  open: boolean[];
  x: number;
  y: number;
  /** Of a sorter: the resource of its first way out. */
  picks: 0 | 1;
  /** Of a splitter: the way out served last. */
  last: number;
  ammo: number;
  cool: number;
  aim: number;
  shot: number;
  /** Seconds since a parcel of the other resource came in. */
  wrong: number;
  /** Taken away: its place in the numbers is kept. */
  gone?: true;
}
/** What is seen for a moment: a shot from a to b, a blast. */
export type Spark = { kind: "shot"; ax: number; ay: number; bx: number; by: number; color: string; left: number } | { kind: "blast"; x: number; y: number; r: number; left: number };
export type Event = "wave" | "held" | "kill" | "hurt" | "blast" | "shot" | "won" | "lost" | "place" | "dry";
/** A game put away. */
/** Where a machine would stand in a belt: its tile, its way, its ways out, and the one the rest of the belt leaves by. */
export interface CutAt { cell: number; toward: Dir; open: boolean[]; rest: number }
export interface Kept { v: 3; plant: { earned: number }; held: number; life: number; /** Kind, tile, side, good picked, taken away, what it holds, its ways out. */ boxes: [Kind, number, Dir, 0 | 1, 0 | 1, number, boolean[]][] }

export class Siege {
  readonly p: Plant;
  boxes: Box[] = [];
  readonly foes: Foe[] = [];
  sparks: Spark[] = [];
  events: Event[] = [];
  life = HEART.life;
  /** Waves held. */
  held = 0;
  /** The most waves ever held, in any game: what they brought stays. */
  ever = 0;
  running = false;
  over: "won" | "lost" | null = null;
  time = 0;
  readonly waves: Wave[];
  /** The tiles the monsters walk on. */
  readonly trodden: ReadonlySet<number>;
  private readonly of: ReturnType<typeof ageOf>;
  private readonly base: { machines: number; ports: number };
  private queue: FoeRole[] = [];
  private clock = 0;
  private ids = 0;
  private turn = 0;
  private rng: () => number;

  constructor(readonly field: Field, seed: number, readonly folks = 1, readonly age = 1) {
    this.p = field.p, this.waves = wavesOf(age), this.of = ageOf(age), this.trodden = new Set(field.lanes.flat());
    this.base = { machines: this.p.machines.length, ports: this.p.ports.length };
    let s = (seed % 2147483646) + 1;
    this.rng = () => (s = (s * 48271) % 2147483647) / 2147483647;
    // (the waves are to the belts what the orders are in « La Fonderie »: one list of ways in and out for all)
    const ports = [...field.doors];
    this.p.orders = this.waves.map((_, i) => ({ n: i + 1, title: `Vague ${i + 1}`, teaches: "", shop: field.gate, ports, goal: -1, wanted: 1e9, got: 0, pep: 0, star: 1e9, state: i ? "shut" : "open", wild: false }));
    this.opens();
  }
  /** What the waves held opened. */
  private opens(): void {
    this.p.orders.forEach((o, i) => o.state = i < this.held ? "done" : i === this.held ? "open" : "shut");
    this.p.locks = Object.fromEntries(Object.entries(LOCKS).filter(([, n]) => n > this.ever + 1));
    const ports = this.p.orders[0].ports;
    ports.splice(0, Infinity, ...this.doors, ...this.boxes.filter((b) => !b.gone).flatMap((b) => [b.ports[0], ...this.outs(b)]));
    // (what leaves by each way out of a sorter is seen on it)
    for (const b of this.boxes) if (b.kind === "sort" && !b.gone) this.outs(b).forEach((k, i) => { const g = i ? 1 - b.picks : b.picks; this.p.ports[k].gives = parcelOf(this.field.goods[g].good, g); });
  }
  /** The ways out a machine has, in the order ahead, right, left. */
  outs(box: Box): number[] { return box.ports.slice(1).filter((_, i) => box.open[i]); }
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
  get ways(): number[][] { return this.over ? [] : this.field.lanes.slice(0, this.wave?.ways ?? 0); }
  /** How many of the two resources come by the gate. */
  get mixed(): boolean { return this.level >= 1; }
  get turrets(): (Box & { kind: WeaponId })[] { return this.boxes.filter((b): b is Box & { kind: WeaponId } => !b.gone && isWeapon(b.kind)); }
  boxAt(cell: number): Box | undefined { return this.boxes.find((b) => !b.gone && b.cell === cell); }
  nameOf(i: 0 | 1): string { return this.field.goods[i].good; }

  /** No turret is armed yet, but a line that works goes to one. */
  get awaits(): boolean { return !this.turrets.some((t) => t.ammo) && this.links().some((l) => l.state === "ok" && this.turrets.some((t) => t.ports[0] === l.door)); }
  ready(): boolean {
    if (!this.wave || this.running || this.over) return false;
    this.running = true, this.queue = [...this.wave.foes], this.clock = 0, this.events.push("wave");
    return true;
  }

  // ---- what the player sets down
  /** Why nothing may stand on a tile; "": it may. */
  free(cell: number): string {
    const { p } = this;
    if (cell < 0 || p.grid.level[cell] < 0) return "C’est le vide";
    if (p.house.has(cell)) return this.boxAt(cell) ? "La place est prise" : "Un bâtiment est là";
    if (p.grid.solid[cell]) return "Un arbre ou une pierre est là";
    if (p.portAt.has(cell)) return "C’est l’entrée ou la sortie d’une voie";
    if (this.trodden.has(cell)) return "Les monstres passent ici";
    const ground = groundOf(p, cell);
    return clash(p, cell, ground, ground + CLEAR - 1) ? "Une voie passe ici" : "";
  }
  /** Whether a way in or out may be on this side of a tile. */
  private side(cell: number, d: Dir): boolean {
    const { p } = this, c = stepOf(p.grid, cell, d), ground = c < 0 ? -1 : p.grid.level[c];
    return ground >= 0 && !p.house.has(c) && !p.grid.solid[c] && !p.portAt.has(c) && Math.abs(ground - p.grid.level[cell]) <= 1 && !clash(p, c, ground, ground + CLEAR - 1)
      && [0, 1, 2, 3].some((e) => { const n = stepOf(p.grid, c, e as Dir); return n >= 0 && n !== cell && p.grid.level[n] >= 0 && !p.house.has(n) && Math.abs(p.grid.level[n] - ground) <= 1; });
  }
  /** The ways a turret could be turned on a tile, the one that looks at the gate first. */
  turns(cell: number): Dir[] {
    const { p } = this, from = p.ports[this.field.doors[0]].cell, far = (d: Dir) => farOf(p.grid, stepOf(p.grid, cell, back(d)), from);
    return ([0, 1, 2, 3] as Dir[]).filter((d) => this.side(cell, back(d))).sort((a, b) => far(a) - far(b) || a - b);
  }
  private short(kind: Kind): string {
    return (this.boxes.filter((b) => !b.gone).length >= MOST.boxes ? "Plus de place dans la ville" : "") || (this.gold < thing(kind).cost ? `Il te manque ${thing(kind).cost - this.gold} pièces d’or` : "");
  }
  /** Why a turret may not be set here; "": it may. */
  why(kind: WeaponId, cell: number): string {
    return this.free(cell) || (this.turns(cell).length ? "" : "Aucune voie ne pourrait y arriver") || this.short(kind);
  }
  /** "": it stands. */
  place(kind: WeaponId, cell: number, turn = 0): string {
    const why = this.why(kind, cell);
    if (why) return why;
    const ways = this.turns(cell);
    this.p.earned -= thing(kind).cost, this.stand(kind, cell, ways[turn % ways.length], 0, []), this.opens(), this.events.push("place");
    return "";
  }
  private stand(kind: Kind, cell: number, toward: Dir, picks: 0 | 1, open: readonly boolean[]): Box {
    const { p } = this, m = addMachine(p, "box", "box", [cell], (p.grid.level[cell] + 4) * 0.32), { good } = this.field.goods[0], gun = isWeapon(kind);
    p.machines[m].name = thing(kind).name;
    const eats = gun ? WEAPONS[kind].eats : 0, { item, wrap, paint } = parcelOf(this.field.goods[eats].good, eats);
    // (a way out it does not use keeps its place in the numbers, and is not there for anybody)
    const port = (d: Dir, out: boolean, on: boolean): number => {
      const c = stepOf(p.grid, cell, d), i = p.ports.length;
      p.ports.push({ m, cell: c, toward: back(d), out, held: 0, wait: 0, order: on ? -1 : 0, queue: [], ...(out ? { gives: parcelOf(good, 0) } : { open: true, wants: { item, wrap, paint } }) });
      if (on) p.portAt.set(c, i);
      return i;
    };
    const ports = [port(back(toward), false, true), ...(gun ? [] : [0, 1, -1].map((turn, i) => port(turned(toward, turn), true, !!open[i])))];
    const box: Box = { kind, m, cell, toward, ports, open: gun ? [] : [0, 1, 2].map((i) => !!open[i]), ...this.middle(cell), picks, last: 0, ammo: 0, cool: 0, aim: 0, shot: 9, wrong: 9 };
    return this.boxes.push(box), box;
  }
  private clears(box: Box): void {
    const { p } = this, mine = (e: Track["from"] | Track["to"]) => !!e && "port" in e && box.ports.includes(e.port);
    p.tracks = p.tracks.filter((t) => !mine(t.from));
    for (const t of p.tracks) if (mine(t.to)) t.to = undefined, t.riders = [], t.stuck = "";
    for (const k of box.ports) if (p.ports[k].order < 0) p.portAt.delete(p.ports[k].cell), p.ports[k].order = 0;
    p.house.delete(box.cell), p.machines[box.m].target = "gone", box.gone = true;
  }
  /** A turret turned to its next way, if no belt comes to it yet. */
  rotate(box: Box): string {
    if (this.into(box.ports[0])) return "Enlève d’abord sa voie";
    this.clears(box);
    const ways = this.turns(box.cell), i = ways.indexOf(box.toward), next = this.stand(box.kind, box.cell, ways[(i + 1) % ways.length], box.picks, []);
    next.ammo = box.ammo, this.opens();
    return ways.length > 1 ? "" : "Il n’y a qu’un sens possible ici";
  }
  /** Taken away and paid back whole; "": done. The belt that came to a turret is open again; a machine gives its belt back, whole. */
  remove(box: Box): string {
    const { p } = this, on = this.into(box.ports[0]), lines = this.outs(box).flatMap((k) => this.outOf(k) ?? []).filter((t) => t.to || t.path.length > 1);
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
    const { p } = this, of = BOXES[kind], [q, next, after] = t.path.slice(at, at + 3), plain = (x: Piece) => x.make === "belt" && x.h === groundOf(p, x.cell);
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
      const far = (i: number) => near === undefined ? i : farOf(p.grid, stepOf(p.grid, cell, ways[i]), near);
      const list = [0, 1, 2].filter((i) => free[i]).sort((a, b) => Number(b === rest) - Number(a === rest) || (rest < 0 ? Number(!b) - Number(!a) : 0) || far(a) - far(b)).slice(0, of.outs);
      if (list.length < of.outs) return `Il faut ${of.outs} sorties libres autour`;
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
      if (this.outs(box)[0] !== from) box.picks = eats ? 0 : 1;
      else box.picks = eats;
    }
    return this.opens(), this.events.push("place"), box;
  }
  /** Another side for a way out of a machine: this one opens, one with no belt shuts. */
  turnOut(box: Box, i: number): string {
    const { p } = this, outs = isWeapon(box.kind) ? 0 : BOXES[box.kind].outs, idle = [0, 1, 2].find((n) => box.open[n] && !this.outOf(box.ports[n + 1]));
    if (box.open[i] || !outs) return "";
    if (!this.side(box.cell, turned(box.toward, [0, 1, -1][i]))) return "Pas la place de ce côté";
    if (this.outs(box).length >= outs && idle === undefined) return "Toutes ses sorties ont leur voie : enlèves-en une";
    const set = (n: number, on: boolean) => {
      const k = box.ports[n + 1];
      box.open[n] = on, p.ports[k].order = on ? -1 : 0, on ? p.portAt.set(p.ports[k].cell, k) : p.portAt.delete(p.ports[k].cell);
    };
    if (this.outs(box).length >= outs) set(idle!, false);
    return set(i, true), this.opens(), "";
  }
  /** A machine is part of its belts: with none left, it goes, paid back. `but`: a way in whose belt is being built again. True: one went. */
  tidy(but?: number): boolean {
    const idle = this.boxes.filter((b) => !b.gone && !isWeapon(b.kind) && b.ports[0] !== but && !this.into(b.ports[0]) && !this.outs(b).some((k) => this.outOf(k)));
    for (const b of idle) this.remove(b);
    return idle.length > 0;
  }
  /** The best place in the belts for a machine that would feed a turret left without a way out. */
  offer(box: Box): { kind: BoxId; track: Track; at: number } | undefined {
    const { p } = this, door = p.ports[box.ports[0]].cell, eats = isWeapon(box.kind) ? WEAPONS[box.kind].eats : 0;
    let best: { kind: BoxId; track: Track; at: number } | undefined, least = Infinity;
    for (const track of p.tracks) {
      if (!track.to || !("port" in track.from) || !("port" in track.to)) continue;
      const good = this.passes(track.from.port), { port } = track.to, end = this.turrets.find((b) => b.ports[0] === port);
      if (!good.includes(eats)) continue;
      const kind: BoxId = good.length > 1 && end && WEAPONS[end.kind].eats !== eats ? "sort" : "split";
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
  /** Which resources leave by a way out. */
  passes(k: number, seen: readonly number[] = []): (0 | 1)[] {
    if (this.field.doors.includes(k)) return this.mixed ? [0, 1] : [0];
    const box = this.boxes.find((b) => b.ports.includes(k)), t = box && this.into(box.ports[0]);
    if (!box || !t || !("port" in t.from) || seen.includes(box.m)) return [];
    const all = this.passes(t.from.port, [...seen, box.m]);
    return box.kind !== "sort" ? all : all.filter((g) => (g === box.picks) === (k === this.outs(box)[0]));
  }
  /** The boxes a way out may not feed: those it comes from. */
  private before(k: number): Set<number> {
    const found = new Set<number>();
    for (let box = this.boxes.find((b) => b.ports.includes(k)); box && !found.has(box.m);) {
      found.add(box.m);
      const t: Track | undefined = this.into(box.ports[0]), from: number = t && "port" in t.from ? t.from.port : -1;
      box = this.boxes.find((b) => b.ports.includes(from));
    }
    return found;
  }
  /** For each turret and box with no line yet, the way out it could come from: the boxes first, they feed the others. */
  private sources(): Map<Box, number> {
    const { p } = this, found = new Map<Box, number>(), here = this.boxes.filter((b) => !b.gone), fed = new Set(here.filter((b) => this.into(b.ports[0])));
    const taken = new Set(p.tracks.flatMap((t) => t.to && "port" in t.from ? [t.from.port] : []));
    for (const box of here.filter((b) => !fed.has(b)).sort((a, b) => Number(isWeapon(a.kind)) - Number(isWeapon(b.kind)))) {
      const eats = isWeapon(box.kind) ? WEAPONS[box.kind].eats : undefined, cell = p.ports[box.ports[0]].cell;
      const outs = [...this.doors, ...[...fed].flatMap((b) => this.outs(b).filter((k) => !this.before(k).has(box.m)))].filter((k) => !taken.has(k));
      // (a line already begun is the one meant)
      const bad = (k: number) => { const good = this.passes(k); return (this.outOf(k) ? -1000 : 0) + farOf(p.grid, p.ports[k].cell, cell) + (!good.length ? 20 : eats === undefined || good.includes(eats) ? 0 : 60); };
      fed.add(box);
      if (!outs.length) continue;
      const from = outs.reduce((a, b) => bad(b) < bad(a) ? b : a);
      taken.add(from), found.set(box, from);
    }
    return found;
  }
  /** One line for each turret and each machine, each after the one that feeds it: laid, or from where it could come. A thing keeps the colour of its line. */
  links(): Link[] {
    const { p } = this, used = new Set<Track>(), found: Link[] = [], sources = this.sources();
    const add = (from: number, door: number, track: Track | undefined, state: LinkState, why: string) => {
      const n = found.length + 1, g = this.passes(from)[0] ?? 0, own = this.boxes.findIndex((b) => b.ports[0] === door);
      if (track) used.add(track);
      found.push({ n, hex: LINE_HEX[(own < 0 ? n - 1 : own) % LINE_HEX.length], gives: parcelOf(this.field.goods[g].good, g), from: { kind: "building", port: from }, to: { kind: "building", port: door }, steps: [], door, track, state, why, cut: !track?.to });
    };
    const here = this.boxes.filter((b) => !b.gone), order: Box[] = [], feeds = (b: Box) => { const t = this.into(b.ports[0]); return t && "port" in t.from ? t.from.port : sources.get(b); };
    const down = (outs: readonly number[]) => { for (const k of outs) for (const b of here) if (!order.includes(b) && feeds(b) === k) order.push(b), down(this.outs(b)); };
    down(this.field.doors), order.push(...here.filter((b) => !order.includes(b)));
    for (const box of order) {
      const k = box.ports[0], laid = this.into(k), eats = isWeapon(box.kind) ? WEAPONS[box.kind].eats : undefined, from = sources.get(box);
      if (laid && "port" in laid.from) {
        const good = this.passes(laid.from.port), waits = laid.stuck.startsWith("Ça attend"), state = waits ? "ok" : trackState(p, laid);
        if (!good.length) add(laid.from.port, k, laid, "error", "Rien ne vient : relie la machine d’avant");
        else if (eats !== undefined && !good.includes(eats)) add(laid.from.port, k, laid, "error", `Il lui faut : ${this.nameOf(eats)}`);
        else add(laid.from.port, k, laid, state, waits ? "Plein : ça attend" : laid.stuck || (state === "error" ? "Le wagon n’arrive pas au bout" : eats !== undefined && good.length > 1 ? "Marche à moitié : un Tri donne plus" : "Marche"));
      } else if (from === undefined) add(this.field.doors[0], k, undefined, "locked", eats === undefined ? "La sortie de la Porte est prise : démolis sa voie" : "Ajoute une machine de partage sur une voie");
      else {
        const begun = this.outOf(from);
        add(from, k, begun, "todo", begun ? "Voie à finir" : "Voie à créer");
      }
    }
    // (begun from a way out nothing waits for: it must not be lost from sight)
    for (const t of p.tracks) if (!used.has(t) && "port" in t.from) add(t.from.port, t.from.port, t, "todo", "À finir : pose une tourelle au bout");
    return found;
  }

  // ---- the time
  step(dt: number): void {
    const { p } = this, had = p.earned;
    this.gives();
    roll(p, dt);
    // (the thrill of a belt pays nothing here: gold comes from the waves)
    p.earned = had, p.orders[0].got = 0;
    this.shares(dt);
    for (const s of this.sparks) s.left -= dt;
    this.sparks = this.sparks.filter((s) => s.left > 0), this.time += dt;
    if (!this.running) return;
    this.comes(dt), this.walk(dt), this.shoots(dt);
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const f = this.foes[i];
      if (f.life <= 0) p.earned += COSTS.kill, this.events.push("kill");
      if (f.life <= 0 || f.gone) this.foes.splice(i, 1);
    }
    if (this.life <= 0) return void (this.life = 0, this.running = false, this.over = "lost", this.events.push("lost"));
    if (this.queue.length || this.foes.length) return;
    this.running = false, this.held++, this.ever = Math.max(this.ever, this.held), p.earned += COSTS.wave, this.events.push("held"), this.opens();
    if (this.held >= WAVES) this.over = "won", this.events.push("won");
  }
  /** The gate never runs dry: each way out has its next parcel ready, the two resources by turns once both come. */
  private gives(): void {
    const { goods } = this.field, all = goods.reduce((n, g) => n + g.many, 0);
    for (const k of this.doors) {
      const q = this.p.ports[k].queue ??= [];
      if (q.length) continue;
      // (so many of each, well mixed)
      const a = Math.max(1, Math.round(4 * goods[0].many / all)), i = this.mixed ? (this.turn++ * 3) % 4 : 0, g = this.mixed && i >= Math.min(3, a) ? 1 : 0;
      q.push(parcelOf(goods[g].good, g));
    }
  }
  private goodOf(parcel: Parcel): 0 | 1 { return parcel.paint === 2 ? 1 : 0; }
  /** What came into the boxes goes on, or into the turrets. */
  private shares(dt: number): void {
    const { p } = this;
    for (const box of this.boxes) {
      if (box.gone) continue;
      box.wrong += dt;
      const queue = p.ports[box.ports[0]].queue ??= [];
      if (isWeapon(box.kind)) {
        const w = WEAPONS[box.kind];
        // (what is not its own is thrown away; full, it takes no more: its belt fills up, and the boxes serve the others)
        while (queue.length) {
          if (this.goodOf(queue[0]) !== w.eats) box.wrong = 0;
          else if (box.ammo + w.fills > w.holds) break;
          else box.ammo += w.fills;
          queue.shift();
        }
        continue;
      }
      while (queue.length) {
        const good = this.goodOf(queue[0]), outs = this.outs(box), open = (k: number) => !!this.outOf(k)?.to && !rated(p, this.outOf(k)!).stops;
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
  private comes(dt: number): void {
    if (!this.queue.length || this.foes.length >= MOST.foes || (this.clock -= dt) > 0) return;
    const role = this.queue.shift()!, lane = Math.floor(this.rng() * this.wave!.ways), life = FOES[role].life * (1 + 0.12 * this.held) * this.of.life;
    this.foes.push({ id: ++this.ids, role, folk: role === "boss" ? 0 : this.ids % this.folks, lane, at: 0, off: (this.rng() - 0.5) * 0.5, ...this.middle(this.field.lanes[lane][0]), life, whole: life, look: 0, turn: this.rng(), stun: 0, struck: 9, cool: 0.5 });
    this.clock = 0.9 - Math.min(0.5, this.held * 0.09);
  }
  private walk(dt: number): void {
    for (const f of this.foes) {
      const of = FOES[f.role], lane = this.field.lanes[f.lane];
      f.struck += dt, f.cool -= dt;
      if (f.stun > 0) { f.stun -= dt; continue; }
      if (f.at >= lane.length - 1) {
        // (each that gets there takes its share of the store, once)
        if (f.cool <= 0) this.life -= of.harm, f.gone = true, this.events.push("hurt");
        continue;
      }
      f.at = Math.min(lane.length - 1, f.at + of.speed * dt), f.turn += of.speed * dt * 0.9;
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
      const s = but ? d : this.field.lanes[f.lane].length - f.at;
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
  /** One for the town held, two more for how whole the store is. */
  get stars(): Stars {
    return this.over !== "won" ? 0 : 1 + Number(this.life >= HEART.fine) + Number(this.life >= HEART.best) as Stars;
  }
  get score(): number { return this.held * 100 + (this.over === "won" ? Math.round(this.life) * 5 : 0); }
  save(): Kept {
    return { v: 3, plant: save(this.p) as Kept["plant"], held: this.held, life: this.life, boxes: this.boxes.map((b) => [b.kind, b.cell, b.toward, b.picks, b.gone ? 1 : 0, b.ammo, [...b.open]]) };
  }
  /** As it was kept: a game put away, or the step before. */
  load(kept: Kept | undefined): void {
    if (kept?.v !== 3 || !Array.isArray(kept.boxes)) return;
    const { p } = this, old = this.boxes.filter((b) => !b.gone), rode = new Map(p.tracks.map((t) => [t.id, { far: t.path.length, riders: t.riders }]));
    for (const b of old) this.clears(b);
    p.tracks = [], p.machines.length = this.base.machines, p.ports.length = this.base.ports;
    this.boxes = [];
    for (const [kind, cell, toward, picks, gone, ammo, open] of kept.boxes) {
      if (!thing(kind)) continue;
      const box = this.stand(kind, cell, toward, picks, open);
      // (one step back does not change what a turret holds now)
      box.ammo = old.find((b) => b.cell === cell && b.kind === kind)?.ammo ?? (isWeapon(kind) ? Math.max(0, Math.min(WEAPONS[kind].holds, Number(ammo) || 0)) : 0);
      if (gone) this.clears(box);
    }
    this.held = Math.max(0, Math.min(WAVES, kept.held | 0)), this.life = Math.max(1, Math.min(HEART.life, kept.life || 1)), this.ever = Math.max(this.ever, this.held);
    this.opens(), load(p, kept.plant), this.opens();
    // (nor does it empty the lines that stay)
    for (const t of p.tracks) { const was = rode.get(t.id); if (t.to && was?.far === t.path.length) t.riders = was.riders; }
    p.earned = Number(kept.plant.earned) || 0;
    this.over = this.held >= WAVES ? "won" : null, this.events.length = 0;
  }
}

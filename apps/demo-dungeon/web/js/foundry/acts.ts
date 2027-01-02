/**
 * « La Fonderie », what the buttons and the taps do: it drives the cursor (drive.ts changes the tracks), finds the ways in and
 * out of the buildings, and tells the page after each change. No drawing here.
 */
import { copyFrom, type Gesture } from "./copy.ts";
import type { Drive, Pick } from "./drive.ts";
import type { Items } from "./parcels.ts";
import { COST, costOf } from "./money.ts";
import { type Cut, cutsOf, type Link, linksOf, portsOf, startOf } from "./chain.ts";
import { rated } from "./ride.ts";
import { unmet } from "./needs.ts";
import { grasp, lineAt } from "./meet.ts";
import { remove, shown } from "./track.ts";
import { type Dir, isLoose, type Make, MAKE_NAMES, type Order, type Parcel, type Plant, type Track } from "./types.ts";

/** `moved`: only the cursor; `built`: the tracks changed (kept, felt). */
/** `world`: what is shown changed, not where one is (the camera stays). */
export type Change = "moved" | "built" | "world";
export interface Page {
  say(text: string, ms?: number): void;
  changed(kind: Change): void;
}
/** What a button would do now. `press`: true if holding it may press again. */
export interface Deed { label: string; off: boolean; /** What it costs. */ gold?: number; press(): boolean }

/** A machine of another game that plays on these lines, in the list of the machines. `no`: why not here; `shut`: what will bring it. */
export interface Own { id: string; name: string; sign: HTMLElement; cost: number; no: string; shut?: string; press(): void }
/** What stands at the end of a line, when it is a machine of such a game: its sign, and the line that ends on it. */
export interface Node { sign: HTMLElement; name: string; line?: number; /** Its card, at a touch. */ open?: () => void }

export class Acts {
  /** The order chosen; undefined: the one being played. */
  private picked: number | undefined;
  /** The bit of line copied, kept while one plays this map. */
  clip: Gesture[] = [];
  /** The number of the line pointed at, in the panel and on the map. */
  focus: number | undefined;
  constructor(readonly p: Plant, readonly drive: Drive, readonly items: () => Items, protected page: Page) {}

  say(text: string, ms?: number): void {
    this.page.say(text, ms);
  }
  name(item: string): string {
    return this.items()[item]?.name ?? item;
  }
  /** The orders one may look at. */
  get orders(): Order[] {
    return this.p.orders.filter((o) => o.state !== "shut");
  }
  /** The order chosen: its lines, and its marks on the map. */
  get order(): Order | undefined {
    const list = this.orders;
    return list.find((o) => o.n === this.picked) ?? list.find((o) => o.state === "open") ?? list.at(-1);
  }
  /** None: back to the one being played. */
  choose(n?: number): void {
    this.picked = n, this.focus = undefined;
  }
  links(): Link[] {
    return this.order ? this.linesOf(this.order) : [];
  }
  /** The lines of an order; a game with lines of its own says them here. */
  protected linesOf(o: Order): Link[] {
    return linksOf(this.p, o);
  }
  /** The line a track is, in the order chosen. */
  lineOf(t: Track): Link | undefined {
    return this.links().find((l) => l.track === t);
  }
  /** The order chosen becomes the one this track works for, and its line is pointed at. */
  protected turnTo(t: Track): void {
    if (!this.lineOf(t)) {
      const o = this.orders.find((x) => this.linesOf(x).some((l) => l.track === t));
      if (o) this.picked = o.n;
    }
    this.focus = this.lineOf(t)?.n;
  }
  /** The building the cursor is on; none while on a track. */
  chosen(): number | undefined {
    const m = this.drive.track ? undefined : this.p.house.get(this.drive.cell);
    return m !== undefined && this.useful(m) ? m : undefined;
  }
  /** Whether a building has a way in or out now; the others are only there to be seen. */
  useful(m: number): boolean {
    return this.p.ports.some((q, k) => q.m === m && this.p.portAt.get(q.cell) === k && shown(this.p, k));
  }
  /** The ways in and out to show while one builds. */
  ports(): readonly number[] {
    return this.links().flatMap(portsOf);
  }
  /** What passes at a way in or out. */
  goods(port: number): readonly Parcel[] {
    const { gives, wants } = this.p.ports[port];
    return gives ? [gives] : wants && wants !== "any" ? [{ item: wants.item, wrap: wants.wrap ?? undefined, paint: wants.paint ?? 0, stamp: false, ribbon: false, pep: 0 }] : [];
  }
  /** The track on the tile of the cursor, the highest, and its piece. */
  under(): { track: Track; at: number } | undefined {
    let best: { track: Track; at: number } | undefined;
    for (const track of this.p.tracks) {
      track.path.forEach((q, at) => {
        if (q.cell === this.drive.cell && (!best || q.h > best.track.path[best.at].h)) best = { track, at };
      });
    }
    return best;
  }
  /** The track whose card is open, and the piece that was touched. */
  private looked: { id: number; at?: number; cell: number } | undefined;
  card(): { track: Track; at?: number } | undefined {
    const { looked, drive } = this;
    const track = looked && !drive.track && drive.cell === looked.cell ? this.p.tracks.find((t) => t.id === looked.id) : undefined;
    return track && { track, at: looked!.at };
  }
  /** One goes off the track one is on; one begun with nothing laid is not kept. */
  private quit(but?: Track): void {
    const t = this.drive.track;
    if (!t || t === but || t.to || t.path.length > 1 || isLoose(t)) return;
    remove(this.p, t), this.drive.leave();
  }
  info(track: Track, at?: number): void {
    this.quit(track);
    const q = track.path[at ?? track.path.length - 1], { cell } = q;
    this.drive.put(cell);
    // (lines that touched are one since)
    const now = lineAt(this.p, q);
    if (now) track = now.t, at = at === undefined ? undefined : now.at;
    this.looked = { id: track.id, at, cell }, this.turnTo(track);
    this.page.say("");
    this.page.changed("moved");
  }
  /** The machines of a game with its own, in place of the stations; the one in hand. */
  machines(): Own[] | undefined {
    return undefined;
  }
  armed: string | undefined;
  /** The machine of such a game a way in or out belongs to. */
  nodeOf(_port: number, _links: readonly Link[]): Node | undefined {
    return undefined;
  }
  /** Opens the ready-made bits of track (kitBench.ts). */
  kits: () => void = () => {};
  /** What is in hand, to be set on the map: a machine, or a bit of line. */
  placing: Make | undefined;
  /** It is taken in hand, or put back. */
  hold(make: Make): void {
    const on = this.placing !== make;
    this.clear(), this.placing = on ? make : undefined;
    this.page.say(!on ? "" : make === "belt" ? "Bout de voie : touche une case libre" : `${MAKE_NAMES[make]} : touche une case libre, ou un rail droit`, 6000);
    this.page.changed("world");
  }
  /** What is in hand is set on a tile; one is on it, to turn it or build on from it. */
  set(cell: number): void {
    const make = this.placing!, why = this.drive.set(cell, make);
    if (why) return this.page.say(why, 3000);
    this.placing = undefined, this.looked = undefined, this.turnTo(this.drive.track!);
    this.page.say("Posé ! La croix le tourne, « Construire » continue la voie", 5000);
    this.page.changed("built");
  }
  /** Nothing chosen any more: no track, no card, no line pointed at. */
  clear(): void {
    this.quit(), this.drive.leave();
    this.looked = undefined, this.picked = undefined, this.focus = undefined, this.placing = undefined;
    this.page.say("");
  }
  /** The served orders a line is cut in. */
  cuts(): Cut[] {
    return cutsOf(this.p);
  }
  /** That order, that line pointed at. */
  goTo(order: number, line?: number): void {
    this.clear();
    this.picked = order, this.focus = line;
    this.page.changed("world");
  }
  /** Why order `n` is not open yet, and where to go for it. */
  shutWhy(n: number): { says: string; order: number; line?: number } | undefined {
    const cut = this.cuts().find((c) => c.order < n), open = this.p.orders.find((o) => o.state === "open");
    if (cut) return { says: `Commande ${n} fermée : la ligne ${cut.line} de la ${cut.order} est coupée`, order: cut.order, line: cut.line };
    return open && { says: `Commande ${n} fermée : finis d’abord la ${open.n}`, order: open.n };
  }
  /** The card shut: back to the lines of the order. */
  shut(): void {
    this.looked = undefined, this.focus = undefined, this.page.changed("world");
  }
  enter(track: Track, at?: number): void {
    this.looked = undefined, this.quit(track);
    this.drive.enter(track, at), this.turnTo(track);
    this.page.say("");
    this.page.changed("moved");
  }
  /** A line touched on the map: one goes on from the end that was touched, if it can be ridden both ways. */
  take(track: Track, at?: number): void {
    const got = grasp(this.p, track, at);
    this.enter(got.t, got.at);
    if (track.id < 0) this.page.say("Une voie du décor : en vert son entrée, en rouge sa sortie", 4000);
  }
  put(cell: number): void {
    this.looked = undefined, this.focus = undefined, this.quit();
    this.drive.put(cell);
    // (a building that only works for another order: that one is shown)
    const m = this.p.house.get(cell), has = (o: Order) => o.ports.some((k) => this.p.ports[k].m === m);
    if (m !== undefined && this.order && !has(this.order)) this.picked = this.orders.find(has)?.n ?? this.picked;
    this.page.say("");
    this.page.changed("moved");
  }
  /** The mark of a way in or out was touched: as its line in the panel. */
  point(port: number): void {
    const links = this.links(), on = (l: Link) => portsOf(l).includes(port);
    const l = links.find((x) => x.n === this.focus && on(x)) ?? links.find(on);
    if (l) this.choice(l);
  }
  /** A line is touched: a first time it is only pointed at, once pointed at it opens. */
  choice(l: Link): void {
    if (l.n === this.focus && l.after) {
      const cut = this.cuts().find((c) => c.order === l.after);
      return this.goTo(l.after, cut?.line);
    }
    if (l.n === this.focus) return this.open(l);
    this.focus = l.n, this.looked = undefined, this.quit();
    this.page.say(l.state === "locked" || l.after ? l.why : "", 3500);
    this.page.changed("world");
  }
  /** The card of a line if it is laid, else one lays it; or why one cannot yet. */
  protected open(l: Link): void {
    if (l.track) return l.track.to ? this.info(l.track) : this.enter(l.track);
    this.focus = l.n;
    const from = startOf(l);
    if (l.state === "locked" || !from) return this.page.changed("moved"), this.page.say(l.why, 3500);
    this.looked = undefined, this.quit();
    const why = this.drive.start(from);
    if (why) return this.page.changed("moved"), this.page.say(why, 3500);
    this.page.say(this.drive.track ? "Construis où tu veux : la voie peut rester ouverte" : "Relié !", 2500);
    this.page.changed("built");
  }
  /** What « build » does now. */
  main(): Deed {
    const { drive } = this;
    if (drive.track) {
      const plan = drive.plan();
      return { label: typeof plan !== "string" && plan.link ? "Raccorder" : "Construire", off: typeof plan === "string", gold: typeof plan === "string" || plan.link ? undefined : plan.raise ? COST.elevator : costOf(this.p, plan.pieces), press: () => this.lay() };
    }
    const { p } = this, here = this.under(), port = p.portAt.get(drive.cell), m = this.chosen() ?? (port === undefined ? undefined : p.ports[port].m);
    const line = m === undefined ? undefined : this.links().find((l) => l.state === "todo" && !l.track?.to && l.from.kind === "building" && p.ports[l.from.port].m === m);
    if (line) return { label: line.track ? "Reprendre" : "Construire", off: false, press: () => (this.open(line), false) };
    if (here) return { label: "Reprendre", off: false, press: () => (this.enter(here.track, here.at), false) };
    return { label: "Construire", off: true, press: () => (this.page.say("Touche dans la liste une voie à créer", 3500), false) };
  }
  /** What is said of a line that works. */
  protected praise(thrill: number): string {
    return `Voie ${this.focus ?? ""} reliée ! Frisson ${thrill.toFixed(1).replace(".", ",")}`;
  }
  /** Lays the picked piece. True: pressing on may lay another. */
  private lay(): boolean {
    const { drive } = this, { track } = drive;
    const got = drive.build();
    if (got.why) return this.page.say(got.why), false;
    if (got.joined === "end" && track) {
      // (back to the lines of the order, this one pointed at)
      const own = this.p.tracks.includes(track) && track.to ? track : undefined, ride = own && rated(this.p, own);
      if (own) this.turnTo(own);
      const want = own?.to && "port" in own.to ? this.p.ports[own.to.port].wants : undefined, short = want && want !== "any" && ride ? unmet(want, ride) : "";
      this.page.say(!ride ? "Relié !" : ride.stops ? "Relié, mais le wagon n’arrive pas au bout" : short ? `Relié. ${short}` : this.praise(ride.thrill), 3000);
    } else this.page.say(got.joined === "tail" ? "Raccordé !" : "", 1800);
    this.page.changed(got.same ? "moved" : "built");
    return !got.joined;
  }
  /** Takes away the piece under the cursor, on a track or beside it. True: pressing on may take another. */
  erase(): boolean {
    const here = this.under();
    if (!this.drive.track) {
      if (!here) return this.page.say("Rien à démolir ici", 1500), false;
      this.drive.enter(here.track, here.at), this.turnTo(here.track);
    }
    this.drive.erase();
    this.page.say("");
    this.page.changed("built");
    return !!this.drive.track;
  }

  /** One press of the cross. `again`: holding it may press once more. */
  go(d: Dir): { move: string; again: boolean } {
    const { move, why } = this.drive.go(d);
    if (move === "no") return this.page.say(why), { move, again: false };
    this.page.say("");
    this.page.changed("moved");
    return { move, again: move === "walk" || move === "back" || move === "forward" };
  }
  destroy(t = this.drive.track): void {
    if (!t) return;
    this.looked = undefined;
    if (this.drive.track !== t) this.drive.enter(t);
    this.drive.destroy();
    this.page.say("Voie démolie. ↶ pour la reprendre", 3500);
    this.page.changed("built");
  }
  leave(): void {
    this.quit(), this.drive.leave();
    this.focus = undefined;
    this.page.say("");
    this.page.changed("moved");
  }
  /** That track from that piece (none: from its start) to its end, copied. */
  copy(t: Track, at?: number): void {
    const got = copyFrom(this.p, t, at ?? 1);
    if (!got.length) return this.page.say("Rien à copier ici", 2000);
    this.clip = got;
    this.page.say(`${got.length} pièce${got.length > 1 ? "s" : ""} copiée${got.length > 1 ? "s" : ""}. Sur une autre voie : « Coller »`, 4000);
    this.page.changed("moved");
  }
  paste(): void {
    const { laid, why } = this.drive.paste(this.clip);
    const said = laid ? `${laid}/${this.clip.length} collée${laid > 1 ? "s" : ""}${why ? ` : ${why}` : ""}` : why || "Rien à coller ici";
    this.page.say(said, 3500);
    if (laid) this.turnTo(this.drive.track!), this.page.changed("built");
  }
  /** A piece of the menu. */
  pick(pick: Pick, says: string): void {
    this.drive.pick = pick;
    const plan = this.drive.plan();
    this.page.say(typeof plan === "string" ? plan : says, 4000);
    this.page.changed("moved");
  }
  /** Whether the next climbs are pulled by a chain. */
  chain(on: boolean): void {
    this.drive.free = !on;
    this.page.say(on ? "La chaîne tire les wagons jusqu’en haut" : "Sans chaîne : il faut arriver assez vite", 3000);
    this.page.changed("moved");
  }
  takeBack(): void {
    if (!this.drive.takeBack()) return this.page.say("Rien à annuler", 1500);
    this.page.say("");
    this.page.changed("built");
  }
}

/**
 * What one does in « Les Foyers », with the very gestures of « La Fonderie » (foundry/drive.ts): its cross and its four arrows
 * work on this as on « La Fonderie »'s own (acts.ts), which knows of workshops and lines this village has not.
 */
import type { Drive, Pick } from "../foundry/drive.ts";
import { grasp } from "../foundry/meet.ts";
import { isQuay, remove } from "../foundry/track.ts";
import { type Dir, isLoose, type Make, type Section, type Track } from "../foundry/types.ts";
import type { Town } from "./town.ts";
import { nearestOf, type Spot, trainOf } from "./loop.ts";

export interface Page { say(text: string, ms?: number): void; changed(kind: "moved" | "built"): void }

export class Hand {
  constructor(readonly t: Town, readonly drive: Drive, private page: Page) {}
  /** The track over the cursor, the highest. */
  under(): { track: Track; at: number } | undefined {
    let best: { track: Track; at: number } | undefined;
    for (const track of this.t.plant.tracks) track.path.forEach((q, at) => { if (q.cell === this.drive.cell && (!best || q.h > best.track.path[best.at].h)) best = { track, at }; });
    return best;
  }
  /** On the track: begun at the station if there is none yet. */
  open(at?: number): void {
    const had = trainOf(this.t);
    if (had) this.drive.enter(had, at);
    else {
      const why = this.drive.start({ port: this.t.out });
      if (why) return this.page.say(why);
      this.page.say("Construis où tu veux : la voie peut rester ouverte", 5000);
    }
    this.page.changed(had ? "moved" : "built");
  }
  /** Opens the ready-made bits of track (foundry/kitBench.ts). */
  kits: () => void = () => {};
  /** What is in hand, to be set on the map: a platform, or a bit of line. */
  placing: Make | undefined;
  /** It is taken in hand, or put back. */
  hold(make: Make): void {
    const on = this.placing !== make;
    this.quit(), this.drive.leave(), this.placing = on ? make : undefined;
    this.page.say(!on ? "" : make === "belt" ? "Bout de voie : touche une case libre" : "Quai : touche une case libre, ou un rail droit", 6000), this.page.changed("moved");
  }
  set(cell: number): void {
    const make = this.placing!, why = this.drive.set(cell, make);
    if (why) return this.page.say(why, 3000);
    this.placing = undefined, this.page.say(make === "brake" && isQuay(this.drive.track!) ? "Posé ! Amène une voie au cube vert ou d’un côté : le quai se tourne et se raccorde" : "Posé ! La croix le tourne, « Construire » continue la voie", 6000), this.page.changed("built");
  }
  /** The bits of line the train does not ride yet. */
  get bits(): Track[] { return this.t.plant.tracks.filter((k) => k !== trainOf(this.t)); }
  /** The piece of the track nearest to a stop: where a detour to it would best begin. */
  nearest = (to: Spot | Section): number | undefined => nearestOf(this.t, to);
  enter(track: Track, at?: number): void {
    this.drive.enter(track, at), this.page.say(""), this.page.changed("moved");
  }
  /** A line touched on the map: one goes on from the end that was touched, if it can be ridden both ways. */
  take(track: Track, at?: number): void {
    const got = grasp(this.t.plant, track, at);
    this.enter(got.t, got.at);
    if (track.id < 0) this.page.say("Une attraction : en vert son entrée, en rouge sa sortie", 4000);
  }
  put(cell: number): void {
    this.quit(), this.drive.put(cell), this.page.changed("moved");
  }
  /** A track begun with nothing laid is not kept. */
  private quit(): void {
    const k = this.drive.track;
    if (k && !k.to && k.path.length < 2 && !isLoose(k)) remove(this.t.plant, k), this.drive.leave();
  }
  leave(): void {
    this.quit(), this.drive.leave(), this.page.say(""), this.page.changed("built");
  }
  main(): { label: string; off: boolean; press(): boolean } {
    if (this.drive.track) {
      const plan = this.drive.plan();
      return { label: typeof plan !== "string" && plan.link ? "Raccorder" : "Construire", off: typeof plan === "string", press: () => this.lay() };
    }
    const here = this.under();
    return { label: trainOf(this.t) ? "Reprendre" : "Construire", off: false, press: () => (here ? this.enter(here.track, here.at) : this.open(), false) };
  }
  /** Lays the picked piece. True: pressing on may lay another. */
  private lay(): boolean {
    const got = this.drive.build();
    if (got.why) return this.page.say(got.why), false;
    if (got.joined) this.page.say(trainOf(this.t)?.to ? "La voie est finie : le train part !" : "Raccordé !", 3500);
    this.page.changed("built");
    return !got.joined && !got.same;
  }
  erase(): boolean {
    if (!this.drive.track) {
      const here = this.under();
      if (!here) return this.page.say("Rien à démolir ici", 1500), false;
      this.drive.enter(here.track, here.at);
    }
    this.drive.erase(), this.page.say(""), this.page.changed("built");
    return !!this.drive.track;
  }
  go(d: Dir): { move: string; again: boolean } {
    const { move, why } = this.drive.go(d);
    if (move === "no") return this.page.say(why), { move, again: false };
    this.page.say(""), this.page.changed("moved");
    return { move, again: move === "walk" || move === "back" || move === "forward" };
  }
  pick(pick: Pick, says: string): void {
    this.drive.pick = pick;
    const plan = this.drive.plan();
    this.page.say(typeof plan === "string" ? plan : says, 4000), this.page.changed("moved");
  }
  chain(on: boolean): void {
    this.drive.free = !on;
    this.page.say(on ? "La chaîne tire les wagons jusqu’en haut" : "Sans chaîne : il faut arriver assez vite", 3000), this.page.changed("moved");
  }
  destroy(): void {
    const k = this.drive.track ?? trainOf(this.t);
    if (!k) return;
    this.drive.enter(k), this.drive.destroy();
    this.page.say("Voie démolie. ↶ pour la reprendre", 3500), this.page.changed("built");
  }
  takeBack(): void {
    if (!this.drive.takeBack()) return this.page.say("Rien à annuler", 1500);
    this.page.say(""), this.page.changed("built");
  }
}

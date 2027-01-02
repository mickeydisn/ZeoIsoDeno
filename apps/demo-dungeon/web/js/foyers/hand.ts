/**
 * What one does in « Les Foyers », with the very gestures of « La Fonderie » (foundry/drive.ts): its cross and its four arrows
 * work on this as on « La Fonderie »'s own (acts.ts), which knows of workshops and lines this village has not.
 */
import type { Drive, Pick } from "../foundry/drive.ts";
import { frontOf } from "../foundry/sections.ts";
import { remove } from "../foundry/track.ts";
import type { Dir, Section, Track } from "../foundry/types.ts";
import type { Town } from "./town.ts";
import { cellsOf, type Spot, trainOf } from "./loop.ts";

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
      this.page.say("Suis la flèche au sol : elle montre le chemin le plus court", 5000);
    }
    this.page.changed(had ? "moved" : "built");
  }
  /** What the arrow on the ground leads to, when the player picked it in the list. */
  toward: Spot | Section | undefined;
  /** The piece of the track nearest to a stop: where a detour to it would best begin. */
  nearest = (to: Spot | Section): number | undefined => {
    const path = trainOf(this.t)?.path, { w } = this.t.plant.grid, aims = typeof to === "object" ? [frontOf(this.t.plant, to)] : cellsOf(this.t, to);
    const far = (a: number, b: number) => Math.abs(a % w - b % w) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
    // (not from within a section)
    return path?.map((q, i) => ({ i, d: q.fixed !== undefined ? 999 : Math.min(...aims.map((c) => far(c, q.cell))) })).sort((a, b) => a.d - b.d)[0]?.i;
  };
  enter(track: Track, at?: number): void {
    this.drive.enter(track, at), this.page.say(""), this.page.changed("moved");
  }
  put(cell: number): void {
    this.quit(), this.drive.put(cell), this.page.changed("moved");
  }
  /** A track with nothing laid is not kept. */
  private quit(): void {
    const k = this.drive.track;
    if (k && !k.to && k.path.length < 2 && !this.drive.tail) this.drive.leave(), remove(this.t.plant, k);
  }
  leave(): void {
    this.quit(), this.drive.leave(), this.page.say(""), this.page.changed("built");
  }
  main(): { label: string; off: boolean; press(): boolean } {
    if (this.drive.track) return { label: "Construire", off: typeof this.drive.plan() === "string", press: () => this.lay() };
    const here = this.under();
    return { label: trainOf(this.t) ? "Reprendre" : "Construire", off: false, press: () => (here ? this.enter(here.track, here.at) : this.open(), false) };
  }
  /** Lays the picked piece. True: pressing on may lay another. */
  private lay(): boolean {
    const got = this.drive.build();
    if (got.why) return this.page.say(got.why), false;
    if (got.joined === "end") this.page.say("La voie est finie : le train part !", 3500);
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

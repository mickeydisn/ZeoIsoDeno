/// <reference lib="dom" />
/**
 * Screen C of « Ma belle arène »: one arena being built. It asks the worker for blocks, keeps the save up to date, and
 * once it is complete has it photographed and named. The page is panel.ts, its rules hand.ts.
 */
import type { Room } from "../scene.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { glyph } from "../ending.ts";
import { type Arenas } from "../meta/arenas.ts";
import type { Progress } from "../meta/progress.ts";
import type { Event } from "../noise.ts";
import type { ArenaAsk, ArenaTold } from "./arenaWorker.ts";
import { DECKS } from "./decks.ts";
import { countsOf } from "../grand/counts.ts";
import { handOf, LEAST, OFF, readyOf } from "./hand.ts";
import { marksOf } from "./marks.ts";
import { nameField, postcard, SIZE_NAMES } from "./mine.ts";
import { BuildPanel, type Mode, type Seen, type Standing } from "./panel.ts";
import { type ArenaSave, BLOCKS_MOST, type DeckPiece, mostOf, sizeOfSave, WAYS } from "./types.ts";

export interface BuildActs {
  /** To the thread that grows the arena. */
  ask(a: ArenaAsk): void;
  flag(at: { x: number; y: number } | null): void;
  /** The arena as it stands, photographed. */
  photo(): string;
  /** The feast of an arena that is done, then its photograph. */
  feast(then: (photo: string) => void): void;
  /** Back to « Mes arènes »: all of the arena is freed. `says`: what to tell there. */
  out(says?: string): void;
  /** « La Grande Arène » with it, at once. */
  play(save: ArenaSave): void;
  tell(e: Event): void;
}

/** The streets, laid by hand; with the blocks they come by themselves. */
const ROADS: DeckPiece[] = [["way", "Rue"], ["plaza", "Rue et place"]].map(([target, name]) => ({ target, name, roles: [], does: [], tier: "bronze" }));
const EMPTY: Standing = { needs: [], counts: null, blocks: 0, most: BLOCKS_MOST, any: false, done: false, busy: true };

export class Building {
  readonly panel: BuildPanel;
  private save!: ArenaSave;
  private pieces: DeckPiece[] = [];
  private mode: Mode = "cards";
  private state: Standing = { ...EMPTY };
  private factor = 1;
  private hand: string[] = [];
  private turn = 0;
  private flag: { x: number; y: number } | null = null;
  /** The blocks that stand. */
  private built: string[] = [];
  /** Something was changed since it was opened; it was finished before. */
  private changed = false;
  private was = false;

  constructor(private arenas: Arenas, private progress: Progress, private act: BuildActs) {
    this.panel = new BuildPanel({ back: () => this.back(), mode: (m) => this.choose(m), add: (t) => this.add(t), fill: () => this.fill(), undo: () => this.undo(), needs: () => this.needs(), finish: () => this.finish() });
  }
  /** The arena to open; the thread is asked for it by the caller. */
  open(save: ArenaSave): void {
    this.save = { ...save }, this.was = save.complete, this.changed = false, this.flag = null, this.turn = 0, this.built = [];
    this.pieces = save.pieces.flatMap((target) => save.decks.map((d) => DECKS[d].pieces.find((p) => p.target === target)).find((p) => p) ?? []);
    this.mode = "cards", this.hand = [], this.state = { ...EMPTY, most: mostOf(save.most) };
    this.panel.open(save.name, save.decks), this.panel.say("Construction…"), this.draw();
  }
  get room(): Room {
    return this.panel.room;
  }
  seen(seen: Seen): void {
    this.panel.place(seen);
  }

  told(t: ArenaTold): void {
    // (the recipes are for the night)
    if ("book" in t || "built" in t) return;
    if ("needs" in t) this.state.needs = t.needs;
    else if ("shine" in t) this.save.shine = t.shine.total, this.factor = t.shine.factor;
    else if ("balance" in t) return;
    else if ("blocks" in t) this.built = t.blocks.map((b) => b.target), this.save.blocks = t.blocks;
    else if ("shot" in t) this.panel.shot(t.id, t.shot);
    else if ("far" in t) this.panel.say(t.far > OFF ? "Pas de place là : posé plus loin" : "");
    else if ("refused" in t) this.state.busy = false, this.panel.say("Pas la place : essaie ailleurs"), this.draw();
    else {
      const { packed } = t, first = this.state.busy && this.panel.veil.hidden, blocks = this.built.filter((t) => !WAYS.includes(t)).length;
      this.state.counts = blocks ? countsOf(packed) : null, this.state.any = this.built.length > 0;
      this.state.blocks = blocks, this.state.done = readyOf(this.state.needs, blocks), this.state.busy = false;
      if (first && !this.changed) this.panel.say("");
      this.hand = handOf(this.pieces, this.built, this.state.needs, this.save.seed + this.built.length * 31 + ++this.turn);
      this.panel.signs(marksOf(packed.arena!, packed.grid)), this.draw();
      if (this.changed) this.keep();
    }
  }
  /** What could not be done. */
  failed(why: string): void {
    this.state.busy = false, this.panel.say(`Ça n’a pas marché : ${why}`), this.draw();
  }
  private draw(): void {
    this.panel.show(this.state, this.mode);
    const shown = this.mode === "hand" ? [...ROADS, ...this.pieces] : this.hand.flatMap((t) => this.pieces.find((p) => p.target === t) ?? []);
    this.panel.offer(this.mode, shown, this.state.blocks >= this.state.most);
  }
  private choose(m: Mode): void {
    this.act.tell("tap"), this.mode = m;
    this.act.flag(m === "hand" ? this.flag : null);
    this.panel.say(""), this.draw();
  }
  planted(at: { x: number; y: number }): void {
    if (this.mode !== "hand") return;
    // (once more on it: it is taken away)
    this.flag = this.flag && Math.hypot(at.x - this.flag.x, at.y - this.flag.y) < 2 ? null : at;
    this.act.flag(this.flag), this.act.tell("put"), this.panel.say(this.flag ? "Tout ira autour du drapeau" : "Drapeau enlevé");
  }

  /** A change: asked first if it costs the records; one at a time. */
  private change(ask: ArenaAsk): void {
    if (this.state.busy) return;
    const go = () => {
      this.panel.close(), this.panel.say(""), this.changed = this.state.busy = true, this.save.best = {};
      this.act.ask(ask), this.draw();
    };
    if (!Object.keys(this.save.best).length) return go();
    this.warn("Changer l’arène ?", "Ses records seront effacés.", "Changer", go);
  }
  private warn(title: string, says: string, yes: string, go: () => void): void {
    this.panel.sheet(title, h("p", {}, says), h("button", { type: "button", class: "danger sure", onclick: () => (this.panel.close(), go()) }, glyph("check"), h("span", {}, yes)),
      h("button", { type: "button", onclick: () => this.panel.close() }, h("span", {}, "Non")));
  }
  private add(target: string): void {
    if (this.state.busy || this.state.blocks >= this.state.most && !WAYS.includes(target)) return;
    this.change({ add: { target, at: this.mode === "hand" && this.flag ? [this.flag.x, this.flag.y] : null } });
    if (this.state.busy) this.act.tell("build");
  }
  /** What is missing, thrown at once: the arena goes up one size, all that stands stays. */
  private fill(): void {
    if (this.state.busy || this.state.blocks >= this.state.most) return;
    this.change({ fill: true });
    if (this.state.busy) this.act.tell("build");
  }
  private undo(): void {
    if (this.built.length) this.change({ undo: true });
  }
  /** The whole list of ticks. */
  private needs(): void {
    const tick = (ok: boolean, says: string, n: string) => h("li", { class: ok ? "sure" : "lost" }, glyph(ok ? "check" : "close"), h("span", {}, says), h("small", {}, n));
    this.panel.sheet("Ce qu’il faut",
      h("ul", { class: "asks" }, tick(this.state.blocks >= LEAST, `${LEAST} bâtiments au moins`, `${this.state.blocks}/${LEAST}`), ...this.state.needs.map((n) => tick(n.ok, n.says, `${n.had}/${n.needs}`))),
      h("p", {}, `Une arène variée et bien mêlée rapporte plus. La tienne : points ×${this.factor.toFixed(1).replace(".", ",")}.`));
  }

  /** Kept as it stands: complete only if it was finished before and still holds. */
  private keep(photo?: string): void {
    if (!this.save.blocks.length && !this.was) return;
    const s = this.save;
    s.complete = this.was && this.state.done;
    if (photo) s.photo = photo;
    const kept = this.arenas.keep(s);
    if (kept !== "kept") this.panel.say(kept === "full" ? "Trop d’arènes : supprimes-en une" : "Impossible d’enregistrer");
  }
  back(): void {
    if (this.panel.close()) return;
    if (this.changed) this.keep(this.act.photo() || undefined);
    this.out();
  }
  private out(says?: string): void {
    this.panel.clear(), this.act.out(says);
  }
  private finish(): void {
    if (this.state.busy || !this.state.done) return;
    this.state.busy = true, this.act.flag(null), this.panel.say("Ton arène est finie !"), this.draw();
    const own = this.save;
    this.act.feast((photo) => {
      if (this.save !== own) return;
      this.act.tell("photo");
      const field = nameField(own.name);
      const keep = (plays: boolean) => {
        const fresh = !this.was;
        own.name = field.value.trim() || own.name, this.was = true, this.keep(photo);
        const won = fresh ? this.progress.built() : [];
        if (won.length) this.act.tell("prize");
        if (plays) return this.panel.clear(), this.act.play(own);
        this.out(won.length ? `Trophée « ${won.map((w) => w.trophy.name).join(" », « ")} »` : undefined);
      };
      this.state.busy = false, this.draw();
      this.panel.sheet("Ton arène", h("div", { class: "shows" }, postcard(own.name, photo, SIZE_NAMES[sizeOfSave(own)])), field,
        h("button", { type: "button", class: "main go", onclick: () => keep(true) }, glyph("play"), h("span", {}, "Garder et jouer", h("small", {}, `Points ×${this.factor.toFixed(1).replace(".", ",")}`))),
        h("button", { type: "button", onclick: () => keep(false) }, glyph("check"), h("span", {}, "Garder pour plus tard")));
    });
  }
}

/**
 * A game in progress: the rules, the state, the way to change it (`dispatch`), the clock
 * (`tick`) and the save in the browser. It knows nothing of the 3D scene or the page's elements:
 * what it needs from the world comes through a `WorldView`, what it saves goes to a `Store`.
 * So it runs, and is tested, without a browser.
 */
import { convertGrown } from "@iso-engine/game/growing/redo.ts";
import { knowStart } from "@iso-engine/game/research/research.ts";
import { growTotem } from "@iso-engine/game/goals/totem.ts";
import { reduce, newGame, type NewGameOptions } from "@iso-engine/game/state.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { AUTO_EVERY, dropAuto, dropOtherAuto, writeAuto } from "./saves.ts";
import type { Action, GameEvent, GameState, Rules, WorldView } from "@iso-engine/game/types.ts";

/** The part of `localStorage` the session uses (tests give their own). */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** The list of the keys, when the store has one (to make room). */
  readonly length?: number;
  key?(index: number): string | null;
  /** Gets a big value ready beside the page, so that writing it next is quick. False: it could not. */
  prepare?(value: string): Promise<boolean>;
}

/** Why the game could not be written: no room left, or another tab plays the same game. */
export type SaveTrouble = "full" | "tabs";

/** The clock sends a tick this often (game seconds), and a move at most this often. */
export const TICK_EVERY = 0.25;
export const MOVE_EVERY = 0.1;
/** The save is written this long after the last change, and at least this often when it keeps changing. */
export const SAVE_AFTER = 1.5;
export const SAVE_EVERY = 10;

/** The key a world's game is saved under. */
export const saveKey = (worldId: string, slot = 1) => `zeoiso-partie-${worldId}-${slot}`;

/** Which named save a world's game was loaded from or last saved as (its id): kept beside the game. */
export const saveIdKey = (worldId: string) => `zeoiso-nom-${worldId}`;

export class GameSession {
  state: GameState;
  /** Called with the events of each action (the page draws from them). */
  onEvents: (events: GameEvent[], action: Action) => void = () => {};
  /** Why the save found was not used (an old or broken file), or "". */
  loadProblem = "";
  /** Told when a save cannot be written (once, until one is written again). */
  onTrouble: (trouble: SaveTrouble) => void = () => {};
  /** The text this tab last read or wrote: anything else there comes from another tab. */
  private written: string | null = null;
  private troubled = false;
  /** The text being packed beside the page; any other save made meanwhile takes its place. */
  private coming: string | null = null;
  /** The last save aside did not go: the next one is made by the page. */
  private aloud = false;
  private clock = 0;
  private moveClock = 0;
  private dirty = false;
  private ticked = false;
  private sinceChange = 0;
  private sinceSave = 0;
  private sinceAuto = 0;
  private lastMove = { x: Number.NaN, y: Number.NaN };

  constructor(
    readonly rules: Rules,
    readonly worldId: string,
    private store: Store,
    private view?: WorldView,
    options: NewGameOptions = {},
  ) {
    const saved = this.read();
    this.state = saved ?? newGame(rules, { ...options, world: worldId });
    if (!saved) this.dirty = true;
  }

  /** The saved game of this world, or null (none, another world, or a file with problems). */
  private read(): GameState | null {
    const text = this.store.getItem(saveKey(this.worldId));
    if (!text) return null;
    this.written = text;
    const { state, problems } = parse(text);
    if (!state || problems.length) {
      this.loadProblem = problems[0] ?? "save";
      this.keepRejected(text);
      return null;
    }
    // on another planet the world has its id: the home one, frozen, says which game it is
    const home = state.planet ? state.worlds?.home?.world.id : state.world.id;
    if (home !== this.worldId) {
      this.loadProblem = "other world";
      this.keepRejected(text);
      return null;
    }
    convertGrown(state, this.rules); // before anything looks up a build that is no more
    knowStart(state, this.rules);
    growTotem(state, this.rules, this.view); // an older totem takes its square when there is room
    return state;
  }

  /** A save that cannot be used is put aside before the new game writes over it. */
  private keepRejected(text: string): void {
    try {
      this.store.setItem(`${saveKey(this.worldId)}-rejected`, text);
    } catch (e) {
      console.warn("Game: could not keep the rejected save", e);
    }
  }

  /** Does the game reducer's work for one action; the page is told by `onEvents`. */
  dispatch(action: Action): GameEvent[] {
    const r = reduce(this.state, action, this.rules, this.view);
    // the clock is no change of the player: its save waits for SAVE_EVERY
    if (r.state !== this.state && action.type !== "move" && action.type !== "tick") this.touch();
    this.state = r.state;
    if (r.events.length) this.onEvents(r.events, action);
    return r.events;
  }

  /** The player's place (in the game's tile space): sent now and then, not every frame. */
  move(x: number, y: number, dt: number): void {
    this.moveClock += dt;
    if (this.moveClock < MOVE_EVERY || (Math.abs(x - this.lastMove.x) < 0.02 && Math.abs(y - this.lastMove.y) < 0.02)) return;
    this.moveClock = 0;
    this.lastMove = { x, y };
    this.dispatch({ type: "move", x, y }); // a move alone makes no save: the place goes with the next one
  }

  /** The game clock: `dt` seconds of game go by (`real` ones for the player: the saves follow these); the state gets ticks, the save is written when due. */
  update(dt: number, real = dt): void {
    this.clock += dt;
    if (this.clock >= TICK_EVERY) {
      this.dispatch({ type: "tick", dt: this.clock });
      this.clock = 0;
      this.ticked = true;
    }
    this.sinceChange += real;
    this.sinceSave += real;
    this.sinceAuto += real;
    // beside the page when it can: with a save just packed, the autosave is written at once
    const aside = this.canAside;
    if (this.sinceAuto >= AUTO_EVERY && !aside) this.autoSave();
    // a change is written soon; the clock alone (time, crafts, regrowth) only every SAVE_EVERY seconds
    if ((this.dirty && this.sinceChange >= SAVE_AFTER) || (this.ticked && this.sinceSave >= SAVE_EVERY)) aside ? this.saveAside() : this.save();
  }

  private get canAside(): boolean {
    return !!this.store.prepare && this.written !== null && !this.troubled && !this.aloud;
  }

  /** Writes the game of now, beside the page when it can: the player who goes on looking waits for nothing. Leaving the game calls `save()`. */
  saveSoon(): void {
    if (!this.canAside) return void this.save();
    this.coming = null;
    this.saveAside();
  }

  /** `save()` by the clock: the text of now is packed in another thread, then written, unless something else was written meanwhile. */
  private saveAside(): void {
    if (this.coming !== null) return;
    const text = this.coming = serialize(this.state), key = saveKey(this.worldId);
    this.dirty = this.ticked = false;
    this.sinceSave = 0;
    this.store.prepare!(text).catch(() => false).then((ready) => {
      if (this.coming !== text) return; // saved by hand, or the page was left
      this.coming = null;
      // another tab, an erased game or a full browser: `save()` at the next step knows what to do
      if (!ready || this.store.getItem(key) !== this.written) return void (this.dirty = true, this.sinceChange = SAVE_AFTER, this.aloud = true);
      try {
        this.store.setItem(key, text);
        this.written = text;
        if (this.sinceAuto >= AUTO_EVERY) this.autoSave(text);
      } catch {
        this.dirty = true, this.sinceChange = SAVE_AFTER, this.aloud = true;
      }
    });
  }

  private touch(): void {
    if (!this.dirty) this.sinceChange = 0;
    this.dirty = true;
  }

  /** One of the rotating slots, kept apart from the main save. */
  autoSave(text = serialize(this.state)): void {
    this.sinceAuto = 0;
    try {
      writeAuto(this.store, this.worldId, text);
    } catch (e) {
      console.warn("Game: autosave failed", e);
    }
  }

  /** Writes the game to the browser now. False: it was not written, the save before stays as it was. */
  save(): boolean {
    this.coming = null;
    this.aloud = false;
    try {
      const key = saveKey(this.worldId);
      const there = this.store.getItem(key);
      if (there !== null && there !== this.written) return this.trouble("tabs");
      const text = serialize(this.state);
      // a full browser: the autosaves give their room to the game in progress
      for (;;) {
        try {
          this.store.setItem(key, text);
          break;
        } catch (e) {
          if (!dropAuto(this.store, this.worldId) && !dropOtherAuto(this.store)) throw e;
        }
      }
      this.written = text;
      this.troubled = false;
      this.dirty = false;
      this.ticked = false;
      this.sinceSave = 0;
      return true;
    } catch (e) {
      console.warn("Game: save failed", e);
      return this.trouble("full");
    }
  }

  private trouble(kind: SaveTrouble): false {
    this.sinceSave = 0; // tried again later, not at every frame
    this.sinceChange = 0;
    if (!this.troubled) {
      this.troubled = true;
      this.onTrouble(kind);
    }
    return false;
  }

  /** The player keeps this tab's game: it is written over the other tab's one. */
  takeOver(): boolean {
    this.written = this.store.getItem(saveKey(this.worldId));
    this.troubled = false;
    return this.save();
  }

  /** A new game in this world: it is written over the old save. */
  restart(options: NewGameOptions = {}): void {
    this.state = newGame(this.rules, { ...options, world: this.worldId });
    this.written = this.store.getItem(saveKey(this.worldId));
    this.dirty = true;
    this.save();
  }
}

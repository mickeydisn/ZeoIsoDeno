/** The things the page asked to draw, kept by kind. */
import type { SceneChange, SceneItems, SceneMark, SceneMood, SceneSprite, SceneThing } from "@iso-game/protocol/scene.ts";
import { turnedItems, turnedMood, turnedThing } from "./camera/turned.ts";
import type { Moving } from "@iso-game/protocol/sceneMotion.ts";
import type { GroundPictures } from "./ground/groundPictures.ts";
import type { Cell } from "./sheets/sheets.ts";
import { Roofs } from "./light/roofs.ts";

export interface SceneThingState extends Moving {
  s: SceneSprite;
  /** Alpha while the player is hidden behind it, going softly from 1 to FADED. */
  fade: number;
  /** The picture last drawn of it. */
  cell?: Cell;
}

export class SceneList {
  sprites = new Map<string, SceneThingState>();
  marks = new Map<string, SceneMark>();
  /** The tiles of the sprites one passes under, as turned. */
  readonly roofs = new Roofs();
  mood: SceneMood = { kind: "mood", night: 0, lights: [] };
  items: SceneItems = { labels: [], at: new Float32Array(0) };
  /** When the items were received: they move on from there. */
  itemsSince = 0;
  private grounds = new Map<string, Parameters<GroundPictures["put"]>[0]>();

  /** As asked, in places of the world: what is kept above is turned like the view. */
  private asked = new Map<string, SceneThing>();
  private turn = 0;
  private askedMood = this.mood;
  private askedItems = this.items;

  constructor(private ground: GroundPictures) {}

  setTurn(turn: number): void {
    this.turn = turn;
    for (const t of this.asked.values()) this.put(t, this.sprites.get(t.id)?.since ?? 0);
    this.mood = turnedMood(turn, this.askedMood);
    this.items = turnedItems(turn, this.askedItems);
  }

  apply(change: SceneChange, now: number): void {
    for (const id of change.drop ?? []) this.asked.delete(id), this.drop(id);
    for (const t of change.put ?? []) {
      this.asked.set(t.id, t);
      this.put(t, now);
    }
    if (change.mood) this.askedMood = change.mood, this.mood = turnedMood(this.turn, change.mood);
    if (change.items) this.askedItems = change.items, this.items = turnedItems(this.turn, change.items), this.itemsSince = now;
  }

  private put(asked: SceneThing, now: number): void {
    const t = turnedThing(this.turn, asked);
    const old = this.sprites.get(t.id);
    // a thing may come back as another kind (the deck of a bridge turns sprite, then ground again): the first one goes
    if ((old && t.kind !== "sprite") || (this.grounds.has(t.id) && t.kind !== "ground")) this.drop(t.id);
    if (t.kind === "sprite") {
      if (old) this.roofs.count(old.s, -1);
      this.roofs.count(t, 1);
      this.sprites.set(t.id, { s: t, since: now, fade: old?.fade ?? 1, cell: old?.cell });
    } else if (t.kind === "mark") this.marks.set(t.id, t);
    else {
      const old = this.grounds.get(t.id);
      if (old) this.ground.drop(old);
      this.grounds.set(t.id, t);
      this.ground.put(t);
    }
  }

  /** Does something still lie or stand on this tile, a road or a house? `but`: who is there. */
  taken(x: number, y: number, but?: string): boolean {
    for (const { s } of this.sprites.values()) if (s.id !== but && s.x <= x + 0.01 && s.y <= y + 0.01 && x < s.x + s.w - 0.01 && y < s.y + s.h - 0.01) return true;
    for (const g of this.grounds.values()) if (Math.floor(g.x) === x && Math.floor(g.y) === y) return true;
    return false;
  }

  private drop(id: string): void {
    const old = this.sprites.get(id);
    if (old) this.roofs.count(old.s, -1);
    this.sprites.delete(id);
    this.marks.delete(id);
    const g = this.grounds.get(id);
    if (g) this.ground.drop(g), this.grounds.delete(id);
  }
}

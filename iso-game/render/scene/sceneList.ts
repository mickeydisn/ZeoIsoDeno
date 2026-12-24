/** The things the page asked to draw, kept by kind. */
import type { SceneChange, SceneItems, SceneMark, SceneMood, SceneSprite } from "@iso-game/protocol/scene.ts";
import type { Moving } from "@iso-game/protocol/sceneMotion.ts";
import type { GroundPictures } from "./groundPictures.ts";
import type { Cell } from "./sheets.ts";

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
  mood: SceneMood = { kind: "mood", night: 0, lights: [] };
  items: SceneItems = { labels: [], at: new Float32Array(0) };
  /** When the items were received: they move on from there. */
  itemsSince = 0;
  private grounds = new Map<string, Parameters<GroundPictures["put"]>[0]>();

  constructor(private ground: GroundPictures) {}

  apply(change: SceneChange, now: number): void {
    for (const id of change.drop ?? []) this.drop(id);
    for (const t of change.put ?? []) {
      const old = this.sprites.get(t.id);
      // a thing may come back as another kind (the deck of a bridge turns sprite, then ground again): the first one goes
      if ((old && t.kind !== "sprite") || (this.grounds.has(t.id) && t.kind !== "ground")) this.drop(t.id);
      if (t.kind === "sprite") {
        this.sprites.set(t.id, { s: t, since: now, fade: old?.fade ?? 1, cell: old?.cell });
      } else if (t.kind === "mark") this.marks.set(t.id, t);
      else {
        const old = this.grounds.get(t.id);
        if (old) this.ground.drop(old);
        this.grounds.set(t.id, t);
        this.ground.put(t);
      }
    }
    if (change.mood) this.mood = change.mood;
    if (change.items) this.items = change.items, this.itemsSince = now;
  }

  private drop(id: string): void {
    this.sprites.delete(id);
    this.marks.delete(id);
    const g = this.grounds.get(id);
    if (g) this.ground.drop(g), this.grounds.delete(id);
  }
}

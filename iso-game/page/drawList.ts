/**
 * What the page wants drawn, sent to the worker as changes only (`SceneChange`): a thing
 * that did not change is not sent again, a thing no longer wanted is dropped.
 *
 *   list.set("zone", [mark, ...]);   // everything of one owner, replaced
 *   const change = list.flush();     // null: nothing changed since the last one
 */
import type { SceneChange, SceneThing } from "@iso-game/protocol/scene.ts";

export class DrawList {
  /** The ids each owner wants. */
  private groups = new Map<string, string[]>();
  private wanted = new Map<string, SceneThing>();
  /** id -> the text of the thing as the worker has it. */
  private sent = new Map<string, string>();
  /** The very object sent: the same one again is not written out to be compared. A thing is replaced, never changed in place. */
  private last = new Map<string, SceneThing>();
  /** The ids set or dropped since the last flush: a town holds thousands of things, few of which move from a step to the next. */
  private touched = new Set<string>();

  /** All the things of one owner ("ghost", "zone", "bld"...): those of the last call that are not here go. */
  set(owner: string, things: SceneThing[]): void {
    for (const id of this.groups.get(owner) ?? []) this.wanted.delete(id), this.touched.add(id);
    for (const thing of things) this.wanted.set(thing.id, thing), this.touched.add(thing.id);
    this.groups.set(owner, things.map((t) => t.id));
  }

  clear(): void {
    for (const id of this.wanted.keys()) this.touched.add(id);
    this.groups.clear();
    this.wanted.clear();
  }

  flush(): SceneChange | null {
    const put: SceneThing[] = [], drop: string[] = [];
    for (const id of this.touched) {
      const thing = this.wanted.get(id);
      if (!thing) {
        this.last.delete(id);
        if (this.sent.delete(id)) drop.push(id);
        continue;
      }
      if (this.last.get(id) === thing) continue;
      this.last.set(id, thing);
      const text = JSON.stringify(thing);
      if (this.sent.get(id) === text) continue;
      this.sent.set(id, text);
      put.push(thing);
    }
    this.touched.clear();
    if (!put.length && !drop.length) return null;
    return { ...(put.length ? { put } : {}), ...(drop.length ? { drop } : {}) };
  }
}

/// <reference lib="dom" />
/** A game apart is put over the page, and taken away; its best scores are kept here, by track. */
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { mountHorde } from "../horde/mod.ts";
import { mountMetro } from "../metro/mod.ts";
import type { Track } from "../meta/progress.ts";
import type { Mount, SideHost, SideId, SideRun } from "./types.ts";

const MOUNTS: Record<SideId, Mount> = { horde: mountHorde, metro: mountMetro };
const keyOf = (id: SideId) => `demo-dungeon:side:${id}`;
export function bestOf(id: SideId, track: Track): number {
  const n = readLocal(keyOf(id))[track];
  return typeof n === "number" ? n : 0;
}
export function playSide(id: SideId, lent: Omit<SideHost, "root" | "best" | "keep" | "url">): SideRun {
  const root = h("div", { class: `side ${id}` });
  document.body.append(root);
  const run = MOUNTS[id]({
    ...lent,
    root,
    best: bestOf(id, lent.track),
    keep: (score) => score > bestOf(id, lent.track) && (writeLocal(keyOf(id), { ...readLocal(keyOf(id)), [lent.track]: score }), true),
    url: (path) => new URL(path, document.baseURI).href,
  });
  return { seen: (on) => run.seen(on), close: () => (run.close(), root.remove()) };
}

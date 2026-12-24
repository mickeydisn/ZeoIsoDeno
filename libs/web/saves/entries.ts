/**
 * The rows of the three tables: what the browser holds (games in progress, autosaves, named saves) and the
 * project's files, each with its server copy and whether both hold the same. Nothing is written.
 */
import { playedTime, saveFacts } from "../../engine/saves/check.ts";
import { contentHash, type Land, type SaveContent, type SaveFacts, type SaveGame, type SaveMeta } from "../../engine/saves/format.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { freeStore } from "../gameUi/freePlay.ts";
import { autoKey } from "../gameUi/saves.ts";
import { readIso1 } from "./browserIso1.ts";
import { iso2Lands, landName, landOfId, readIso2 } from "./browserIso2.ts";
import { SavesClient } from "./client.ts";
import { sameLand } from "./flow.ts";
import { browserContext, type SavesContext } from "./gameSaves.ts";
import { iso1Worlds } from "./idbIso1.ts";

export interface PanelContext extends SavesContext {
  /** The project's files. */
  client: SavesClient;
  /** The worlds of Iso game this browser holds. */
  worlds(): Promise<string[]>;
}

export const panelContext = (): PanelContext => ({ ...browserContext(), client: new SavesClient(), worlds: () => iso1Worlds() });

export type Table = SaveGame | "server";
/** A game in progress, an autosave, a named save of the browser, a file of the project, or only to look at. */
export type Kind = "play" | "auto" | "named" | "file" | "view";
export type Sync = "" | "synced" | "changed";

export interface Entry {
  key: string;
  table: Table;
  game: SaveGame;
  kind: Kind;
  name: string;
  date?: number;
  land?: Land;
  facts?: SaveFacts;
  size?: number;
  /** Game time (s), of Iso game 2. */
  time?: number;
  /** Autosave: its slot. */
  slot?: number;
  /** Fingerprint of the content. */
  hash?: string;
  /** The copy on the server (a file row: itself). */
  file?: SaveMeta;
  /** The named save of the browser (a named row: itself). */
  local?: SaveMeta;
  /** A file row without one: the game or autosave of the browser it goes with. */
  held?: string;
  sync: Sync;
  /** A sentence when it cannot be read. */
  problem?: string;
  /** View-only rows: the words of their detail. */
  notes?: string[];
  content?(): Promise<{ land: Land; content: SaveContent }>;
}

export interface Saves {
  entries: Entry[];
  broken: string[];
  problems: string[];
  /** Why the project's files are not shown. */
  noServer?: string;
}

const kept = (land: Land, content: SaveContent) => () => Promise.resolve({ land, content });

function described(game: SaveGame, land: Land, content: SaveContent): Pick<Entry, "hash" | "size" | "facts" | "problem"> {
  const base = { hash: contentHash(content), size: JSON.stringify(content).length };
  try {
    return { ...base, facts: saveFacts(game, land, content) };
  } catch (e) {
    return { ...base, problem: (e as Error).message };
  }
}

/** The games in progress and the autosaves: they have no name of their own, only a label. */
async function games(c: PanelContext, problems: string[]): Promise<Entry[]> {
  const out: Entry[] = [];
  for (const land of iso2Lands(c.iso2)) {
    const save = readIso2(c.iso2, land);
    if (!save) continue;
    out.push({ key: `play:${save.key}`, table: "iso2", game: "iso2", kind: "play", name: save.name, land, time: save.time, ...described("iso2", land, save.content), sync: "", content: kept(land, save.content) });
  }
  const keys = Array.from({ length: c.iso2.length }, (_, i) => c.iso2.key(i) ?? "");
  for (const key of keys) {
    const found = /^(libre-)?zeoiso-auto-(.+)-(\d+)$/.exec(key);
    if (!found) continue;
    const [, free, id, slot] = found, land = landOfId(id, !!free), store = free ? freeStore(c.iso2) : c.iso2;
    let state: GameState;
    try {
      state = JSON.parse(store.getItem(autoKey(id, Number(slot))) ?? "") as GameState;
    } catch {
      problems.push(`An autosave of ${landName(land)} cannot be read.`);
      continue;
    }
    const content = { save: state as unknown as Record<string, unknown> }, read = described("iso2", land, content);
    out.push({
      key: `auto:${free ? "libre:" : ""}${id}:${slot}`,
      table: "iso2",
      game: "iso2",
      kind: "auto",
      slot: Number(slot),
      name: `${landName(land)} · autosave ${slot}`,
      date: Number(store.getItem(`${autoKey(id, Number(slot))}-date`)) || undefined,
      land,
      time: read.facts ? playedTime(state) : undefined,
      ...read,
      sync: "",
      content: kept(land, content),
    });
  }
  for (const world of await c.worlds()) {
    try {
      const save = await readIso1(c.iso1, world);
      if (!save) continue;
      const stamps = (await c.iso1.rows(world)).chunks.map((x) => x.timestamp);
      out.push({ key: `play:${save.key}`, table: "iso1", game: "iso1", kind: "play", name: save.name, date: stamps.length ? stamps.reduce((a, b) => Math.max(a, b)) : undefined, land: save.land, ...described("iso1", save.land, save.content), sync: "", content: kept(save.land, save.content) });
    } catch (e) {
      problems.push(`Iso game world "${world}" could not be read: ${(e as Error).message}`);
    }
  }
  return out;
}

const fromMeta = (s: SaveMeta) => ({ game: s.game, name: s.name, date: Date.parse(s.updated) || undefined, land: s.land, facts: s.facts, size: s.size, hash: s.hash, time: undefined });

/** The server copy of a browser row, and whether they hold the same. */
export function copyOf(e: Entry, files: SaveMeta[], linked: string | undefined): Pick<Entry, "file" | "sync"> {
  const same = (f: SaveMeta) => f.game === e.game && f.hash === e.hash && sameLand(f.land, e.land!);
  // an autosave slot turns: only the content says whether it is on the server
  const file = (linked && files.find((f) => f.game === e.game && f.id === linked)) || (e.kind === "named" ? undefined : files.find(same));
  return { file, sync: !file ? "" : same(file) ? "synced" : "changed" };
}

const newest = (a: Entry, b: Entry) => Number(b.kind === "play") - Number(a.kind === "play") || (b.date ?? 0) - (a.date ?? 0) || a.name.localeCompare(b.name);

export async function collect(c: PanelContext): Promise<Saves> {
  const problems: string[] = [];
  let files: SaveMeta[] = [], broken: string[] = [], noServer: string | undefined;
  try {
    ({ saves: files, broken } = await c.client.list());
  } catch (e) {
    noServer = (e as Error).message;
  }
  let named: SaveMeta[] = [];
  let notes: Awaited<ReturnType<typeof c.saves.notes>> = {};
  try {
    named = (await c.saves.list()).saves;
    notes = await c.saves.notes();
  } catch (e) {
    problems.push(`The browser refuses storage: ${(e as Error).message}`);
  }
  const browser = await games(c, problems);
  for (const e of browser) {
    // an autosave's label goes with its content
    e.name = notes[labelKey(e)]?.label ?? e.name;
    Object.assign(e, copyOf(e, files, e.kind === "play" ? notes[e.key]?.id : undefined));
  }
  for (const s of named) {
    const e: Entry = { ...fromMeta(s), key: `save:${s.id}`, table: s.game, kind: "named", local: s, sync: "", content: async () => await c.saves.read(s.game, s.id) };
    browser.push(Object.assign(e, copyOf(e, files, s.id)));
  }
  const server = files.map((s): Entry => {
    const local = named.find((n) => n.game === s.game && n.id === s.id);
    const holder = local ? undefined : browser.find((b) => b.file?.id === s.id);
    const sync: Sync = local ? (local.hash === s.hash ? "synced" : "changed") : holder?.sync ?? "";
    return { ...fromMeta(s), key: `file:${s.id}`, table: "server", kind: "file", file: s, local, held: holder?.name, sync, content: async () => await c.client.read(s.game, s.id) };
  });
  return { entries: [...browser.sort(newest), ...server.sort(newest)], broken, problems, noServer };
}

export const labelKey = (e: Entry) => (e.kind === "auto" ? `label:${e.key}:${e.hash}` : e.key);

/** The words of the saves panel. */
import type { SaveGame } from "../../engine/saves/format.ts";
import { landName } from "./browserIso2.ts";
import type { Entry, Kind, Sync, Table } from "./entries.ts";

export const GAMES: Record<SaveGame, { name: string; short: string; url: string }> = {
  iso2: { name: "Iso game 2", short: "Iso 2", url: "/game-iso2/" },
  iso1: { name: "Iso game", short: "Iso", url: "/game-iso/indexIso.html" },
};

export const TABLES: { id: Table; title: string; empty: string }[] = [
  { id: "iso2", title: "Iso game 2", empty: "No game in this browser." },
  { id: "iso1", title: "Worlds of Iso game and the creation mode", empty: "No world in this browser." },
  { id: "server", title: "Saved on server", empty: "Nothing on the server." },
];

export const KINDS: Record<Kind, string> = { play: "Game in progress", auto: "Autosave", named: "Named save", file: "File of the project" };

export const SYNC: Record<Sync, string> = { "": "Not on server", synced: "On server", changed: "Changed since sync" };

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : more}`;

/** The one or two facts of a row. */
export function keyFacts(e: Entry): string {
  const f = e.facts;
  if (e.problem) return "unreadable";
  if (!f) return "";
  return e.game === "iso2" ? `age ${f.age} · day ${f.day}` : many(f.tiles, "tile");
}

export function landText(e: Entry): string {
  const land = e.land;
  if (!land) return "";
  if (land.code) return `${landName(land)}${land.free ? ", free game" : ""}`;
  return land.id === "default" ? "Main world" : `World ${land.id}`;
}

export function factRows(e: Entry): [string, string][] {
  const f = e.facts;
  if (!f) return [];
  if (e.game === "iso1") return [["Changed tiles", f.tiles.toLocaleString("en-GB")], ["Chunks", String(f.chunks)], ["Potions", String(f.potions)]];
  const played = f.minutes < 60 ? `${f.minutes} min` : `${Math.floor(f.minutes / 60)} h ${f.minutes % 60} min`;
  return [["Age", String(f.age)], ["Day", String(f.day)], ["Played", played], ["Buildings", String(f.buildings)], ["Inhabitants", String(f.people)]];
}

export const sizeText = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} kB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

export function dayText(ms: number): string {
  const d = new Date(ms), today = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("en-GB", today ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" });
}

export const whenText = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

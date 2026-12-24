/** The words of the saves panel. */
import type { SaveGame } from "../../engine/saves/format.ts";
import { landName } from "./browserIso2.ts";
import type { Row } from "./rows.ts";

export const GAMES: Record<SaveGame, { name: string; url: string }> = {
  iso2: { name: "Iso game 2", url: "/game-iso2/" },
  iso1: { name: "Iso game", url: "/game-iso/indexIso.html" },
};

export const WHERE = {
  same: { text: "Browser + project", tone: "ok", help: "The browser and the file hold the same." },
  "browser-newer": { text: "Browser is newer", tone: "warn", help: "The game in this browser went on since the file was written." },
  "file-newer": { text: "File is newer", tone: "warn", help: "The file changed elsewhere (Git, another browser). Load takes it." },
  differs: { text: "Browser and file differ", tone: "warn", help: "Both changed. Neither is written over." },
  file: { text: "Project only", tone: "", help: "This browser does not hold this save." },
  browser: { text: "Browser only", tone: "warn", help: "Not in the project yet." },
} as const;

export const KINDS = {
  auto: { text: "Auto", help: "Follows the game while it is played." },
  named: { text: "Named", help: "A snapshot: it only changes when you save under this name again." },
} as const;

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : more}`;

export function factsText({ file, browser }: Row): string {
  const land = file?.land ?? browser!.land;
  const where = land.code
    ? `${landName(land)}${land.free ? ", free game" : ""}`
    : land.id === "default" ? "Main world" : `World ${land.id}`;
  const f = file?.facts;
  if (!f) return where;
  if (file!.game === "iso1") return [where, many(f.tiles, "changed tile"), many(f.chunks, "chunk"), many(f.potions, "potion")].join(" · ");
  const time = f.minutes < 60 ? `${f.minutes} min` : `${Math.floor(f.minutes / 60)} h ${f.minutes % 60} min`;
  return [where, `age ${f.age}`, `day ${f.day}`, `${time} played`, many(f.buildings, "building"), many(f.people, "person", "people")].join(" · ");
}

export function whenText(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

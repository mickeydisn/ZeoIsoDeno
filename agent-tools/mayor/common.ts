/**
 * What several scripts of this folder share: the flags of the command line, the reading of a save, the towns of a round,
 * a mean, a median, a markdown table. Imported by the scripts of agent-tools/mayor/; prints nothing.
 */
import { basename, dirname } from "jsr:@std/path";
import { parse } from "../../libs/engine/game/saves/save.ts";
import type { Checkpoint } from "../../libs/server/play/playthrough.ts";

const RUNS = new URL("./games/runs/", import.meta.url).pathname;

/** The value of `--name=value`. */
export const flag = (name: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
export const positional = () => Deno.args.filter((a) => !a.startsWith("--"));

/** The state in a save file, or in a checkpoint of longGame.ts (`{ save, pos }`). */
export function readState(file: string) {
  const raw = JSON.parse(Deno.readTextFileSync(file));
  return parse(typeof raw.save === "string" ? raw.save : JSON.stringify(raw)).state;
}

export const exists = (path: string) => {
  try {
    return !!Deno.statSync(path);
  } catch {
    return false;
  }
};

/** The town folders of a round, by name. A link to a folder counts: a town taken up again may link to another round. */
export const townFolders = (round: string): string[] =>
  [...Deno.readDirSync(round)].filter((e) => e.isDirectory || (e.isSymlink && exists(`${round}/${e.name}/.`))).map((e) => e.name).sort();

export const mean = (x: number[]) => x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0;
export const median = (x: number[]) => {
  const s = [...x].sort((a, b) => a - b), m = s.length >> 1;
  return !s.length ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const mdTable = (head: string[], rows: (string | number)[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---|").join("")}`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

/** A game at the start of an age: `town`, a folder of goalRound.ts, or else the first town of the newest round that reached it. */
export function atAge(age: number, town = flag("town")): { from: Checkpoint; land: string; town: string } {
  const list = (dir: string) => townFolders(dir).map((n) => `${dir}/${n}`).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  const towns = town ? [town.replace(/\/$/, "")] : list(RUNS.slice(0, -1)).reverse().flatMap(list);
  for (const dir of towns) {
    try {
      const from: Checkpoint = JSON.parse(Deno.readTextFileSync(`${dir}/age${age}.json`));
      const land = JSON.parse(Deno.readTextFileSync(`${dirname(dir)}/cartes.json`))[basename(dir)];
      if (land) return { from, land, town: dir };
    } catch (e) {
      if (!(e instanceof Deno.errors.NotFound)) throw e;
    }
  }
  throw new Error(`no game at age ${age} in ${town ?? RUNS}: play a round first (goalRound.ts), or give --town=<round>/<town>`);
}

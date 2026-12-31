/** What several scripts of this folder share: the flags of the command line, the reading of a save, the towns of the last round. */
import { basename, dirname } from "jsr:@std/path";
import { parse } from "../../libs/engine/game/saves/save.ts";
import type { Checkpoint } from "../../libs/server/play/playthrough.ts";

const RUNS = new URL("../reports/games/runs/", import.meta.url).pathname;

/** The value of `--name=value`. */
export const flag = (name: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
export const positional = () => Deno.args.filter((a) => !a.startsWith("--"));

/** The state in a save file, or in a checkpoint of longGame.ts (`{ save, pos }`). */
export function readState(file: string) {
  const raw = JSON.parse(Deno.readTextFileSync(file));
  return parse(typeof raw.save === "string" ? raw.save : JSON.stringify(raw)).state;
}

/** A game at the start of an age: `town`, a folder of goalRound.ts, or else the first town of the newest round that reached it. */
export function atAge(age: number, town = flag("town")): { from: Checkpoint; land: string; town: string } {
  const list = (dir: string) => [...Deno.readDirSync(dir)].filter((e) => e.isDirectory).map((e) => `${dir}/${e.name}`).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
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

/** What several scripts of this folder share: the flags of the command line and the reading of a save. */
import { parse } from "../../libs/engine/game/saves/save.ts";

/** The value of `--name=value`. */
export const flag = (name: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
export const positional = () => Deno.args.filter((a) => !a.startsWith("--"));

/** The state in a save file, or in a checkpoint of longGame.ts (`{ save, pos }`). */
export function readState(file: string) {
  const raw = JSON.parse(Deno.readTextFileSync(file));
  return parse(typeof raw.save === "string" ? raw.save : JSON.stringify(raw)).state;
}

/**
 * The kept games the pictures are taken in: read only, from the reference games of the mayor (local folder, not in Git).
 * Command: imported by shoot.ts and mayor/outposts/windows.ts. Output: the path of a .json.gz of the wanted age (a temporary copy).
 */
import { join } from "jsr:@std/path@1";
import { ROOT } from "./catalog.ts";

const DIR = "agent-tools/mayor/games/runs/metiers-6cartes-2027-01-02";

/** The folder of the kept games: here, else in the main checkout when this one is a worktree (they are not in Git). */
async function folder(): Promise<string> {
  const here = join(ROOT, DIR);
  if (await Deno.stat(here).then(() => true, () => false)) return here;
  const git = await new Deno.Command("git", { args: ["rev-parse", "--path-format=absolute", "--git-common-dir"], cwd: ROOT }).output();
  return join(new TextDecoder().decode(git.stdout).trim(), "..", DIR);
}
/** The town `name` of the reference games at the start of `age` (2 to 7), packed as the game imports it. */
export async function referenceGame(name: string, age: number): Promise<string> {
  const path = join(await Deno.makeTempDir(), `${name}-age${age}.json.gz`);
  const game = await Deno.open(join(await folder(), name, `age${age}.json`));
  await game.readable.pipeThrough(new CompressionStream("gzip")).pipeTo((await Deno.create(path)).writable);
  return path;
}

export const keptGame = (page: string): Promise<string> => referenceGame("montagne1", page === "a7" ? 7 : 5);

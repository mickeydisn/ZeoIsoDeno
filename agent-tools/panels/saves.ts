/**
 * The kept games the pictures are taken in: read only, from the games of the mayor (local folder, not in Git).
 * Command: imported by shoot.ts. Output: the path of a .json.gz of the wanted age.
 */
import { join } from "jsr:@std/path@1";
import { ROOT } from "./catalog.ts";

const DIR = "agent-tools/maire-equilibre/parties/frozen";
/** Preferred game of each page; any other of the same age does when it is gone. */
const WANTED: Record<string, { age: number; names: string[] }> = {
  a5: { age: 5, names: ["g8-montagne", "g4-montagne"] },
  a7: { age: 7, names: ["g3b-montagne", "g3-vallee"] },
};

const unzip = async (path: string) => new Response((await Deno.open(path)).readable.pipeThrough(new DecompressionStream("gzip"))).json();

export async function keptGame(page: string): Promise<string> {
  const { age, names } = WANTED[page], dir = join(ROOT, DIR);
  for (const n of names) {
    const path = `${dir}/${n}.json.gz`;
    if (await Deno.stat(path).then(() => true, () => false)) return path;
  }
  const others: string[] = [];
  for await (const e of Deno.readDir(dir)) if (e.name.endsWith(".json.gz")) others.push(`${dir}/${e.name}`);
  for (const path of others.sort()) if (JSON.parse((await unzip(path)).save).age === age) return path;
  throw new Error(`aucune partie gardée d'âge ${age} dans ${DIR}`);
}

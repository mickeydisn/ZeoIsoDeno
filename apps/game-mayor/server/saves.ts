/** The saved games of Iso game 2 (iso-saves/iso2) and the test worlds, read only. A name from outside is only ever one of those listed. */
import { parse } from "../../../libs/engine/game/saves/save.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import type { Checkpoint } from "../../../libs/server/play/playthrough.ts";
import { readWorld, WORLD_PREFIX } from "../../../libs/server/play/testWorlds.ts";

export const ROOT = decodeURIComponent(new URL("../../../", import.meta.url).pathname);
const DIR = `${ROOT}iso-saves/iso2`;

export interface SaveRow {
  file: string;
  name: string;
  age: number;
  day: number;
  people: number;
  buildings: number;
  kilobytes: number;
}

export interface ReadSave {
  file: string;
  name: string;
  land: string;
  state: GameState;
  repairs: string[];
  text: string;
}

async function files(): Promise<string[]> {
  const out: string[] = [];
  try {
    for await (const e of Deno.readDir(DIR)) if (e.isFile && /^[a-z0-9-]+\.json$/.test(e.name)) out.push(e.name);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return out.sort();
}

export async function listSaves(): Promise<SaveRow[]> {
  const rows: SaveRow[] = [];
  for (const file of await files()) {
    try {
      const text = await Deno.readTextFile(`${DIR}/${file}`), f = JSON.parse(text).facts ?? {}, name = JSON.parse(text).name;
      rows.push({ file, name: name ?? file, age: f.age ?? 0, day: f.day ?? 0, people: f.people ?? 0, buildings: f.buildings ?? 0, kilobytes: Math.round(text.length / 1000) });
    } catch {
      rows.push({ file, name: `${file} (illisible)`, age: 0, day: 0, people: 0, buildings: 0, kilobytes: 0 });
    }
  }
  return rows;
}

export async function readSaveFile(file: string): Promise<ReadSave> {
  if (file.startsWith(WORLD_PREFIX)) {
    const w = await readWorld(file.slice(WORLD_PREFIX.length)), got = parse(w.text);
    if (!got.state) throw new Error(`partie illisible : ${got.problems.join(", ")}`);
    return { file, name: w.name, land: w.land, state: got.state, repairs: got.problems, text: w.text };
  }
  if (!(await files()).includes(file)) throw new Error(`partie inconnue : ${file}`);
  const save = JSON.parse(await Deno.readTextFile(`${DIR}/${file}`)), text = JSON.stringify(save.content?.save), got = parse(text);
  if (!got.state) throw new Error(`partie illisible : ${got.problems.join(", ")}`);
  return { file, name: save.name ?? file, land: String(save.land?.code ?? ""), state: got.state, repairs: got.problems, text };
}

/** The game as the robot takes it up: the player where the save left him, else at the totem. */
export function checkpointFrom(save: ReadSave): Checkpoint {
  const totem = save.state.placed.find((q) => q.build === "totem");
  return { save: save.text, pos: save.state.player ?? (totem ? { x: totem.x, y: totem.y } : { x: 0, y: 0 }) };
}

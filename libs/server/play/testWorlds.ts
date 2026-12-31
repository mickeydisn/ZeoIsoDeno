/**
 * The test worlds: the games the mayor played in the test rounds, agent-tools/maire-equilibre/parties/runs/<round>/<land>/.
 * Read only (a round may be writing them). One listing and one reading, for "Parties et maire" and the World tool.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { clockOf } from "../../engine/game/day/clock.ts";
import { fail } from "../files.ts";
import { playRules } from "./playRules.ts";

export const WORLD_PREFIX = "monde:";
const RUNS = decodeURIComponent(new URL("../../../agent-tools/maire-equilibre/parties/runs", import.meta.url).pathname);
/** A save does not keep its land code: a round says it in <round>/cartes.json ({land: code}); this table is for the rounds without it. */
const LANDS: Record<string, string> = { vallee: "V-E9YTBN4U", montagne: "M-A9HSJVBS", mer: "B-7KMPR4TWX" };
const MAP = "bois-vallee";
const MOMENT = /^(dernier|fin|jour-\d+|age\d+)$/;
const ID = /^[a-z0-9_-]+\/[a-z0-9_-]+\/(dernier|fin|jour-\d+|age\d+)$/;

export interface WorldRow {
  /** <round>/<land>/<moment> */
  id: string;
  age: number;
  day: number;
  people: number;
  /** When the file was written (ms). */
  date: number;
  kilobytes: number;
}

export interface LandWorlds {
  round: string;
  commit: string;
  land: string;
  /** Null: the latest file cannot be read (it is being written). */
  latest: WorldRow | null;
  /** All the moments kept, the latest first. */
  moments: { id: string; label: string }[];
}

export const momentLabel = (m: string): string =>
  m === "dernier" ? "dernier état" : m === "fin" ? "fin" : m.startsWith("jour-") ? `jour ${m.slice(5)}` : `début de l'âge ${m.slice(3)}`;

async function dirs(path: string): Promise<string[]> {
  const out: string[] = [];
  try {
    for await (const e of Deno.readDir(path)) if (e.isDirectory && /^[a-z0-9_-]+$/.test(e.name)) out.push(e.name);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return out.sort();
}

/** The land code of a land of a round, "" if unknown. */
async function landCode(root: string, round: string, land: string): Promise<string> {
  const said = await Deno.readTextFile(`${root}/${round}/cartes.json`).then((t) => JSON.parse(t), () => null);
  return said?.[land] ?? LANDS[land] ?? "";
}

const exists = (path: string) => Deno.stat(path).then(() => true, () => false);

const cache = new Map<string, { at: number; row: WorldRow }>();

async function rowOf(path: string, id: string, stat: Deno.FileInfo): Promise<WorldRow | null> {
  const date = stat.mtime?.getTime() ?? 0, known = cache.get(path);
  if (known?.at === date) return known.row;
  try {
    const s = JSON.parse(JSON.parse(await Deno.readTextFile(path)).save), settings = (await playRules()).settings;
    const row = { id, age: s.age, day: clockOf(s.time, settings, s.clockStart).day + 1, people: s.citizens.length, date, kilobytes: Math.round(stat.size / 1000) };
    cache.set(path, { at: date, row });
    return row;
  } catch {
    return null;
  }
}

async function landWorlds(root: string, round: string, land: string, commit: string): Promise<LandWorlds | null> {
  const found: { moment: string; stat: Deno.FileInfo }[] = [];
  for await (const e of Deno.readDir(`${root}/${round}/${land}`)) {
    const moment = e.name.replace(/\.json$/, "");
    if (!e.isFile || moment === e.name || !MOMENT.test(moment)) continue;
    found.push({ moment, stat: await Deno.stat(`${root}/${round}/${land}/${e.name}`) });
  }
  if (!found.length) return null;
  const time = (f: typeof found[number]) => f.moment === "fin" ? Infinity : f.stat.mtime?.getTime() ?? 0;
  found.sort((a, b) => time(b) - time(a));
  const id = (m: string) => `${round}/${land}/${m}`, first = found[0];
  return {
    round, commit, land,
    latest: await rowOf(`${root}/${id(first.moment)}.json`, id(first.moment), first.stat),
    moments: found.map((f) => ({ id: id(f.moment), label: momentLabel(f.moment) })),
  };
}

/** The lands of each round, the latest round first. A folder with a run.json is a test of the app, not a round. */
export async function listWorlds(root = RUNS): Promise<LandWorlds[]> {
  const rounds: LandWorlds[][] = [];
  for (const round of await dirs(root)) {
    if (await exists(`${root}/${round}/run.json`)) continue;
    const commit = (await Deno.readTextFile(`${root}/${round}/commit.txt`).catch(() => "")).trim().slice(0, 9);
    const lands: LandWorlds[] = [];
    for (const land of await dirs(`${root}/${round}`)) {
      const one = await landWorlds(root, round, land, commit);
      if (one) lands.push(one);
    }
    if (lands.length) rounds.push(lands);
  }
  const newest = (lands: LandWorlds[]) => Math.max(...lands.map((l) => l.latest?.date ?? 0));
  return rounds.sort((a, b) => newest(b) - newest(a)).flat();
}

/** One save of a test world. `text`: a copy of the game, its world named after its land so that the maps are right. */
export async function readWorld(id: string, root = RUNS): Promise<{ id: string; name: string; land: string; text: string }> {
  const unknown = new Error(`monde de test inconnu : ${id}`);
  if (!ID.test(id)) throw unknown;
  const [round, land, moment] = id.split("/");
  const path = await Deno.realPath(`${root}/${id}.json`).catch(() => null);
  if (!path?.startsWith(`${await Deno.realPath(root)}/`)) throw unknown;
  let state;
  try {
    state = JSON.parse(JSON.parse(await Deno.readTextFile(path)).save);
  } catch {
    throw new Error(`monde de test illisible (peut-être en cours d'écriture) : ${id}`);
  }
  const code = await landCode(root, round, land);
  if (code) state.world = { ...state.world, id: `${MAP}-${code}` };
  return { id, name: `${land}, ${momentLabel(moment)} (${round})`, land: code, text: JSON.stringify(state) };
}

/** GET <base> (the listing) and <base>/save?id= (one game). */
export function worldRoutes(router: Router, base: string): void {
  const answer = (work: (id: string) => Promise<unknown>) => async (ctx: Context) => {
    try {
      ctx.response.body = await work(ctx.request.url.searchParams.get("id") ?? "") as Record<string, unknown>;
    } catch (e) {
      fail(ctx, 400, (e as Error).message);
    }
  };
  router.get(base, answer(() => listWorlds()));
  router.get(`${base}/save`, answer((id) => readWorld(id)));
}

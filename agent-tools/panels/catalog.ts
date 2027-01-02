/**
 * The hand-written catalog of the panels (catalog/*.json): the only part of the audit written by hand.
 * Command: imported by run.ts. Output: the families, their panels and the descriptions of the tabs.
 */
import { fromFileUrl } from "jsr:@std/path@1";

export const ROOT = fromFileUrl(new URL("../../", import.meta.url));
export const HERE = fromFileUrl(new URL("./", import.meta.url));
/** Where the page of the audit and its pictures go (the notebook). */
export const OUT = fromFileUrl(new URL("../notebook/panels/", import.meta.url));
/** A catalog: its folder, the order of its families, the short names of folders used in it, what it may never name. */
export interface Catalog {
  dir: string;
  order: string[];
  alias: Record<string, string>;
  refuse?: RegExp;
}
/** The dungeon games are not panels of the game: they have their own audit (../dungeon/audit/). */
export const DUNGEON = /^apps\/demo-dungeon\//;
const GAME: Catalog = {
  dir: `${HERE}catalog`,
  order: ["hud", "mayor", "strips", "buildings", "windows", "menus", "create"],
  alias: { "U/": "apps/game-iso2/web/js/ui/", "G/": "libs/web/gameUi/" },
  refuse: DUNGEON,
};

export interface Shot {
  /** Which page: title, title2 (a game exists), a5, a7 (kept games), a7-loupe (its own page: the camera has not moved), a7-tel (phone, 844 x 390), a7-maire and a7-fin (their own pages: the end screen of the simulated launch stays over all that comes after), create. */
  save: string;
  /** Scripts run in the page, after a reset. */
  do: string[];
  /** What is photographed and checked. */
  sel: string;
  /** Selector of the tabs: one picture each. */
  tabs?: string;
  /** Taken after the others of its page. */
  last?: boolean;
}
export interface Panel {
  id: string;
  name: string;
  use: string;
  files: string[];
  how: string;
  age: string;
  covers: string[];
  shot?: Shot;
  /** Why there is no picture. */
  why?: string;
  family: string;
}

export async function readCatalog(of: Catalog = GAME): Promise<{ panels: Panel[]; tabs: Record<string, string> }> {
  const panels: Panel[] = [], names: string[] = [];
  for await (const e of Deno.readDir(of.dir)) if (e.name.endsWith(".json") && e.name !== "tabs.json") names.push(e.name);
  const rank = (n: string) => (of.order.indexOf(n.slice(0, -5)) + 100) % 100;
  for (const name of names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))) {
    const file = JSON.parse(await Deno.readTextFile(`${of.dir}/${name}`));
    for (const p of file.panels) {
      const files = (p.files as string[]).map((f) => of.alias[f.slice(0, 2)] ? of.alias[f.slice(0, 2)] + f.slice(2) : f);
      const refused = files.find((f) => of.refuse?.test(f));
      if (refused) throw new Error(`catalog ${name}, ${p.id}: ${refused} belongs to the audit of the dungeon games (agent-tools/dungeon/audit/)`);
      panels.push({ ...p, files, family: file.family });
    }
  }
  const twice = panels.filter((p, i) => panels.findIndex((q) => q.id === p.id) !== i);
  if (twice.length) throw new Error(`catalog: id used twice: ${twice.map((p) => p.id).join(", ")}`);
  return { panels, tabs: JSON.parse(await Deno.readTextFile(`${of.dir}/tabs.json`)) };
}

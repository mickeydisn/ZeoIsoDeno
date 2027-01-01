/**
 * Reads the code of the interface: files, lines, imports, kit pieces, styles, tests; then what belongs to each panel.
 * Command: imported by run.ts. Output: a `Code` map and, for each panel, its files.
 */
import { dirname, join, normalize } from "jsr:@std/path@1";
import { DUNGEON, type Panel, ROOT } from "./catalog.ts";

/** What is read: scripts, styles, tests; `skip`: never read, whatever the folders say. */
export interface Scope {
  ui: string[];
  css: string[];
  tests: string[];
  skip?: RegExp;
}
export const UI_ROOTS = ["libs/web/gameUi", "apps/game-iso2/web/js"];
const GAME: Scope = { ui: UI_ROOTS, css: ["libs/web/gameUi", "apps/game-iso2/web/styles"], tests: ["apps/game-iso2/tests", "libs/web/gameUi/tests"], skip: DUNGEON };
/** Files that put all the screen together: what they import is not theirs. */
const ASSEMBLY = /\/(isoHud|main|menus)\.ts$/;
/** Not panels: sound, workers of the drawing. */
export const APART = /\/(sound|tests|_archive)\//;
export const KIT = "libs/web/gameUi/kit/";

export interface Source {
  path: string;
  text: string;
  lines: number;
  imports: string[];
  /** Names taken from the kit. */
  kit: string[];
}
export interface Code {
  ui: Map<string, Source>;
  css: Map<string, string>;
  tests: Source[];
}
export interface PanelCode {
  files: string[];
  /** Imported by this panel only, beyond the files of the catalog. */
  own: string[];
  lines: number;
  kit: string[];
  styles: string[];
  tests: string[];
}

async function walk(dir: string, end: RegExp, out: string[] = []): Promise<string[]> {
  for await (const e of Deno.readDir(join(ROOT, dir))) {
    if (e.isDirectory) await walk(`${dir}/${e.name}`, end, out);
    else if (end.test(e.name)) out.push(`${dir}/${e.name}`);
  }
  return out;
}

async function source(path: string): Promise<Source> {
  const text = await Deno.readTextFile(join(ROOT, path)), imports: string[] = [], kit: string[] = [];
  for (const m of text.matchAll(/(?:import|export)\s+(?:type\s+)?([^;'"]*?)\s*(?:from\s+)?["'](\.[^"']+)["']/g)) {
    const to = normalize(join(dirname(path), m[2]));
    imports.push(to);
    if (to.startsWith(KIT)) kit.push(...(m[1].match(/\{([^}]*)\}/)?.[1].split(",").map((n) => n.replace(/\btype\s+/, "").trim()).filter(Boolean) ?? []));
  }
  return { path, text, lines: text.split("\n").length - 1, imports, kit };
}

export async function readCode(of: Scope = GAME): Promise<Code> {
  const ui = new Map<string, Source>(), css = new Map<string, string>(), tests: Source[] = [];
  const files = async (dir: string, end: RegExp) => (await walk(dir, end)).filter((f) => !of.skip?.test(f));
  for (const dir of of.ui) for (const f of await files(dir, /\.ts$/)) if (!/\/(tests|_archive)\//.test(f)) ui.set(f, await source(f));
  for (const dir of of.css) for (const f of await files(dir, /\.css$/)) css.set(f, await Deno.readTextFile(join(ROOT, f)));
  for (const dir of of.tests) for (const f of await files(dir, /_test\.ts$/)) tests.push(await source(f));
  return { ui, css, tests };
}

/** The files of each panel: those of the catalog, and those only it imports. */
export function panelCode(code: Code, panels: Panel[], assembly = ASSEMBLY): Map<string, PanelCode> {
  const claimed = new Map<string, Set<string>>(), users = new Map<string, Set<string>>();
  for (const p of panels) for (const f of p.files) claimed.set(f, (claimed.get(f) ?? new Set()).add(p.id));
  for (const s of code.ui.values()) for (const to of s.imports) users.set(to, (users.get(to) ?? new Set()).add(s.path));
  const out = new Map<string, PanelCode>();
  for (const p of panels) {
    const mine = new Set(p.files.filter((f) => code.ui.has(f))), own: string[] = [];
    for (let grew = true; grew;) {
      grew = false;
      for (const f of [...mine]) {
        if (assembly.test(f)) continue;
        for (const to of code.ui.get(f)!.imports) {
          if (mine.has(to) || !code.ui.has(to) || claimed.has(to) || to.startsWith(KIT) || APART.test(to)) continue;
          if (![...users.get(to)!].every((u) => mine.has(u))) continue;
          mine.add(to), own.push(to), grew = true;
        }
      }
    }
    const sources = [...mine].map((f) => code.ui.get(f)!);
    const classes = new Set(sources.flatMap((s) => [...s.text.matchAll(/class(?:Name)?: ?"([^"$]+)"/g)].flatMap((m) => m[1].split(" "))).filter((c) => c && !/^(ui|ui-.*|on|ok|bad|gold|dim)$/.test(c)));
    const styles = [...code.css].filter(([, text]) => [...classes].some((c) => new RegExp(`\\.${c.replace(/[^\w-]/g, "")}(?![\\w-])`).test(text))).map(([f]) => f);
    const tests = code.tests.filter((t) => t.imports.some((i) => mine.has(i))).map((t) => t.path);
    out.set(p.id, { files: [...mine], own, lines: sources.reduce((n, s) => n + s.lines, 0), kit: [...new Set(sources.flatMap((s) => s.kit))].sort(), styles, tests });
  }
  return out;
}

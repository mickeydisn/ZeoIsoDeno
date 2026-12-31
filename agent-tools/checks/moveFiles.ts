/**
 * Moves source files and rewrites every path that names them, and the relative paths of the moved files.
 *   moveFiles.ts [--dry] <map.json>...    map: { "old/path.ts": "new/path.ts" }, from the root of the repo;
 *   "old/folder/": "new/folder/" moves a folder as it is, its files not read (local data)
 * Only the path inside a line changes. Refuses if a source is missing or a target exists.
 */
const ROOT = decodeURIComponent(new URL("../../", import.meta.url).pathname);
const SKIP = new Set([".git", ".claude", "node_modules", "img", "iso-saves", "asset-composer", "world_data", "__archive__", "_archive", "parties", "picture-archive", "out"]);
const ALIASES = [["@iso-game/", "iso-game/"], ["@iso-engine/", "libs/engine/"]];

const dry = Deno.args.includes("--dry");
const moves = new Map<string, string>(), whole = new Map<string, string>();
for (const file of Deno.args.filter((a) => a !== "--dry")) {
  for (const [from, to] of Object.entries(JSON.parse(Deno.readTextFileSync(file)) as Record<string, string>)) {
    if (from.endsWith("/")) {
      whole.set(from.slice(0, -1), to.slice(0, -1));
      continue;
    }
    if (moves.has(from)) throw new Error(`moved twice: ${from}`);
    moves.set(from, to);
  }
}

const files = new Set<string>(), dirs = new Set<string>([""]);
function walk(dir: string) {
  for (const e of Deno.readDirSync(ROOT + dir)) {
    const p = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory) {
      if (!SKIP.has(e.name)) (dirs.add(p), walk(p));
    } else if (e.isFile) files.add(p);
  }
}
walk("");

const targets = new Set<string>();
for (const [from, to] of moves) {
  if (!files.has(from)) throw new Error(`no such file: ${from}`);
  if (files.has(to) || targets.has(to)) throw new Error(`target exists: ${to}`);
  targets.add(to);
}

function norm(p: string): string {
  const out: string[] = [];
  for (const s of p.split("/")) {
    if (s === ".." && out.length && out.at(-1) !== "..") out.pop();
    else if (s !== "." && s !== "") out.push(s);
  }
  return out.join("/");
}
const dirOf = (p: string) => p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
function relative(fromDir: string, to: string): string {
  const a = fromDir ? fromDir.split("/") : [], b = to.split("/");
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  const up = a.length - i;
  return (up ? "../".repeat(up) : "./") + b.slice(i).join("/");
}

/** The new writing of one path found in `file`, or the path itself. */
function rewrite(path: string, file: string): string {
  const here = dirOf(file), there = dirOf(moves.get(file) ?? file), slash = path.endsWith("/") ? "/" : "";
  if (path.startsWith("./") || path.startsWith("../")) {
    const target = norm(`${here}/${path}`);
    if (!files.has(target) && !(dirs.has(target) && moves.has(file))) return path;
    const to = moves.get(target) ?? target;
    if (to === target && here === there) return path;
    return relative(there, to) + slash;
  }
  for (const [alias, real] of ALIASES) {
    if (!path.startsWith(alias)) continue;
    const to = moves.get(norm(real + path.slice(alias.length)));
    return to ? alias + to.slice(real.length) : path;
  }
  const lead = path.startsWith("/") ? "/" : "", bare = path.slice(lead.length);
  if (!bare.includes("/")) return path;
  // from the root of the repo, else from a folder above the file (how comments name a neighbour)
  const bases = [""];
  for (let d = here; d; d = dirOf(d)) bases.push(d);
  for (const base of bases) {
    const target = norm(`${base}/${bare}`);
    if (!files.has(target)) continue;
    const to = moves.get(target);
    if (!to) return path;
    return lead + (base && to.startsWith(base + "/") ? to.slice(base.length + 1) : to);
  }
  return path;
}

/** Folders whose files all move together: old folder -> new folder. */
const movedDirs = new Map<string, string>();
for (const dir of dirs) {
  const inside = [...files].filter((f) => dir && f.startsWith(dir + "/"));
  if (!inside.some((f) => moves.has(f))) continue;
  const news = new Set(inside.map((f) => {
    const to = moves.get(f) ?? f, tail = f.slice(dir.length);
    return to.endsWith(tail) ? to.slice(0, -tail.length) : "";
  }));
  const [to] = news;
  if (news.size === 1 && to && to !== dir) movedDirs.set(dir, to);
}
function movedDir(path: string): string | undefined {
  for (const [from, to] of whole) if (path === from || path.startsWith(from + "/")) return to + path.slice(from.length);
  return movedDirs.get(path);
}

/** The new writing of one folder found in `file`, or the folder itself. */
function rewriteDir(path: string, file: string): string {
  const here = dirOf(file), there = dirOf(moves.get(file) ?? file), slash = path.endsWith("/") ? "/" : "";
  if (!path.startsWith(".")) {
    const to = movedDir(norm(path));
    return to ? to + slash : path;
  }
  const target = norm(`${here}/${path}`);
  const to = movedDir(target) ?? target;
  if (to === target && !dirs.has(target)) return path;
  if (to === target && here === there) return path;
  return relative(there, to) + (to ? slash : "");
}

const FILE = String.raw`(?:\.{1,2}\/|@iso-(?:engine|game)\/|\/)?[\w.-]+(?:\/[\w.-]+)*\.(?:tsx|ts|js|mjs|json|md|html|css|py|sh|png|webp)(?![\w-]|\.\w)`;
const DIR = String.raw`(?:\.{1,2}\/)+(?:[\w-][\w.-]*\/)*(?:[\w-]+(?![\w.\/-])|(?![\w.$-]))|(?:\.{1,2}\/)+(?:[\w-][\w.-]*\/)*(?=\$)|agent-tools(?:\/[\w.-]*\w)+\/?`;
const PATHS = new RegExp(String.raw`(?<![\w@.\/-])(?:(?<file>${FILE})|(?<dir>${DIR}))`, "g");
const reads = (p: string) => /\.(ts|tsx|js|mjs|html|py|sh|yml)$/.test(p) || /(^|\/)(deno|plan)\.json$/.test(p) || p === ".gitignore" || (p.endsWith(".md") && p !== "CLAUDE.md");

/** `${FOLDER}/x.ts`, FOLDER being a constant of the same file that holds a path from the root. */
function inConstants(text: string, sub: (path: string) => string): string {
  const folders = new Map([...text.matchAll(/const (\w+) = ["']([\w./-]+)["']/g)].map((m) => [m[1], m[2]]));
  return text.replace(/\$\{(\w+)\}\/([\w./-]+\.\w+)/g, (found, name: string, rest: string) => {
    const folder = folders.get(name);
    if (!folder) return found;
    const to = sub(`${folder}/${rest}`);
    return to.startsWith(folder + "/") ? `\${${name}}/${to.slice(folder.length + 1)}` : to;
  });
}

const changed = new Map<string, string>();
let edits = 0;
for (const file of files) {
  if (!reads(file)) continue;
  const text = Deno.readTextFileSync(ROOT + file);
  const sub = (found: string, name?: string, _dir?: string, at = 0) => {
    // "./" alone is a folder only in new URL(): elsewhere it is a piece of text
    if (/^[./]+$/.test(found) && !/new URL\(["'`]$/.test(text.slice(0, at))) return found;
    // after `${FOLDER}`, only a path from the root is known
    if (text[at - 1] === "}" && !files.has(found) && !found.startsWith("agent-tools/")) return found;
    const out = name === undefined ? rewriteDir(found, file) : rewrite(found, file);
    if (out !== found) edits++;
    return out;
  };
  const next = inConstants(text, (p) => sub(p, p)).replace(PATHS, sub);
  if (next !== text) changed.set(file, next);
}

console.log(`${moves.size} files to move, ${edits} paths to rewrite in ${changed.size} files`);
if (dry) {
  for (const file of changed.keys()) if (!moves.has(file)) console.log(`  rewrite ${file}`);
  Deno.exit(0);
}
for (const [from, to] of moves) {
  Deno.mkdirSync(ROOT + dirOf(to), { recursive: true });
  Deno.renameSync(ROOT + from, ROOT + to);
}
for (const [file, text] of changed) Deno.writeTextFileSync(ROOT + (moves.get(file) ?? file), text);
for (const [from, to] of whole) {
  Deno.mkdirSync(ROOT + dirOf(to), { recursive: true });
  Deno.renameSync(ROOT + from, ROOT + to);
}
// folders left empty by the moves
const emptied = [...new Set([...moves.keys()].map(dirOf))].sort((a, b) => b.length - a.length);
for (const dir of emptied) if ([...Deno.readDirSync(ROOT + dir)].length === 0) Deno.removeSync(ROOT + dir);

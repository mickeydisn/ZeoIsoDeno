/**
 * What changed in libs/ and iso-game/ since the module docs were last refreshed.
 *
 *   deno run --allow-read apps/home/.agent/doc/docChanges.ts           -> the report
 *   deno run --allow-read --allow-write apps/home/.agent/doc/docChanges.ts --stamp
 *                                                                      -> marks the docs up to date
 *
 * The stamp (last-refresh.json, next to this file) keeps a hash of every file
 * of the indexed roots at the last refresh, so the report is exact with or
 * without git commits. Changes are grouped by the module of
 * apps/home/web/docs/catalog.ts that owns them ("(no module)" = a new folder
 * to add to the catalog).
 */
import { DOC_GROUPS } from "../../web/docs/catalog.ts";
import { INDEXED_ROOTS } from "../../moduleIndex.ts";

const HERE = new URL("./", import.meta.url);
const ROOT = new URL("../../../../", import.meta.url);
const STAMP = new URL("last-refresh.json", HERE);
const SKIPPED_DIRS = new Set(["__archive__", "node_modules", ".git"]);

interface Stamp {
  date: string;
  files: Record<string, string>;
}

async function sha1(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashTree(rel: string, out: Record<string, string>): Promise<void> {
  for await (const entry of Deno.readDir(new URL(`${rel}/`, ROOT))) {
    const path = `${rel}/${entry.name}`;
    if (entry.isDirectory && !SKIPPED_DIRS.has(entry.name)) await hashTree(path, out);
    else if (entry.isFile) out[path] = await sha1(await Deno.readFile(new URL(path, ROOT)));
  }
}

async function currentHashes(): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const root of INDEXED_ROOTS) await hashTree(root, files);
  return files;
}

async function readStamp(): Promise<Stamp | null> {
  try {
    return JSON.parse(await Deno.readTextFile(STAMP));
  } catch {
    return null;
  }
}

const modules = DOC_GROUPS.flatMap((g) => g.modules);
function moduleOf(file: string): string {
  let best = "";
  for (const m of modules) {
    if (file.startsWith(`${m.path}/`) && m.path.length > best.length) best = m.path;
  }
  return best || "(no module)";
}

const now = await currentHashes();

if (Deno.args.includes("--stamp")) {
  const sorted = Object.fromEntries(Object.entries(now).sort(([a], [b]) => a.localeCompare(b)));
  const stamp: Stamp = { date: new Date().toISOString(), files: sorted };
  await Deno.writeTextFile(STAMP, JSON.stringify(stamp, null, 1) + "\n");
  console.log(`Stamped ${Object.keys(sorted).length} files at ${stamp.date}.`);
  Deno.exit(0);
}

const stamp = await readStamp();
if (!stamp) {
  console.log("No stamp yet (last-refresh.json): review the whole catalog, then run with --stamp.");
  Deno.exit(0);
}

const changes = new Map<string, string[]>();
const add = (file: string, kind: string) => {
  const mod = moduleOf(file);
  changes.set(mod, [...(changes.get(mod) ?? []), `${kind} ${file}`]);
};
for (const [file, hash] of Object.entries(now)) {
  if (!(file in stamp.files)) add(file, "A");
  else if (stamp.files[file] !== hash) add(file, "M");
}
for (const file of Object.keys(stamp.files)) if (!(file in now)) add(file, "D");

console.log(`Last refresh: ${stamp.date}`);
if (!changes.size) {
  console.log("No change in libs/ or iso-game/: the docs are up to date.");
} else {
  const total = [...changes.values()].reduce((n, l) => n + l.length, 0);
  console.log(`${total} changed file(s) in ${changes.size} module(s). A added, M modified, D deleted.\n`);
  for (const [mod, lines] of [...changes].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`## ${mod}`);
    for (const line of lines.sort()) console.log(`  ${line}`);
  }
}

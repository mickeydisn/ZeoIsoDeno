/**
 * Source index of the shared modules, for the docs page (apps/home/web/docs.html).
 *
 * Walks `libs/` and `iso-game/` and returns, per folder, every `.ts` file with
 * the first paragraph of its header comment and its exported names. Nothing is
 * written by hand: the index follows the code. The hand-written feature list
 * is `web/docs/catalog.ts`.
 *
 *   GET /home/api/modules            -> ModuleIndex (JSON)
 *   deno run --allow-read apps/home/moduleIndex.ts   -> prints it as text
 */
/** The roots the docs page covers, relative to the repo root. */
export const INDEXED_ROOTS = ["libs", "iso-game"] as const;

// Same as pathFrom() of libs/server/webApp.ts, without pulling esbuild and oak in.
const REPO_ROOT = decodeURIComponent(new URL("../..", import.meta.url).pathname)
  .replace(/^\/([A-Za-z]:)/, "$1");
const SKIPPED_DIRS = new Set(["__archive__", "node_modules", ".agent", ".git"]);

export interface SourceFile {
  /** File name, without the folder. */
  name: string;
  lines: number;
  /** First paragraph of the header comment, "" when there is none. */
  doc: string;
  exports: string[];
  test: boolean;
}

export interface SourceFolder {
  /** Repo-relative path with forward slashes, e.g. "libs/engine/map". */
  path: string;
  files: SourceFile[];
}

export interface ModuleIndex {
  roots: readonly string[];
  folders: SourceFolder[];
}

const EXPORT_RE =
  /^export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?|const|let|class|interface|type|enum)\s+([A-Za-z0-9_$]+)/gm;

/** First paragraph of the first JSDoc block, if it comes before any code. */
export function headerDoc(src: string): string {
  const body = src.replace(/^\uFEFF?(?:\/\/\/.*\r?\n|\s)*/, "");
  if (!body.startsWith("/**")) return "";
  const end = body.indexOf("*/");
  if (end < 0) return "";
  const lines = body.slice(3, end).split(/\r?\n/).map((l) =>
    l.replace(/^\s*\*\s?/, "").trimEnd()
  );
  const para: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      if (para.length) break;
      continue;
    }
    para.push(line.trim());
  }
  return para.join(" ");
}

export function exportedNames(src: string): string[] {
  return [...new Set([...src.matchAll(EXPORT_RE)].map((m) => m[1]))];
}

async function walk(dir: string, rel: string, out: SourceFolder[]): Promise<void> {
  const files: SourceFile[] = [];
  const subdirs: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    if (entry.isDirectory && !SKIPPED_DIRS.has(entry.name)) subdirs.push(entry.name);
    else if (entry.isFile && entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) {
      const src = await Deno.readTextFile(`${dir}/${entry.name}`);
      files.push({
        name: entry.name,
        lines: src.split("\n").length,
        doc: headerDoc(src),
        exports: exportedNames(src),
        test: entry.name.endsWith("_test.ts") || rel.split("/").includes("tests"),
      });
    }
  }
  if (files.length) {
    files.sort((a, b) => a.name.localeCompare(b.name));
    out.push({ path: rel, files });
  }
  for (const name of subdirs.sort()) await walk(`${dir}/${name}`, `${rel}/${name}`, out);
}

/** Reads the source tree now (a few hundred small files: fast enough per request). */
export async function buildModuleIndex(): Promise<ModuleIndex> {
  const folders: SourceFolder[] = [];
  for (const root of INDEXED_ROOTS) await walk(`${REPO_ROOT}/${root}`, root, folders);
  return { roots: INDEXED_ROOTS, folders };
}

if (import.meta.main) {
  const index = await buildModuleIndex();
  for (const folder of index.folders) {
    console.log(`\n## ${folder.path}`);
    for (const f of folder.files) {
      if (f.test) continue;
      console.log(`- ${f.name} (${f.lines}) ${f.doc.slice(0, 160)} [${f.exports.slice(0, 10).join(", ")}]`);
    }
  }
}

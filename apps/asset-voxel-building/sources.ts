/** Which source file draws each recipe: read from the kits themselves, so it follows them when they move. */
const KITS = "libs/engine/generator/voxelBuilding/kits";
const ROOT = new URL("../../", import.meta.url);
/** Archetypes whose file is not named after them. */
const FILES: Record<string, string> = { vehicle: "vehicles" };

async function* kitFiles(dir: URL, under = ""): AsyncGenerator<string> {
  for await (const e of Deno.readDir(new URL(under, dir))) {
    if (e.isDirectory) {
      if (!/trades|huts/i.test(e.name)) yield* kitFiles(dir, `${under}${e.name}/`);
    } else if (e.name.endsWith(".ts")) yield under + e.name;
  }
}

/** "piece:<name>" -> the kit file that writes this piece; "<archetype>" -> the archetype's file. */
export async function recipeSources(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const dir = new URL(`${KITS}/`, ROOT);
  const names: string[] = [];
  for await (const path of kitFiles(dir)) names.push(path);
  const stem = (path: string) => path.slice(path.lastIndexOf("/") + 1, -3);
  for (const name of names.sort((a, b) => stem(a).localeCompare(stem(b)))) {
    out[stem(name)] = `${KITS}/${name}`;
    const text = await Deno.readTextFile(new URL(name, dir));
    // a piece is a key of a record of drawings: `  cordier: (p) => ...` or `  cordier(p) {`
    for (const m of text.matchAll(/^ {2}(?:async )?"?([a-z][a-z0-9_]*)"?(?::\s*(?:\(|[a-zA-Z_]+[(,\n])|\([^)\n]*\)[^\n]*\{)/gm)) {
      out[`piece:${m[1]}`] ??= `${KITS}/${name}`;
    }
  }
  for (const [archetype, file] of Object.entries(FILES)) out[archetype] = out[file];
  return out;
}

/**
 * Type-checks the server and the entry of every app (what `deno test --no-check` does not see).
 *
 *   deno task check            all of them, three at a time
 *   deno task check game-iso2   only the apps named
 *
 * An app's entries are the scripts its pages load (`<script type="module" src="./main.ts">`).
 */
const APPS = "apps", only = Deno.args;

async function* pages(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    if (e.name.startsWith("_") || e.name === "node_modules") continue;
    const path = `${dir}/${e.name}`;
    if (e.isDirectory) yield* pages(path);
    else if (e.name.endsWith(".html")) yield path;
  }
}

const exists = (path: string) => Deno.stat(path).then((s) => s.isFile, () => false);

/** The .ts files the pages of `app` load. */
async function entries(app: string): Promise<string[]> {
  const out = new Set<string>();
  for await (const page of pages(`${APPS}/${app}`)) {
    const dir = page.slice(0, page.lastIndexOf("/"));
    for (const [, src] of (await Deno.readTextFile(page)).matchAll(/<script[^>]+src="([^"]+\.(?:ts|js))"/g)) {
      // "/home/main.ts" is apps/home/web/main.ts.
      const file = src.startsWith("/") ? `${APPS}${src.replace(/^\/([^/]+)/, "/$1/web")}` : `${dir}/${src.replace(/^\.\//, "")}`;
      const ts = file.replace(/\.js$/, ".ts");
      if (await exists(ts)) out.add(ts);
    }
  }
  return [...out];
}

const files = only.length ? [] : ["webServer.ts"];
for await (const e of Deno.readDir(APPS)) if (e.isDirectory && (!only.length || only.includes(e.name))) files.push(...await entries(e.name));

let bad = 0;
const queue = files.sort();
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let file = queue.shift(); file; file = queue.shift()) {
    const { success, stderr } = await new Deno.Command(Deno.execPath(), { args: ["check", "--no-lock", file], stderr: "piped", stdout: "null" }).output();
    if (!success) bad++;
    console.log(success ? "ok   " : "WRONG", file, success ? "" : "\n" + new TextDecoder().decode(stderr).slice(0, 3000));
  }
}));
console.log(bad ? `${bad} file(s) with type errors` : "All types ok.");
Deno.exit(bad ? 1 : 0);

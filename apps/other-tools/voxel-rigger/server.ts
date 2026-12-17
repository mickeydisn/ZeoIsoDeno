/**
 * Deno static file server for the Voxel Sprite Rigger.
 *
 * Serves:
 *   /              → public/index.html
 *   /styles.css    → public/styles.css
 *   /client/main.js → bundled + transpiled client (from client/main.ts)
 *   /config/*      → editable JSON config
 *
 * Run:  deno task start
 * Open: http://localhost:8787
 */

import { fromFileUrl, join, dirname } from "jsr:@std/path";

const ROOT = dirname(fromFileUrl(import.meta.url));
const PORT = Number(Deno.env.get("PORT") ?? 8787);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function contentType(path: string): string {
  const ext = path.slice(path.lastIndexOf("."));
  return MIME[ext] ?? "application/octet-stream";
}

let mainBundle: string | null = null;
let mainMtime = 0;

async function getMainBundle(): Promise<string> {
  const entry = join(ROOT, "client", "main.ts");
  const stat = await Deno.stat(entry);
  const mtime = stat.mtime?.getTime() ?? 0;
  if (mainBundle && mainMtime === mtime) return mainBundle;

  console.log("Bundling client/main.ts …");
  const result = await new Deno.Command(Deno.execPath(), {
    args: [
      "bundle",
      "--quiet",
      entry,
    ],
    cwd: ROOT,
    stdout: "piped",
    stderr: "piped",
    env: {
      ...Deno.env.toObject(),
    },
  }).output();

  if (!result.success) {
    const err = new TextDecoder().decode(result.stderr);
    console.error(err);
    throw new Error(`Bundle failed:\n${err}`);
  }

  mainBundle = new TextDecoder().decode(result.stdout);
  mainMtime = mtime;
  console.log(`Bundle ready (${(mainBundle.length / 1024).toFixed(0)} KB)`);
  return mainBundle;
}

async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  let path = url.pathname;
  if (path === "/") path = "/index.html";

  // Bundled client entry
  if (path === "/client/main.js" || path === "/client/main.ts") {
    try {
      const js = await getMainBundle();
      return new Response(js, {
        headers: {
          "content-type": "application/javascript; charset=utf-8",
          "cache-control": "no-cache",
        },
      });
    } catch (e) {
      return new Response(String(e), { status: 500 });
    }
  }

  // Editable config
  if (path.startsWith("/config/")) {
    const file = join(ROOT, "config", path.slice("/config/".length));
    try {
      const data = await Deno.readFile(file);
      return new Response(data, {
        headers: {
          "content-type": contentType(file),
          "cache-control": "no-cache",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  // Public static files
  const publicPath = path.startsWith("/public/")
    ? path.slice("/public/".length)
    : path.slice(1);
  const file = join(ROOT, "public", publicPath);
  try {
    const data = await Deno.readFile(file);
    return new Response(data, {
      headers: { "content-type": contentType(file) },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

console.log(`Voxel Sprite Rigger → http://localhost:${PORT}`);
Deno.serve({ port: PORT }, handler);

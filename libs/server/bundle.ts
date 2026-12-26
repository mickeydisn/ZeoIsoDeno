/**
 * The one TypeScript -> browser ES module bundler of the server, with a cache in memory.
 *
 * A bundle is served again only while every file it was made from (esbuild's metafile, plus the
 * config files of the root) is unchanged. A local input that can't be checked: no cache.
 * Simultaneous requests share one build. Failed builds are not kept.
 */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { denoPlugins } from "jsr:@luca/esbuild-deno-loader@^0.11.1";
import * as esbuild from "npm:esbuild@0.20.2";

// `deno run --watch` restarts in the same process: without this, each restart leaves
// esbuild's service process alive. ("unload" is also sent on a normal exit.)
globalThis.addEventListener("unload", () => {
  esbuild.stop();
});

/** Files that change how imports resolve or compile. */
const CONFIG_FILES = ["deno.json", "deno.jsonc", "deno.lock", "package.json", "tsconfig.json"];
/** Modules that never change under the same name (Deno's download cache). */
const IMMUTABLE = /^(https?|jsr|npm|node|data):/;

export interface Bundle {
  code: string;
  etag: string;
}

interface Built extends Bundle {
  /** path -> stamp. null: an input can't be checked, don't keep. */
  stamps: Map<string, string> | null;
  /** A file was written while the build ran: the code may be older than the disk. */
  changed: boolean;
}

async function statOf(path: string): Promise<Deno.FileInfo | null> {
  try {
    return await Deno.stat(path);
  } catch {
    return null;
  }
}

const stampOf = (s: Deno.FileInfo | null) =>
  s ? `${s.mtime?.getTime()}:${s.ctime?.getTime()}:${s.size}:${s.ino}` : "absent";

/** The file behind a metafile input name; "" if it needs no check; null if it can't be checked. */
export function inputPath(name: string, root: string): string | null {
  if (IMMUTABLE.test(name)) return "";
  if (name.startsWith("file:")) {
    try {
      return decodeURIComponent(new URL(name).pathname).replace(/^\/([A-Za-z]:)/, "$1");
    } catch {
      return null;
    }
  }
  if (/^([A-Za-z]:)?[\\/]/.test(name)) return name;
  // another "namespace:path", or "(disabled):..."
  if (/^[^\\/]{2,}:/.test(name)) return null;
  return `${root}/${name}`;
}

export function createBundler({ max = 16, root = Deno.cwd() } = {}) {
  /** Least recently used first. */
  const cache = new Map<string, Built>();
  const pending = new Map<string, Promise<Built>>();
  let builds = 0;

  async function build(entry: string): Promise<Built> {
    builds++;
    // margin: file times are a little coarser than Date.now()
    const start = Date.now() - 20;
    const result = await esbuild.build({
      plugins: [...denoPlugins()],
      entryPoints: [entry],
      absWorkingDir: root,
      write: false,
      bundle: true,
      format: "esm",
      metafile: true,
    });
    const { text: code, contents } = result.outputFiles[0];
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", new Uint8Array(contents)));
    const etag = `"${Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("")}"`;

    let stamps: Map<string, string> | null = new Map();
    let changed = false;
    const inputs = Object.keys(result.metafile!.inputs).map((name) => inputPath(name, root));
    const configs = CONFIG_FILES.map((name) => `${root}/${name}`);
    await Promise.all([...inputs, ...configs].map(async (path, i) => {
      if (path === "") return;
      const info = path === null ? null : await statOf(path);
      if (i < inputs.length && !info) stamps = null;
      else if (info && Math.max(info.mtime?.getTime() ?? 0, info.ctime?.getTime() ?? 0) >= start) {
        changed = true;
      }
      stamps?.set(path!, stampOf(info));
    }));
    return { code, etag, stamps, changed };
  }

  async function fresh(stamps: Map<string, string>): Promise<boolean> {
    const same = await Promise.all(
      [...stamps].map(async ([path, stamp]) => stampOf(await statOf(path)) === stamp),
    );
    return same.every(Boolean);
  }

  async function bundle(entry: string): Promise<Bundle> {
    const hit = cache.get(entry);
    if (hit) {
      const ok = await fresh(hit.stamps!);
      if (ok) {
        cache.delete(entry);
        cache.set(entry, hit);
        return hit;
      }
      if (cache.get(entry) === hit) cache.delete(entry);
    }

    const running = pending.get(entry);
    if (running) {
      const built = await running;
      // edited since that build started: this request must see the edit
      return built.changed ? bundle(entry) : built;
    }

    const promise = build(entry).then((built) => {
      if (built.stamps && !built.changed) {
        cache.set(entry, built);
        if (cache.size > max) cache.delete(cache.keys().next().value!);
      }
      return built;
    }).finally(() => pending.delete(entry));
    pending.set(entry, promise);
    return promise;
  }

  return { bundle, builds: () => builds, size: () => cache.size };
}

const shared = createBundler();

/** The bundle of one entry point (a path or a file: URL), from the cache when still valid. */
export function bundle(entry: string): Promise<Bundle> {
  return shared.bundle(entry.replace(/^([A-Za-z]:)/, "file:///$1").replaceAll("\\", "/"));
}

/** Answers a request with the bundle of `entry` (304 if the browser has it). Throws if the build fails. */
export async function serveBundle(ctx: Context, entry: string): Promise<void> {
  const { code, etag } = await bundle(entry);
  ctx.response.headers.set("Content-Type", "application/javascript");
  ctx.response.headers.set("Cache-Control", "no-cache");
  ctx.response.headers.set("ETag", etag);
  if (ctx.request.headers.get("If-None-Match") === etag) {
    ctx.response.status = 304;
  } else {
    ctx.response.status = 200;
    ctx.response.body = code;
  }
}

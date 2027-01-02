/**
 * Light server for the browser trials of the 2D page: the game (rules, plants, sounds), its configs and the editors' routes.
 * Command: deno run -A --no-lock --config "<tree>/deno.json" server.ts "<tree>" [port]  
 * Output: http://localhost:<port>/game-iso2/ (8105 by default).
 * For a phone, add the Wi-Fi address after the port (server.ts . 8097 192.168.1.17): read only, saves stay on the phone.
 */
import { fromFileUrl, resolve, toFileUrl } from "jsr:@std/path@1";

/** A phone reaches the Mac over http, where browsers have no crypto.randomUUID: the game needs it. */
const UUID = `globalThis.crypto.randomUUID??=()=>"10000000-1000-4000-8000-100000000000".replace(/[018]/g,(c)=>(c^(crypto.getRandomValues(new Uint8Array(1))[0]&(15>>(c/4)))).toString(16));`;

/** Listens on 127.0.0.1 until `signal` aborts; `tree`: the repo or worktree to serve. */
export async function startServer(port: number, signal?: AbortSignal, tree = fromFileUrl(new URL("../..", import.meta.url)), host = "127.0.0.1"): Promise<void> {
  const root = resolve(tree);
  Deno.chdir(root);
  const mod = (p: string) => import(toFileUrl(resolve(root, p)).href);
  const { Application, Router, send } = await import("https://deno.land/x/oak/mod.ts");
  const { gameIso2Router } = await mod("apps/game-iso2/serve.ts");
  const { configStoreRouter } = await mod("libs/server/config/index.ts");
  const { assetConfigRouter } = await mod("libs/server/asset/assetConfigFiles.ts");
  const { buildingConfigRouter } = await mod("apps/building-config/serve.ts");
  const { toolsCityRouter } = await mod("apps/generator-city/serve.ts");
  const { mapGeneratorRouter } = await mod("apps/generator-map/serve.ts");
  const { voxelEnvRouter } = await mod("apps/asset-voxel-env/serve.ts");
  const { addGameRulesRoutes } = await mod("libs/server/rules/gameRulesRoutes.ts");
  const rules = new Router();
  addGameRulesRoutes(rules);

  const pages = new Router();
  pages.get("/favicon.ico", (ctx: any) => {
    ctx.response.status = 204;
  });
  // the menu of the site asks who the main server is: nobody here (204, as a standalone app answers)
  pages.get("/apps/:file", (ctx: any) => {
    ctx.response.status = 204;
  });
  pages.get("/img/(.*)", async (ctx: any) => {
    await send(ctx, ctx.request.url.pathname.slice(1), { root: Deno.cwd() });
  });

  const app = new Application();
  app.use(async (ctx: any, next: any) => {
    ctx.response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    ctx.response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    await next();
  });
  if (host !== "127.0.0.1") {
    // open to the network: nothing can be written, and the pages and workers get what http lacks
    app.use(async (ctx: any, next: any) => {
      if (!["GET", "HEAD"].includes(ctx.request.method)) {
        ctx.response.status = 405;
        return;
      }
      await next();
      const type = ctx.response.headers.get("Content-Type") ?? "", body = ctx.response.body;
      const path = ctx.request.url.pathname, page = type.includes("html") || path.endsWith("/") || path.endsWith(".html");
      if (!body || !(page || type.includes("javascript") || /\.(ts|js)$/.test(path))) return;
      // a file that was sent is still a stream
      const text = await new Response((body as any).readable ?? body).text();
      ctx.response.headers.delete("Content-Length");
      ctx.response.headers.delete("Last-Modified");
      ctx.response.headers.set("Cache-Control", "no-store");
      ctx.response.type = type || (page ? "html" : "js");
      ctx.response.body = page ? text.replace("<head>", `<head><script>${UUID}</script>`) : `${UUID}\n${text}`;
    });
  }
  for (const r of [configStoreRouter(), assetConfigRouter, pages, gameIso2Router, buildingConfigRouter, toolsCityRouter, mapGeneratorRouter, voxelEnvRouter, rules]) {
    app.use(r.routes());
  }
  await new Promise<void>((ready) => {
    app.addEventListener("listen", () => (console.log(`PRET http://${host === "127.0.0.1" ? "localhost" : host}:${port}/game-iso2/`), ready()));
    app.listen({ hostname: host, port, signal });
  });
}

/** The same server in a process of its own, on a free port (or `port`): a measure does not share its event loop. Gone with the script. */
export async function gameServer(port = freePort()): Promise<{ port: number; stop: () => void }> {
  const root = fromFileUrl(new URL("../..", import.meta.url));
  const args = ["run", "-A", "--no-lock", "--no-check", "--config", "deno.json", "agent-tools/shared/server.ts", root, String(port)];
  const server = new Deno.Command(Deno.execPath(), { cwd: root, args, stdout: "null", stderr: "null" }).spawn();
  const stop = () => {
    try {
      server.kill();
    } catch { /* already gone */ }
  };
  addEventListener("unload", stop);
  for (let i = 0; i < 80; i++) {
    if (await fetch(`http://127.0.0.1:${port}/game-iso2/`).then((r) => r.body?.cancel().then(() => r.ok), () => false)) return { port, stop };
    await new Promise((r) => setTimeout(r, 500));
  }
  stop();
  throw new Error("the server did not start");
}

export function freePort(): number {
  const l = Deno.listen({ hostname: "127.0.0.1", port: 0 }), { port } = l.addr as Deno.NetAddr;
  l.close();
  return port;
}

if (import.meta.main) await startServer(Number(Deno.args[1] ?? 8105), undefined, Deno.args[0] ?? undefined, Deno.args[2]);

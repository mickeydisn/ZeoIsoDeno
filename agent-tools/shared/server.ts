/**
 * Light server for the browser trials of the 2D page: the game (rules, plants, sounds), its configs and the editors' routes.
 * Command: deno run -A --no-lock --config "<tree>/deno.json" server.ts "<tree>" [port]  
 * Output: http://localhost:<port>/game-iso2/ (8105 by default).
 */
import { fromFileUrl, resolve, toFileUrl } from "jsr:@std/path@1";

/** Listens on 127.0.0.1 until `signal` aborts; `tree`: the repo or worktree to serve. */
export async function startServer(port: number, signal?: AbortSignal, tree = fromFileUrl(new URL("../..", import.meta.url))): Promise<void> {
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
  for (const r of [configStoreRouter(), assetConfigRouter, pages, gameIso2Router, buildingConfigRouter, toolsCityRouter, mapGeneratorRouter, voxelEnvRouter, rules]) {
    app.use(r.routes());
  }
  await new Promise<void>((ready) => {
    app.addEventListener("listen", () => (console.log(`PRET http://localhost:${port}/game-iso2/`), ready()));
    app.listen({ hostname: "127.0.0.1", port, signal });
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

if (import.meta.main) await startServer(Number(Deno.args[1] ?? 8105), undefined, Deno.args[0] ?? undefined);

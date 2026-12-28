/**
 * HTTP routes of a ConfigStore (CONFIG_API = /api/config):
 *
 *   GET    /api/config                     -> { domains: [{ id, dir, label, dependsOn, parts? }] }
 *   GET    /api/config/events              -> Server-Sent Events: one ConfigChange (JSON) per message
 *   GET    /api/config/:domain             -> { entries: [{ domain, name, rev, value }], errors }
 *   GET    /api/config/:domain/:name       -> { domain, name, rev, value }   (ETag: the rev)
 *   PUT    /api/config/:domain/:name       -> body: the value -> { entry, changed }
 *                                             ?new=1: 409 if it exists; If-Match: <rev>: 409 if it changed
 *   DELETE /api/config/:domain/:name       -> { deleted }   (If-Match as PUT)
 *
 * With a pipeline (pipeline.ts):
 *   GET    /api/config/graph               -> { nodes: ["<domain>/<name>"], edges: [[from, to]] }  (to reads from)
 *   GET    /api/config/graph/:domain/:name -> { key, upstream, downstream }
 *   GET    /api/config/pipeline            -> { running, history: [RunReport] }  (last runs, newest first)
 * The domains add their own routes (domainRoutes: /api/config/usage, ../building/usageRoutes.ts).
 *   POST   /api/config/build               -> body { key?: "<domain>/<name>", keys?: [several], force? }: rebuild them (force: every
 *                                             output, not only the stale ones) and what reads them
 *                                             (none: check every config), answers once done with the report
 *
 * Writes may carry X-Config-Client: <id>, copied into the change as `by`.
 * Errors answer { error } (the shape every app UI shows).
 */
import { type Context, Router } from "https://deno.land/x/oak/mod.ts";
import {
  type ConfigDomainId,
} from "@iso-engine/config/pipeline.ts";
import { CONFIG_DOMAIN_IDS, CONFIG_DOMAINS, domainInfo, isConfigDomain } from "@iso-engine/registry/domains.ts";
import {
  CONFIG_API,
  CONFIG_CLIENT_HEADER,
  type ConfigChange,
} from "@iso-engine/config/types.ts";
import { fail } from "../files.ts";
import { ConfigError, type ConfigStore } from "./store.ts";
import type { ConfigPipeline } from "./pipeline.ts";
import { type ConfigKey, configKey } from "@iso-engine/config/relations.ts";

type Params = { domain?: string; name?: string };

/** Routes a domain adds under CONFIG_API (registry.ts). */
export type DomainRoutes = (router: Router, store: ConfigStore) => void;

/** A keep-alive comment every 25 s, so proxies and browsers keep the stream open. */
const PING_MS = 25_000;

function domainParam(ctx: Context): ConfigDomainId | null {
  const id = (ctx as Context & { params: Params }).params.domain ?? "";
  if (isConfigDomain(id)) return id;
  fail(ctx, 404, `no config domain "${id}" (${CONFIG_DOMAIN_IDS.join(", ")})`);
  return null;
}

/** Answers a ConfigError with its status; anything else with 500. */
export function answerError(ctx: Context, error: unknown): void {
  if (error instanceof ConfigError) {
    return fail(ctx, error.status, error.message);
  }
  console.error("config store:", error);
  fail(ctx, 500, (error as Error).message);
}

const ifMatch = (ctx: Context): string | undefined =>
  ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;
const by = (ctx: Context): string | undefined =>
  ctx.request.headers.get(CONFIG_CLIENT_HEADER) ?? undefined;

/** The changes of `store` as an event stream (until the client goes). */
function eventStream(store: ConfigStore): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let stop = () => {};
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      const off = store.bus.on(
        {},
        (c: ConfigChange) =>
          send(`id: ${c.seq}\ndata: ${JSON.stringify(c)}\n\n`),
      );
      const ping = setInterval(() => send(": ping\n\n"), PING_MS);
      stop = () => {
        off();
        clearInterval(ping);
      };
      send("retry: 2000\n: connected\n\n");
    },
    cancel() {
      stop();
    },
  });
}

/** Adds the routes of `store` (and its pipeline) to `router` (or to a new one). Starts the store's watcher and the pipeline. */
export function configRoutes(
  store: ConfigStore,
  pipeline?: ConfigPipeline,
  router = new Router(),
  domainRoutes: readonly DomainRoutes[] = [],
): Router {
  void store.watch().then(() => pipeline?.start()).catch((e) =>
    console.error("config store: cannot watch iso-config/:", e)
  );

  router.get(CONFIG_API, (ctx) => {
    ctx.response.body = {
      domains: CONFIG_DOMAIN_IDS.map((id) => ({ id, ...CONFIG_DOMAINS[id] })),
    };
  });

  // Before /:domain, which would take "events", "graph", "usage"... for a domain.
  for (const add of domainRoutes) add(router, store);

  if (pipeline) {
    router.get(`${CONFIG_API}/graph`, async (ctx) => {
      ctx.response.body = (await pipeline.currentGraph()).toJSON();
    });
    router.get(`${CONFIG_API}/graph/:domain/:name`, async (ctx) => {
      const domain = domainParam(ctx);
      if (!domain) return;
      const key = configKey(domain, ctx.params.name ?? "");
      const graph = await pipeline.currentGraph();
      if (!graph.has(key)) return fail(ctx, 404, `${key}: no such config`);
      ctx.response.body = {
        key,
        upstream: graph.upstream(key),
        downstream: graph.downstream(key),
      };
    });
    router.get(`${CONFIG_API}/pipeline`, (ctx) => {
      ctx.response.headers.set("Cache-Control", "no-store");
      ctx.response.body = { history: pipeline.history };
    });
    router.post(`${CONFIG_API}/build`, async (ctx) => {
      const body = await ctx.request.body.json().catch(() => ({})) as {
        key?: string;
        keys?: string[];
        force?: boolean;
      };
      const before = pipeline.history[0];
      const keys = (body.keys ?? (body.key ? [body.key] : [])) as ConfigKey[];
      if (keys.length) {
        const graph = await pipeline.currentGraph();
        const gone = keys.find((k) => !graph.has(k));
        if (gone) return fail(ctx, 404, `${gone}: no such config`);
        pipeline.enqueue(keys, "request", body.force === true);
      } else pipeline.check("request");
      await new Promise((r) => setTimeout(r, 50));
      await pipeline.idle();
      ctx.response.body = {
        reports: pipeline.history.slice(
          0,
          Math.max(1, pipeline.history.indexOf(before)),
        ),
      };
    });
  }

  router.get(`${CONFIG_API}/events`, (ctx) => {
    ctx.response.headers.set("Content-Type", "text/event-stream");
    ctx.response.headers.set("Cache-Control", "no-store");
    ctx.response.headers.set("X-Accel-Buffering", "no");
    ctx.response.body = eventStream(store);
  });

  router.get(`${CONFIG_API}/:domain`, async (ctx) => {
    const domain = domainParam(ctx);
    if (!domain) return;
    try {
      ctx.response.headers.set("Cache-Control", "no-store");
      ctx.response.body = await store.readAll(domain);
    } catch (error) {
      answerError(ctx, error);
    }
  });

  router.get(`${CONFIG_API}/:domain/:name`, async (ctx) => {
    const domain = domainParam(ctx);
    if (!domain) return;
    try {
      const entry = await store.read(domain, ctx.params.name ?? "");
      if (!entry) {
        return fail(
          ctx,
          404,
          `${domainInfo(domain).dir}/${ctx.params.name} not found`,
        );
      }
      ctx.response.headers.set("Cache-Control", "no-store");
      ctx.response.headers.set("ETag", `"${entry.rev}"`);
      ctx.response.body = entry;
    } catch (error) {
      answerError(ctx, error);
    }
  });

  router.put(`${CONFIG_API}/:domain/:name`, async (ctx) => {
    const domain = domainParam(ctx);
    if (!domain) return;
    let value: unknown;
    try {
      value = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    try {
      const result = await store.write(domain, ctx.params.name ?? "", value, {
        create: ctx.request.url.searchParams.get("new") === "1",
        expect: ifMatch(ctx),
        by: by(ctx),
      });
      ctx.response.headers.set("ETag", `"${result.entry.rev}"`);
      ctx.response.body = { entry: result.entry, changed: result.changed };
    } catch (error) {
      answerError(ctx, error);
    }
  });

  router.delete(`${CONFIG_API}/:domain/:name`, async (ctx) => {
    const domain = domainParam(ctx);
    if (!domain) return;
    try {
      await store.remove(domain, ctx.params.name ?? "", {
        expect: ifMatch(ctx),
        by: by(ctx),
      });
      ctx.response.body = { deleted: ctx.params.name };
    } catch (error) {
      answerError(ctx, error);
    }
  });

  return router;
}

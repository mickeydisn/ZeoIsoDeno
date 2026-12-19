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
 *   GET    /api/config/usage               -> { labels: { <label>: [AssetUse] } }  every asset label a building draws
 *   GET    /api/config/usage/asset-manager/:name      -> { name, labels: { <label>: [AssetUse] } }  (each label of it)
 *   GET    /api/config/usage/generator-building/:name -> { name, configs: [{ name, labels }], unknown: [label] }
 *                                             (@iso-engine/generator/building/assets/usage.ts)
 *   POST   /api/config/build               -> body { key?: "<domain>/<name>", force? }: rebuild it (force: every output, not
 *                                             only the stale ones) and what reads it
 *                                             (no key: check every config), answers once done with the report
 *
 * Writes may carry X-Config-Client: <id>, copied into the change as `by`.
 * Errors answer { error } (the shape every app UI shows).
 */
import { type Context, Router } from "https://deno.land/x/oak/mod.ts";
import {
  CONFIG_DOMAIN_IDS,
  CONFIG_DOMAINS,
  type ConfigDomainId,
  isConfigDomain,
} from "@iso-engine/config/pipeline.ts";
import {
  CONFIG_API,
  CONFIG_CLIENT_HEADER,
  type ConfigChange,
} from "@iso-engine/config/types.ts";
import { fail } from "../files.ts";
import { ConfigError, type ConfigStore } from "./store.ts";
import type { ConfigPipeline } from "./pipeline.ts";
import { type ConfigKey, configKey } from "@iso-engine/config/relations.ts";
import { assetConfigUsage, assetUsage, buildingAssetConfigs } from "@iso-engine/generator/building/assets/usage.ts";

type Params = { domain?: string; name?: string };

/** A keep-alive comment every 25 s, so proxies and browsers keep the stream open. */
const PING_MS = 25_000;

function domainParam(ctx: Context): ConfigDomainId | null {
  const id = (ctx as Context & { params: Params }).params.domain ?? "";
  if (isConfigDomain(id)) return id;
  fail(ctx, 404, `no config domain "${id}" (${CONFIG_DOMAIN_IDS.join(", ")})`);
  return null;
}

/** Answers a ConfigError with its status; anything else with 500. */
function answerError(ctx: Context, error: unknown): void {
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
  router.get(`${CONFIG_API}/usage`, async (ctx) => {
    try {
      const { entries } = await store.readAll("generator-building");
      ctx.response.body = { labels: Object.fromEntries(assetUsage(entries)) };
    } catch (error) {
      answerError(ctx, error);
    }
  });
  router.get(`${CONFIG_API}/usage/:domain/:name`, async (ctx) => {
    const domain = domainParam(ctx);
    if (!domain) return;
    const name = (ctx as Context & { params: Params }).params.name ?? "";
    try {
      const entry = await store.read(domain, name);
      if (!entry) return fail(ctx, 404, `${domain}/${name} not found`);
      if (domain === "asset-manager") {
        const { entries } = await store.readAll("generator-building");
        ctx.response.body = { name, labels: assetConfigUsage(entry.value, entries) };
      } else if (domain === "generator-building") {
        const { entries } = await store.readAll("asset-manager");
        ctx.response.body = { name, ...buildingAssetConfigs(entry.value, entries) };
      } else {
        fail(ctx, 400, "usage: asset-manager or generator-building only");
      }
    } catch (error) {
      answerError(ctx, error);
    }
  });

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
        force?: boolean;
      };
      const before = pipeline.history[0];
      if (body.key) {
        const graph = await pipeline.currentGraph();
        if (!graph.has(body.key as ConfigKey)) {
          return fail(ctx, 404, `${body.key}: no such config`);
        }
        pipeline.enqueue(
          [body.key as ConfigKey],
          "request",
          body.force === true,
        );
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
          `${CONFIG_DOMAINS[domain].dir}/${ctx.params.name} not found`,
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

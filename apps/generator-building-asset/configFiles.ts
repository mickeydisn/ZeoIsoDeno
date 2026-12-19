/**
 * Building Asset Editor API: the drawing of the tiles of the building configs
 * (iso-config/generator-building/), the asset labels of the Asset Manager.
 *
 *   GET  /generator-building-asset/api/state              -> { confDir, buildings: [BuildingSummary] }
 *   GET  /generator-building-asset/api/configs/:name      -> { name, rev, value, issues }   (ETag: the rev)
 *   PUT  /generator-building-asset/api/configs/:name      -> body: the config; only the drawing of its tiles is
 *                                                             written (variants, pick, empty, rgb, rgbT), the rest
 *                                                             stays the stored one. If-Match: <rev> -> 409 if it changed.
 *   POST /generator-building-asset/api/configs/:name/duplicate  { to } -> a copy named `to` (409 if it exists)
 *   GET  /generator-building-asset/api/assets             -> { labels: [AssetLabelInfo] }
 *   GET  /generator-building-asset/api/image?path=<src>   -> a PNG of img/asset-opti
 *
 * Every write goes through the config store (the Building Config Editor and the
 * pipeline hear it). No new config domain: this app writes generator-building.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail } from "../../libs/server/files.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, nameParam, writerOf } from "../../libs/server/config/http.ts";
import { ConfigError, type ConfigStore } from "../../libs/server/config/store.ts";
import { ASSET_DIRECTORY_PATH, BUILDING_CONF_DIR } from "@iso-engine/config/paths.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { assetLabelIndex, assetLabelsOf } from "@iso-engine/asset/assetLabel.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { applyDrawings, coverage } from "@iso-engine/generator/building/assets/model.ts";
import { checkTileAssets } from "@iso-engine/generator/building/assets/check.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { BuildingSummary } from "./web/types.ts";

export const API = "/generator-building-asset/api";
const ASSET_IMG_ABS = pathFrom(import.meta.url, `../../${ASSET_DIRECTORY_PATH}`);

const ifMatch = (ctx: Context): string | undefined =>
  ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;

/** Every label of the Asset Manager configs. */
async function knownLabels(store: ConfigStore): Promise<Set<string>> {
  const { entries } = await store.readAll("asset-manager");
  return new Set(entries.flatMap((e) => assetLabelsOf(e.value)));
}

/** One line of the building list: its coverage and issue counts. */
export function summarize(name: string, value: unknown, labels: ReadonlySet<string>): BuildingSummary {
  const cfg = value as BuildingConfig;
  const issues = checkTileAssets(value, labels);
  return {
    name,
    title: typeof cfg.name === "string" ? cfg.name : name,
    game: !!cfg.game,
    coverage: coverage({ startTileOptions: cfg.startTileOptions ?? [], listFaceKey: cfg.listFaceKey ?? [] }),
    errors: issues.filter((i) => i.level === "error").length,
    warnings: issues.filter((i) => i.level === "warning").length,
  };
}

/** Adds the API routes (before the static routes of the mount). `store`: the server's, a sandbox one in tests. */
export function addConfigRoutes(router: Router, store: ConfigStore = configStore): void {
  router.get(`${API}/state`, async (ctx) => {
    const [{ entries }, labels] = await Promise.all([store.readAll("generator-building"), knownLabels(store)]);
    ctx.response.body = {
      confDir: BUILDING_CONF_DIR,
      buildings: entries.map((e) => summarize(e.name, e.value, labels)),
    };
  });

  router.get(`${API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const entry = await store.read("generator-building", name);
    if (!entry) return fail(ctx, 404, `${name}.json not found`);
    ctx.response.headers.set("ETag", `"${entry.rev}"`);
    ctx.response.body = { name, rev: entry.rev, value: entry.value, issues: checkTileAssets(entry.value, await knownLabels(store)) };
  });

  router.put(`${API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    let body: unknown;
    try {
      body = await ctx.request.body.json();
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    if (!body || typeof body !== "object") return fail(ctx, 400, "not a JSON object");
    try {
      ctx.response.body = await saveDrawings(store, name, body as BuildingConfig, ifMatch(ctx), writerOf(ctx));
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.post(`${API}/configs/:name/duplicate`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    let to = "";
    try {
      to = String((await ctx.request.body.json())?.to ?? "").trim();
    } catch {
      // no body: answered below
    }
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(to)) return fail(ctx, 400, "to: letters, digits, _ and - only (64 at most)");
    try {
      ctx.response.body = await duplicateBuilding(store, name, to, writerOf(ctx));
      ctx.response.status = 201;
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.get(`${API}/assets`, async (ctx) => {
    const { entries } = await store.readAll("asset-manager");
    ctx.response.body = { labels: assetLabelIndex(entries.map((e) => e.value as TypeAssetGroupConfig)) };
  });

  router.get(`${API}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });
}

/**
 * Writes the drawing of the tiles of `sent` into the stored config `name` (faces,
 * phases, links: the stored ones). `expect`: the rev the page read (409 if it changed).
 */
export async function saveDrawings(
  store: ConfigStore,
  name: string,
  sent: BuildingConfig,
  expect: string | undefined,
  by?: string,
) {
  const stored = await store.read("generator-building", name);
  if (!stored) throw new ConfigError(404, `${name}.json not found`);
  const value = applyDrawings(stored.value as BuildingConfig, sent);
  const { entry, changed } = await store.write("generator-building", name, value, { expect: expect ?? stored.rev, by });
  return { saved: name, changed, rev: entry.rev, value: entry.value, issues: checkTileAssets(entry.value, await knownLabels(store)) };
}

/** A copy of building `name` as `to` (its id is `to`, its title marked as a copy). 409 if `to` exists. */
export async function duplicateBuilding(store: ConfigStore, name: string, to: string, by?: string) {
  const stored = await store.read("generator-building", name);
  if (!stored) throw new ConfigError(404, `${name}.json not found`);
  const src = stored.value as BuildingConfig;
  const copy = { ...src, id: to, name: `${src.name ?? name} (copy)` };
  const { entry } = await store.write("generator-building", to, copy, { create: true, by });
  return { created: to, rev: entry.rev };
}

/**
 * Animation Variants API: the reference sheets, the variants and their export.
 *
 *   GET    /generator-annimation/api/state                 -> { refDir, confDir, exportRoot, sources, variants, errors }
 *                                                     (writes default.json when it is missing)
 *   GET    /generator-annimation/api/image?file=           -> a reference sheet (PNG of ANIM_REF_DIR)
 *   PUT    /generator-annimation/api/variants/:name        -> save a variant (checked, then normalized and formatted);
 *                                                     ?new=1: 409 if it exists
 *   DELETE /generator-annimation/api/variants/:name        -> delete it (not default)
 *   PUT    /generator-annimation/api/export/:dir/:file     -> write the body (PNG) as img/asset-gen/<dir>/<file>
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside their folder.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail, readPngSize } from "../../libs/server/files.ts";
import { isPng } from "../../libs/engine/raster/png.ts";
import { ANIM_CONF_DIR, ANIM_REF_DIR, ASSET_CONF_NAME, ASSET_GEN_DIRECTORY_PATH } from "../../iso-config/Constant.ts";
import {
  DEFAULT_VARIANT,
  defaultVariant,
  formatVariant,
  normalizeVariant,
} from "../../libs/engine/generator/anim/model.ts";
import type { ServerState, SourceSheet, Variant } from "./web/types.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, writerOf } from "../../libs/server/config/http.ts";

export const API = "/generator-annimation/api";
const ROOT = pathFrom(import.meta.url, "../../");
export const REF_ABS = `${ROOT}${ANIM_REF_DIR}`;
export const CONF_ABS = `${ROOT}${ANIM_CONF_DIR}`;
export const GEN_ABS = `${ROOT}${ASSET_GEN_DIRECTORY_PATH}`;

const SHEET_FILE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}\.png$/;

/** The PNG sheets of the reference folder, sorted. */
export async function readSources(dir = REF_ABS): Promise<SourceSheet[]> {
  const out: SourceSheet[] = [];
  if (!(await exists(dir))) return out;
  for await (const e of Deno.readDir(dir)) {
    if (!e.isFile || !SHEET_FILE.test(e.name)) continue;
    const size = await readPngSize(`${dir}/${e.name}`);
    if (size) out.push({ file: e.name, ...size });
  }
  return out.sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }));
}

/** Every variant of the config folder (default.json written first if missing). */
export async function readVariants(): Promise<{ variants: Record<string, Variant>; errors: string[] }> {
  await Deno.mkdir(CONF_ABS, { recursive: true });
  const defaultPath = `${CONF_ABS}/${DEFAULT_VARIANT}.json`;
  if (!(await exists(defaultPath))) await Deno.writeTextFile(defaultPath, formatVariant(defaultVariant()));
  const variants: Record<string, Variant> = {};
  const errors: string[] = [];
  const names: string[] = [];
  for await (const e of Deno.readDir(CONF_ABS)) {
    const name = e.name.replace(/\.json$/, "");
    if (e.isFile && e.name.endsWith(".json") && ASSET_CONF_NAME.test(name)) names.push(name);
  }
  names.sort((a, b) => (a === DEFAULT_VARIANT ? -1 : b === DEFAULT_VARIANT ? 1 : a.localeCompare(b)));
  for (const name of names) {
    try {
      variants[name] = normalizeVariant(JSON.parse(await Deno.readTextFile(`${CONF_ABS}/${name}.json`)), name);
      variants[name].name = name;
    } catch (error) {
      errors.push(`${name}.json: ${(error as Error).message}`);
    }
  }
  return { variants, errors };
}

function nameParam(ctx: Context, name: string): string | null {
  if (ASSET_CONF_NAME.test(name)) return name;
  fail(ctx, 400, "name: letters, digits, _ and - only (64 at most)");
  return null;
}

type Params = { name?: string; dir?: string; file?: string };

/** Adds the API routes. Register before the static routes of mountWebApp. */
export function addConfigRoutes(router: Router): void {
  router.get(`${API}/state`, async (ctx) => {
    const { variants, errors } = await readVariants();
    const state: ServerState = {
      refDir: ANIM_REF_DIR,
      confDir: ANIM_CONF_DIR,
      exportRoot: ASSET_GEN_DIRECTORY_PATH,
      sources: await readSources(),
      variants,
      errors,
    };
    ctx.response.headers.set("Cache-Control", "no-store");
    ctx.response.body = state;
  });

  router.get(`${API}/image`, async (ctx) => {
    const file = ctx.request.url.searchParams.get("file") ?? "";
    const path = `${REF_ABS}/${file}`;
    if (!SHEET_FILE.test(file) || !(await exists(path))) return fail(ctx, 404, `${file}: no such reference sheet`);
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  // Variants are written through the config store (lib/server/config): checked and formatted there, and
  // every app hears the change. An export (below) writes a source sheet: the store's pipeline sees it and
  // renders what reads its folder (Sheet Editor, Row Composer...).
  router.put(`${API}/variants/:name`, async (ctx) => {
    const name = nameParam(ctx, (ctx.params as Params).name ?? "");
    if (!name) return;
    let raw: unknown;
    try {
      raw = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    try {
      const { entry } = await configStore.write("generator-annimation", name, raw, {
        create: ctx.request.url.searchParams.has("new"),
        by: writerOf(ctx),
      });
      ctx.response.body = { saved: `${ANIM_CONF_DIR}/${name}.json`, variant: entry.value };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${API}/variants/:name`, async (ctx) => {
    const name = nameParam(ctx, (ctx.params as Params).name ?? "");
    if (!name) return;
    try {
      await configStore.remove("generator-annimation", name, { by: writerOf(ctx) });
      ctx.response.body = { deleted: `${ANIM_CONF_DIR}/${name}.json` };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.put(`${API}/export/:dir/:file`, async (ctx) => {
    const { dir = "", file = "" } = ctx.params as Params;
    if (!ASSET_CONF_NAME.test(dir)) return fail(ctx, 400, "folder: letters, digits, _ and - only");
    if (!SHEET_FILE.test(file)) return fail(ctx, 400, `${file}: not a PNG file name`);
    const bytes = new Uint8Array(await ctx.request.body.arrayBuffer());
    if (!isPng(bytes)) return fail(ctx, 400, "the body is not a PNG");
    await Deno.mkdir(`${GEN_ABS}/${dir}`, { recursive: true });
    await Deno.writeFile(`${GEN_ABS}/${dir}/${file}`, bytes);
    ctx.response.body = { written: `${ASSET_GEN_DIRECTORY_PATH}/${dir}/${file}` };
  });
}

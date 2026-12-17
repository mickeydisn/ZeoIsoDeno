/** Serve Voxel Sprite Rigger static files through the main server.
 *
 * Mounted at /other-tools/voxel-rigger/ in webServer.ts.
 * Serves public/, client/ and config/ directories from the voxel-rigger app.
 * TypeScript files are bundled with esbuild on each request.
 *
 * The voxel-rigger app keeps working standalone on its own port (8787)
 * because all paths in its HTML and client code are relative.
 */

import { Context } from "https://deno.land/x/oak/mod.ts";
import { ASSET_DIRECTORY_PATH } from "../../../libs/engine/config/paths.ts";
import { configStore } from "../../../libs/server/config/index.ts";
import type { TypeAssetGroupConfig } from "../../../libs/engine/asset/manager/types.ts";
import { animFileIndex } from "../../../libs/engine/asset/animFolder.ts";
import { denoPlugins } from "jsr:@luca/esbuild-deno-loader@^0.11.1";
import * as esbuild from "npm:esbuild@0.20.2";

const VOXEL_ROOT = `${Deno.cwd()}/apps/other-tools/voxel-rigger`;
const PUBLIC_DIR = `${VOXEL_ROOT}/public`;
const RENDER_DIR = `${Deno.cwd()}/${ASSET_DIRECTORY_PATH}/perso-render`;

const CONTENT_TYPE: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".ts": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function contentType(path: string): string {
  const ext = path.slice(path.lastIndexOf("."));
  return CONTENT_TYPE[ext] ?? "application/octet-stream";
}

/** Folder (under ASSET_DIRECTORY_PATH) and Asset Manager group (mgroup) of the renders. */
const RENDER_FOLDER = "perso-render";
const safe = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "_");

/**
 * POST /other-tools/voxel-rigger/api/render
 * Body: { group: string, animation: string, index: number, dataUrl: string }
 *
 * `group` is the type of the animation (Move, Emote, ...), `index` its place
 * in the group. The sheet is saved as img/asset-opti/perso-render/<group>/anim-<index+1>.png
 * (an animation folder: the Asset Manager reads it as one sheet by animation), and the
 * Asset Manager config of the group (iso-config/asset-manager/perso-render-<group>.json)
 * gets its image, through the config store: the cascade and the UIs follow.
 */
export const saveRender = async (context: Context) => {
  try {
    const body = await context.request.body.json().catch(() => ({})) as {
      group?: string;
      animation?: string;
      index?: number;
      dataUrl?: string;
    };
    const { group, animation, index, dataUrl } = body;
    if (!group || !animation || !dataUrl || !Number.isInteger(index) || index! < 0) {
      context.response.status = 400;
      context.response.body = {
        error: "group, animation, index (>= 0) and dataUrl required",
      };
      return;
    }
    const folder = safe(group).toLowerCase();
    const file = `anim-${index! + 1}.png`;
    const dir = `${RENDER_DIR}/${folder}`;
    const base64 = dataUrl.split(",")[1] ?? dataUrl;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    await Deno.mkdir(dir, { recursive: true });
    await Deno.writeFile(`${dir}/${file}`, bytes);

    const name = `${RENDER_FOLDER}-${folder}`;
    const entry = await configStore.read<TypeAssetGroupConfig>("asset-manager", name);
    const config: TypeAssetGroupConfig = entry?.value ?? {
      version: 1,
      group: name,
      mgroup: RENDER_FOLDER,
      src: `${RENDER_FOLDER}/${folder}`,
      imgType: "anim",
      imgWidth: 192,
      imgHeight: 224,
      images: [],
    };
    const images = (config.images ?? []).filter((i) => i.file !== file);
    images.push({ file, label: `${RENDER_FOLDER}_${safe(animation)}` });
    images.sort((a, b) => animFileIndex(a.file!) - animFileIndex(b.file!));
    await configStore.write("asset-manager", name, { ...config, images });

    context.response.status = 200;
    context.response.body = { saved: `${dir}/${file}`, config: name };
  } catch (error) {
    console.error("Voxel Rigger render save error:", error);
    context.response.status = 500;
    context.response.body = { error: (error as Error).message };
  }
};

export const serveVoxelRigger = async (context: Context) => {
  const urlPath = context.request.url.pathname;
  const method = context.request.method;

  // API route: save a rendered PNG
  if (method === "POST" && urlPath.startsWith("/other-tools/voxel-rigger/api/render")) {
    await saveRender(context);
    return;
  }

  // Strip the /other-tools/voxel-rigger/ prefix
  let relativePath = urlPath.replace(/^\/other-tools\/voxel-rigger\/?/, "");

  // Default to index.html for the base path
  const filePath = relativePath || "index.html";

  // Resolve the full file path based on which directory holds it
  let fullPath: string;
  if (filePath.startsWith("client/") || filePath.startsWith("config/")) {
    fullPath = `${VOXEL_ROOT}/${filePath}`;
  } else {
    fullPath = `${PUBLIC_DIR}/${filePath}`;
  }

  // Bundle TypeScript entry points with esbuild (client/main.ts imports its modules)
  if (filePath.endsWith(".ts")) {
    try {
      const result = await esbuild.build({
        plugins: [...denoPlugins()],
        entryPoints: [fullPath],
        write: false,
        bundle: true,
        format: "esm",
      });
      context.response.headers.set("Content-Type", "application/javascript");
      context.response.body = result.outputFiles[0].text;
      context.response.status = 200;
      return;
    } catch (error) {
      console.error("Voxel Rigger TS build error:", error);
      context.response.status = 500;
      context.response.body = `Failed to compile TypeScript: ${(error as Error).message}`;
      return;
    }
  }

  // Serve libs/web shared files (theme.css, base.css, ...)
  if (filePath.startsWith("lib/")) {
    const libPath = `${Deno.cwd()}/libs/web/${filePath.slice(4)}`;
    try {
      const data = await Deno.readFile(libPath);
      context.response.headers.set("Content-Type", contentType(libPath));
      context.response.body = data;
      context.response.status = 200;
      return;
    } catch {
      context.response.status = 404;
      context.response.body = "Voxel Rigger lib file not found";
      return;
    }
  }

  // Serve static files (HTML, CSS, JSON, images, ...)
  try {
    const data = await Deno.readFile(fullPath);
    context.response.headers.set("Content-Type", contentType(filePath));
    context.response.body = data;
    context.response.status = 200;
  } catch {
    context.response.status = 404;
    context.response.body = "Voxel Rigger file not found";
  }
};
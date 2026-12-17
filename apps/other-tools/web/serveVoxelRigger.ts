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
import { denoPlugins } from "jsr:@luca/esbuild-deno-loader@^0.11.1";
import * as esbuild from "npm:esbuild@0.20.2";

const VOXEL_ROOT = `${Deno.cwd()}/apps/other-tools/voxel-rigger`;
const PUBLIC_DIR = `${VOXEL_ROOT}/public`;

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

export const serveVoxelRigger = async (context: Context) => {
  const urlPath = context.request.url.pathname;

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
/**
 * Serve the Voxel Sprite Rigger: /asset-voxel-rigger/* -> apps/asset-voxel-rigger/web/*.
 *
 * Static files + TS bundling (libs/server/webApp.ts), plus the render API:
 * POST /asset-voxel-rigger/api/render saves a rendered sheet in
 * img/asset-opti/perso-render/<group>/anim-<n>.png and updates its Asset Manager
 * config through the config store.
 *
 * In webServer.ts:  app.use(voxelRiggerRouter.routes());
 * Alone:            deno run -A apps/asset-voxel-rigger/serve.ts  (port 8788)
 */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { ASSET_DIRECTORY_PATH } from "../../libs/engine/config/paths.ts";
import { configStore } from "../../libs/server/config/index.ts";
import type { TypeAssetGroupConfig } from "../../libs/engine/asset/manager/types.ts";
import { animFileIndex } from "../../libs/engine/asset/animFolder.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addAnimalRoutes } from "../../libs/server/animals/animalRoutes.ts";
import { addGameUseRoute, readIsoSheets } from "../../libs/server/asset/gameUse.ts";
import { addIsoExportRoutes } from "../../libs/server/asset/isoExportRoutes.ts";
import { addPeopleRoutes } from "../../libs/server/people/peopleRoutes.ts";
import { writeAssetConfig } from "../../libs/server/assetWrites.ts";

export const VOXEL_RIGGER_MOUNT = "/asset-voxel-rigger";
const RENDER_DIR = `${Deno.cwd()}/${ASSET_DIRECTORY_PATH}/perso-render`;

/** Folder (under ASSET_DIRECTORY_PATH) and Asset Manager group (mgroup) of the renders. */
const RENDER_FOLDER = "perso-render";
/** The look of the rigger (palette, light, effects): a 3D config. */
export const RIG_CONF_FILE = `${Deno.cwd()}/iso-config/3d-rig/appearance.json`;
const safe = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "_");

/**
 * POST /asset-voxel-rigger/api/render
 * Body: { group: string, animation: string, index: number, dataUrl: string }
 *
 * `group` is the type of the animation (Move, Emote, ...), `index` its place
 * in the group. The sheet is saved as img/asset-opti/perso-render/<group>/anim-<index+1>.png
 * (an animation folder: the Asset Manager reads it as one sheet by animation), and the
 * Asset Manager config of the group (iso-config/asset-manager/perso-render-<group>.json)
 * gets its image, through the config store: the cascade and the UIs follow.
 */
const saveRender = async (context: Context) => {
  try {
    const body = await context.request.body.json().catch(() => ({})) as {
      group?: string;
      animation?: string;
      index?: number;
      dataUrl?: string;
    };
    const { group, animation, index, dataUrl } = body;
    if (
      !group || !animation || !dataUrl || !Number.isInteger(index) || index! < 0
    ) {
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
    const entry = await configStore.read<TypeAssetGroupConfig>(
      "asset-manager",
      name,
    );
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
    await writeAssetConfig("asset-manager", name, { ...config, images });

    context.response.status = 200;
    context.response.body = { saved: `${dir}/${file}`, config: name };
  } catch (error) {
    console.error("Voxel Rigger render save error:", error);
    context.response.status = 500;
    context.response.body = { error: (error as Error).message };
  }
};

const app = defineWebApp(import.meta.url, {
  mount: VOXEL_RIGGER_MOUNT,
  port: 8788,
  routes: (router) => {
    // The characters of the games: who uses what, their sheets, and the files of the 3D ones.
    addGameUseRoute(router, `${VOXEL_RIGGER_MOUNT}/api`);
    addIsoExportRoutes(router, `${VOXEL_RIGGER_MOUNT}/api`);
    addAnimalRoutes(router, VOXEL_RIGGER_MOUNT);
    addPeopleRoutes(router);
    router
      .get(`${VOXEL_RIGGER_MOUNT}/api/iso-figure/:group`, async (ctx) => {
        const { group } = (ctx as typeof ctx & { params: { group: string } }).params;
        const found = (await readIsoSheets()).find((g) => g.group === group);
        if (found) ctx.response.body = found;
        else ctx.response.status = 404;
      })
      .get(`${VOXEL_RIGGER_MOUNT}/config/appearance.json`, async (ctx) => {
        ctx.response.type = "application/json";
        ctx.response.body = await Deno.readTextFile(RIG_CONF_FILE);
      })
      .post(`${VOXEL_RIGGER_MOUNT}/api/render`, saveRender);
  },
});
export const voxelRiggerRouter = app.router;

if (import.meta.main) await app.serve();

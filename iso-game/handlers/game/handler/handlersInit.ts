import { AssetLoaderOpti } from "@iso-game/render/asset/assetLoaderOpti.ts";

import { CANVAS_HEIGHT, CANVAS_WIDTH } from "@iso-game/core/constants.ts";

import { CityEntity } from "@iso-game/world/entity/cityEntity.ts";
import { CanvasMapDrawers } from "@iso-game/render/canvasMapDrawer.ts";
import { TBaseMessage } from "../../../core/bus/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "../contexts.ts";
import { loadMapConf, loadWorldMapConf } from "../../../map/persistence/mapConf.ts";
import { fetchV1Assets, V1_BUILDINGS_URL } from "@iso-game/generators/v1Content.ts";
import type { GameOptions } from "@iso-game/protocol/gameOptions.ts";
import { loadBuildingConfs } from "@iso-game/generators/building/buildingConfs.ts";
import { IsoConfig } from "@iso-game/render/type.ts";
import { log } from "@iso-engine/core/log.ts";

// -------------------------------------

export interface EventInitWorker extends TBaseMessage<"initWorker"> {
  /** The map config to play (iso-config/generator-map/<map>); absent: "default". From the page's ?map= (e.g. default-max). */
  map?: string;
  /** Left out: version 1 (apps/game-iso). */
  options?: GameOptions;
}

const initWorker: TGameHandlerAction<EventInitWorker> = gameAction<
  EventInitWorker
>("initWorker", async (_data: EventInitWorker, _ctx: TGameHandlerContext) => {
  log.debug("=== InitGameWorker");

  const options = Object.assign(_ctx.services.options, _data.options);

  log.debug("== Load Asset");
  _ctx.gameloop.assetLoader = await AssetLoaderOpti.create(options.content === "v1" ? await fetchV1Assets(self.location.origin) : undefined);

  const { world, map, mapGen, persistence, chunkSync, sync, state, worldName } =
    _ctx.services;
  log.debug("== Load Word", _ctx);
  world.init();

  // The map config (iso-config/generator-map/default, or the page's ?map=) before any chunk is made.
  // A saved world (worker started with ?world=<name>) uses its own map files.
  if (worldName !== "default") {
    log.debug("== Load World Map Config", worldName);
    mapGen.setConf(await loadWorldMapConf(self.location.origin, worldName));
  } else {
    log.debug("== Load Map Config", _data.map ?? "default");
    mapGen.setConf(
      await loadMapConf(self.location.origin, _data.map || undefined),
    );
  }

  // The building configs (iso-config/building-config, `game: true`).
  await loadBuildingConfs(self.location.origin, options.content === "v1" ? V1_BUILDINGS_URL : undefined);

  log.debug("== Init Persistence");
  await persistence.init();
  // Local and server dbs level before any chunk reads its saved tiles
  // (skipped when autoSync is off: that world never pushes on its own).
  await sync.syncAtStart();
  chunkSync.open();
  map.getChunk(0, 0); // loads its saved tiles now

  // Send asset groups to main thread for asset browser
  // deno-lint-ignore no-explicit-any
  const assetGroups = _ctx.gameloop.assetLoader.assetList.map((g: any) => ({
    mgroup: g.mgroup,
    group: g.group,
    imgType: g.imgType,
    // deno-lint-ignore no-explicit-any
    images: g.images.map((i: any) => i.label),
  }));
  _ctx.emit("assetGroups", {
    groups: assetGroups,
  });

  const range = (start: number, end: number, step = 1): number[] => {
    return Array.from(
      { length: (end - start) / step + 1 },
      (_, i) => start + i * step,
    );
  };

  // deno-lint-ignore no-constant-condition
  if (true) {
    state.playerState.setCenter(0, 0);

    // ENTITY
    // (the constructor puts the citizen in world.entities)
    range(0, 20).forEach(() => {
      const citizen = new CityEntity(world, map);
      // version 1 lists each citizen twice: it is moved twice per tick, as that page always did
      if (!options.citizenLife) world.entities.push(citizen);
      else citizen.settle(Math.round(Math.random() * 20) - 10, Math.round(Math.random() * 20) - 10);
    });
    // CityEntity2 (v2) was moved to __archive__/iso-game/entity/.
    /*
    range(0, 50).forEach(() => {
      const entity = new CityEntity2(_ctx.world, {
        x: 0 + Math.round(Math.random() * 20) - 20,
        y: 0 + Math.round(Math.random() * 20) - 20,
      });
      _ctx.world.entities.push(entity);
    });
    */
  }

  return true;
});

// -------------------------------------

export interface EventSetCanvasMap extends TBaseMessage<"setOffScreenCanvas"> {
  canvas: OffscreenCanvas;
}

const setOffScreenCanvas: TGameHandlerAction<EventSetCanvasMap> = gameAction<
  EventSetCanvasMap
>(
  "setOffScreenCanvas",
  (data: EventSetCanvasMap, _ctx: TGameHandlerContext) => {
    const canvas = data.canvas as OffscreenCanvas;
    _ctx.gameloop.canvasMap = canvas;
  },
);

// -------------------------------------

export interface EventInitCanvasMap extends TBaseMessage<"initCanvasMap"> {
  mapConf:
    & Partial<IsoConfig>
    & Pick<IsoConfig, "mapGridSize" | "mapGridTileScale" | "mapGridMod">;
  width?: number;
  height?: number;
}

const initCanvasMap: TGameHandlerAction<EventInitCanvasMap> = gameAction<
  EventInitCanvasMap
>("initCanvasMap", (data: EventInitCanvasMap, _ctx: TGameHandlerContext) => {
  log.debug("=== Init Render Worker");

  const isoConf: IsoConfig = {
    mapGridSize: data.mapConf.mapGridSize ?? 40,
    mapGridTileScale: data.mapConf.mapGridTileScale ?? 1.2,
    mapGridMod: data.mapConf.mapGridMod ?? 1,
    showTileBox: data.mapConf.showTileBox ?? true,
    showIsFrise: data.mapConf.showIsFrise ?? true,
    showIsBlock: data.mapConf.showIsBlock ?? true,
    showIsBuilding: data.mapConf.showIsBuilding ?? true,
  };

  _ctx.gameloop.canvasMapDrawer = new CanvasMapDrawers(
    _ctx,
    data.width ? data.width : CANVAS_WIDTH,
    data.height ? data.height : CANVAS_HEIGHT,
    isoConf,
    _ctx.gameloop.assetLoader,
    _ctx.gameloop.canvasMap,
  );

  _ctx.services.state.setIsoConf(isoConf);
});

// -------------------------------------
// -------------------------------------
// -------------------------------------

export const initHandlers = [
  initWorker,
  setOffScreenCanvas,
  initCanvasMap,
] as const;

import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { log } from "@iso-engine/core/log.ts";

// -------------------------------------
export interface EventSetViewLayer extends TBaseMessage<"setIsoConfigLayer"> {
  showIsFrise?: boolean;
  showIsBlock?: boolean;
  showTileBox?: boolean;
  showIsBuilding?: boolean;
}

export const setIsoConfigLayer: TGameHandlerAction<EventSetViewLayer> =
  gameAction<
    EventSetViewLayer
  >(
    "setIsoConfigLayer",
    (data: EventSetViewLayer, _ctx: TGameHandlerContext) => {
      log.debug("setIsoConfigLayer received:", data);

      // Update game state
      const state = _ctx.services.state;
      if (data.showIsFrise !== undefined) {
        state.isoConf.showIsFrise = data.showIsFrise;
      }
      if (data.showIsBlock !== undefined) {
        state.isoConf.showIsBlock = data.showIsBlock;
      }
      if (data.showTileBox !== undefined) {
        state.isoConf.showTileBox = data.showTileBox;
      }
      if (data.showIsBuilding !== undefined) {
        state.isoConf.showIsBuilding = data.showIsBuilding;
      }

      // Update draw context conf (used immediately by render pipeline)
      const drawCtx = _ctx.gameloop.canvasMapDrawer?._drawCtx;
      if (drawCtx) {
        if (data.showIsFrise !== undefined) {
          drawCtx.conf.showIsFrise = data.showIsFrise;
        }
        if (data.showIsBlock !== undefined) {
          drawCtx.conf.showIsBlock = data.showIsBlock;
        }
        if (data.showTileBox !== undefined) {
          drawCtx.conf.showTileBox = data.showTileBox;
        }
        if (data.showIsBuilding !== undefined) {
          drawCtx.conf.showIsBuilding = data.showIsBuilding;
        }
      }
    },
  );

// -------------------------------------
// -------------------------------------
// -------------------------------------

export const viewHandlers = [
  setIsoConfigLayer,
] as const;

/** Show or hide the iso layers (frise, block, tile box, building). */
export const viewFeature = defineFeature({
  id: "view",
  handlers: viewHandlers,
});

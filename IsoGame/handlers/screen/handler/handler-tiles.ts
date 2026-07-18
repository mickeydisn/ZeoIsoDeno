import { TBaseMessage } from "@iso-game/etc/handlers/types/type.ts";
import { InfoCardManager } from "@iso-web/js/menu/infoCard.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "@iso-game/handlers/screen/contexts.ts";

// -------------------------------------------------

export interface EventInfoFPS extends TBaseMessage<"FPS"> {
  fps: number;
}
export const FPS: TScreenHandlerAction<EventInfoFPS> = screenAction<
  EventInfoFPS
>(
  "FPS",
  (data: EventInfoFPS, _ctx: TScreenHandlerContext) => {
    const fpsDisplay = document.getElementById("fps")!;
    fpsDisplay.textContent = `FPS: ${data.fps}`;
  },
);

// -------------------------------------------------

export interface EventInfoCardPositions
  extends TBaseMessage<"infoCardPositions"> {
  cards: {
    cardId: string;
    x: number;
    y: number;
    distance: number;
  }[];
}
export const infoCardPositions: TScreenHandlerAction<EventInfoCardPositions> =
  screenAction<EventInfoCardPositions>(
    "infoCardPositions",
    (data: EventInfoCardPositions, _ctx: TScreenHandlerContext) => {
      InfoCardManager.getInstance().updateAllPos(data.cards);
      // console.warn("==> infoCardPosition", data);
    },
  );

// -------------------------------------------------
// -------------------------------------------------

// -------------------------------------------------

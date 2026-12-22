/** Events of the 2D page's own features: the bag, the day, a tapped thing, a worker error. */
import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import { showDay } from "@game-page/js/hud/dayLabel.ts";
import { showError } from "@game-page/js/hud/errorScreen.ts";
import { save } from "@game-page/js/hud/storage.ts";
import { refreshInventoryDialog } from "@game-page/js/menu/dialogs/inventory/inventoryDialog.ts";
import { screenAction, type TScreenHandlerAction } from "../contexts.ts";
import { pageEvents } from "../pageEvents.ts";
import { screenState } from "../screenState.ts";

type BagChanged = ToScreenMsgOf<"bagChanged">;
export const bagChanged: TScreenHandlerAction<BagChanged> = screenAction<BagChanged>("bagChanged", (data: BagChanged) => {
  screenState.loot = data.bag;
  save("bag", data.bag);
  refreshInventoryDialog();
});

type PlayerAt = ToScreenMsgOf<"playerAt">;
/** A player who comes back stands where it left (read by main.ts at start). */
export const playerAt: TScreenHandlerAction<PlayerAt> = screenAction<PlayerAt>("playerAt", (data: PlayerAt) => {
  save("player", { x: data.x, y: data.y });
});

type NewDay = ToScreenMsgOf<"newDay">;
export const newDay: TScreenHandlerAction<NewDay> = screenAction<NewDay>("newDay", (data: NewDay) => {
  showDay(data.day, data.time, data.text);
});

type Inspected = ToScreenMsgOf<"inspected">;
export const inspected: TScreenHandlerAction<Inspected> = screenAction<Inspected>("inspected", (data: Inspected) => {
  pageEvents.onInspected(data.found);
});

type GameError = ToScreenMsgOf<"gameError">;
export const gameError: TScreenHandlerAction<GameError> = screenAction<GameError>("gameError", (data: GameError) => {
  showError(data.message);
});

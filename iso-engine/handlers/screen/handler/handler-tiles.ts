import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import { InfoCardManager } from "@iso-web/js/menu/infoCard.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "@iso-game/handlers/screen/contexts.ts";
import type { TileInfo } from "@iso-game/map/object/tile.ts";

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
    title?: string;
    itemsBoxId?: string;
    tileX?: number;
    tileY?: number;
  }[];
}
export const infoCardPositions: TScreenHandlerAction<EventInfoCardPositions> =
  screenAction<EventInfoCardPositions>(
    "infoCardPositions",
    (data: EventInfoCardPositions, _ctx: TScreenHandlerContext) => {
      InfoCardManager.getInstance().setWorker(_ctx.worker);
      InfoCardManager.getInstance().updateAllPos(data.cards);
      // console.warn("==> infoCardPosition", data);
    },
  );

// -------------------------------------------------

export interface EventTileInfo extends TBaseMessage<"tileInfo"> {
  tile: TileInfo;
}
export const tileInfo: TScreenHandlerAction<EventTileInfo> = screenAction<
  EventTileInfo
>(
  "tileInfo",
  (data: EventTileInfo, _ctx: TScreenHandlerContext) => {
    const infoCell = document.getElementById("infoCell");
    if (!infoCell) return;

    const { tile } = data;
    if (!tile) return;

    const color = tile.currentColor;
    const colorHex = `#${
      color.slice(0, 3).map((c) => c.toString(16).padStart(2, "0")).join("")
    }`;

    const buildingInfo = tile.wcBuildTile
      ? `<div class="inspect-row"><span class="inspect-label">Building:</span> <span class="inspect-value">${
        tile.wcBuildTile.isFaceConfiguredType || "configured"
      }</span></div>`
      : "";

    // Assets / items on the tile
    const itemsInfo = tile.items && tile.items.length > 0
      ? `<div class="inspect-section">Assets:</div>` +
        tile.items.map((item) =>
          `<div class="inspect-row"><span class="inspect-label">• ${item.t}:</span> <span class="inspect-value">${item.key}</span></div>`
        ).join("")
      : "";

    // Generated assets (from map generation)
    const genItemsInfo = tile.genItems && tile.genItems.length > 0
      ? `<div class="inspect-section">Gen Assets:</div>` +
        tile.genItems.map((item) =>
          `<div class="inspect-row"><span class="inspect-label">• ${item.t}:</span> <span class="inspect-value">${item.key}</span></div>`
        ).join("")
      : "";

    // Entities on the tile
    const entitiesInfo = tile.entities && tile.entities.length > 0
      ? `<div class="inspect-section">Entities:</div>` +
        tile.entities.map((entity) =>
          `<div class="inspect-row"><span class="inspect-label">• ${entity.name}:</span> <span class="inspect-value">${entity.assetkey} (${entity.direction})</span></div>`
        ).join("")
      : "";

    // ItemsBox on the tile
    const itemsBoxInfo = tile.itemsBox
      ? `<div class="inspect-section">ItemsBox:</div>` +
        `<div class="inspect-row"><span class="inspect-label">Title:</span> <span class="inspect-value">${tile.itemsBox.title}</span></div>` +
        `<div class="inspect-row"><span class="inspect-label">Type:</span> <span class="inspect-value">${tile.itemsBox.type}</span></div>` +
        (tile.itemsBox.content?.text
          ? `<div class="inspect-row" style="flex-wrap:wrap;"><span class="inspect-label">Text:</span> <span class="inspect-value">${tile.itemsBox.content.text}</span></div>`
          : "")
      : "";

    infoCell.innerHTML = `
      <div class="inspect-info">
        <div class="inspect-row"><span class="inspect-label">Position:</span> <span class="inspect-value">(${tile.x}, ${tile.y})</span></div>
        <div class="inspect-row"><span class="inspect-label">Level:</span> <span class="inspect-value">${tile.currentLvl}</span></div>
        <div class="inspect-row"><span class="inspect-label">Block:</span> <span class="inspect-value">${
      tile.isBlock ? "Yes" : "No"
    }</span></div>
        <div class="inspect-row"><span class="inspect-label">Frise:</span> <span class="inspect-value">${
      tile.isFrise ? "Yes" : "No"
    }</span></div>
        </div>
    <div class="inspect-info">
        <div class="inspect-row"><span class="inspect-label">Biome:</span> <span class="inspect-value">${tile.biome}</span></div>
        <div class="inspect-row"><span class="inspect-label">Color:</span> <span class="inspect-value" style="color:${colorHex}">${colorHex}</span></div>
        <div class="inspect-row"><span class="inspect-label">Hydro:</span> <span class="inspect-value">${
      tile.fHydro.toFixed(2)
    }</span></div>
        <div class="inspect-row"><span class="inspect-label">Temp:</span> <span class="inspect-value">${
      tile.fTemp.toFixed(2)
    }</span></div>
        <div class="inspect-row"><span class="inspect-label">Peak:</span> <span class="inspect-value">${tile.peakType} (${
      tile.peakValue.toFixed(2)
    })</span></div>

    </div>
    <div class="inspect-info">

      ${buildingInfo}
    </div>
    <div class="inspect-info">
        ${itemsInfo}
    </div>
    <div class="inspect-info">
        ${genItemsInfo}
    </div>
    <div class="inspect-info">
        ${entitiesInfo}
      </div>
    <div class="inspect-info">
        ${itemsBoxInfo}
      </div>
    `;
  },
);

// -------------------------------------------------
// -------------------------------------------------

// -------------------------------------------------

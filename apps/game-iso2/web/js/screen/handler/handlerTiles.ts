import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import { infoCards } from "../../menu/infoCard.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "../contexts.ts";

// -------------------------------------------------

export type EventInfoFPS = ToScreenMsgOf<"FPS">;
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

export type EventInfoCardPositions = ToScreenMsgOf<"infoCardPositions">;
export const infoCardPositions: TScreenHandlerAction<EventInfoCardPositions> =
  screenAction<EventInfoCardPositions>(
    "infoCardPositions",
    (data: EventInfoCardPositions, _ctx: TScreenHandlerContext) => {
      infoCards.setWorker(_ctx.worker);
      infoCards.updateAllPos(data.cards);
      // console.warn("==> infoCardPosition", data);
    },
  );

// -------------------------------------------------

export type EventTileInfo = ToScreenMsgOf<"tileInfo">;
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

    const buildingInfo = tile.buildingTile
      ? `<div class="inspect-row"><span class="inspect-label">Bâtiment :</span> <span class="inspect-value">${
        tile.buildingTile.isFaceConfiguredType || "configured"
      }</span></div>`
      : "";

    // Assets / items on the tile
    const itemsInfo = tile.items && tile.items.length > 0
      ? `<div class="inspect-section">Objets</div>` +
        tile.items.map((item) =>
          `<div class="inspect-row"><span class="inspect-label">• ${item.t}:</span> <span class="inspect-value">${item.key}</span></div>`
        ).join("")
      : "";

    // Generated assets (from map generation)
    const genItemsInfo = tile.genItems && tile.genItems.length > 0
      ? `<div class="inspect-section">Objets de la nature</div>` +
        tile.genItems.map((item) =>
          `<div class="inspect-row"><span class="inspect-label">• ${item.t}:</span> <span class="inspect-value">${item.key}</span></div>`
        ).join("")
      : "";

    // Entities on the tile
    const entitiesInfo = tile.entities && tile.entities.length > 0
      ? `<div class="inspect-section">Habitants et bêtes</div>` +
        tile.entities.map((entity) =>
          `<div class="inspect-row"><span class="inspect-label">• ${entity.name}:</span> <span class="inspect-value">${entity.assetkey} (${entity.direction})</span></div>`
        ).join("")
      : "";

    // ItemsBox on the tile
    const itemsBoxInfo = tile.itemsBox
      ? `<div class="inspect-section">Panneau</div>` +
        `<div class="inspect-row"><span class="inspect-label">Titre :</span> <span class="inspect-value">${tile.itemsBox.title}</span></div>` +
        `<div class="inspect-row"><span class="inspect-label">Genre :</span> <span class="inspect-value">${tile.itemsBox.type}</span></div>` +
        (tile.itemsBox.content?.text
          ? `<div class="inspect-row" style="flex-wrap:wrap;"><span class="inspect-label">Texte :</span> <span class="inspect-value">${tile.itemsBox.content.text}</span></div>`
          : "")
      : "";

    infoCell.innerHTML = `
      <div class="inspect-info">
        <div class="inspect-row"><span class="inspect-label">Case :</span> <span class="inspect-value">(${tile.x}, ${tile.y})</span></div>
        <div class="inspect-row"><span class="inspect-label">Hauteur :</span> <span class="inspect-value">${tile.currentLvl}</span></div>
        <div class="inspect-row"><span class="inspect-label">Bloquée :</span> <span class="inspect-value">${
      tile.isBlock ? "Yes" : "No"
    }</span></div>
        <div class="inspect-row"><span class="inspect-label">Figée :</span> <span class="inspect-value">${
      tile.isFrise ? "Yes" : "No"
    }</span></div>
        </div>
    <div class="inspect-info">
        <div class="inspect-row"><span class="inspect-label">Pays :</span> <span class="inspect-value">${tile.biome}</span></div>
        <div class="inspect-row"><span class="inspect-label">Couleur :</span> <span class="inspect-value" style="color:${colorHex}">${colorHex}</span></div>
        <div class="inspect-row"><span class="inspect-label">Eau :</span> <span class="inspect-value">${
      tile.fHydro.toFixed(2)
    }</span></div>
        <div class="inspect-row"><span class="inspect-label">Chaleur :</span> <span class="inspect-value">${
      tile.fTemp.toFixed(2)
    }</span></div>
        <div class="inspect-row"><span class="inspect-label">Sommet :</span> <span class="inspect-value">${tile.peakType} (${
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

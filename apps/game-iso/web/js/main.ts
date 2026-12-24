import { flyMenuTab } from "@iso-web/js/menu/sections/flyMenu.ts";
import { initHeadMenu } from "@iso-web/js/menu/headMenu.ts";

import { initCanvas, initKeyBoard } from "@iso-web/js/main/keyboard.ts";
import { MenuTab } from "@iso-web/js/menu/headMenu.ts";
import { terrainMenuTab } from "@iso-web/js/menu/sections/terrainMenu.ts";
import { assetMenuTab } from "@iso-web/js/menu/sections/assetMenu.ts";
import { colorMenuTab } from "@iso-web/js/menu/sections/colorMenu.ts";
import { buildingMenuTab } from "@iso-web/js/menu/sections/buildingMenu.ts";
import { potionMenuTab } from "@iso-web/js/menu/sections/potionMenu.ts";
import { viewMenuTab } from "@iso-web/js/menu/sections/viewMenu.ts";
import { showWorldsNotice, worldsMenuTab } from "@iso-web/js/menu/sections/worldsMenu.ts";
import {
  indexScreenHandler,
  ScreenMessageHandler,
} from "@iso-web/js/screen/index.ts";
import { openPageWorld } from "../../../../libs/web/saves/worlds.ts";
import { showWorldTaken } from "../../../../libs/web/saves/worldList.ts";

// ============================================================================
// CREATE WORKER
// ============================================================================

// The world (?world=<name>, else the last one, else the main one), held so that no other page writes over it.
const world = await openPageWorld("iso1");
if (!world.held) await showWorldTaken("en", world.id);
const workerUrl = new URL("./gameWorker.ts", import.meta.url);
workerUrl.searchParams.set("world", world.id);
const gameWorker = new Worker(workerUrl.href, { type: "module" });
const handler = new ScreenMessageHandler({
  tag: "screen",
  worker: gameWorker,
}, indexScreenHandler);

initKeyBoard(gameWorker);
initCanvas(handler);

// ============================================================================
// == INIT
// ============================================================================

// After The Game worker Initialiser . we cant send Shared Array
const callback_initWorker = (_data: any) => {
  console.log("✅ Game Worker initialized!");

  handler.sendMessageWithResponse({
    action: "initCanvasMap",
    mapConf: {
      mapGridSize: 30,
      mapGridTileScale: 1.5,
      mapGridMod: 1,
    },
  });
  // CITY
  // 1200, 500
  /*
  handlers.send({
    action: "gridClick",
    x: 120,
    y: 50,
  });
  */
};

// ============================================================================
// ============================================================================
// == Menu
// ============================================================================

const config_tag: MenuTab[] = [
  flyMenuTab(gameWorker),
  {
    id: "inspect",
    icon: "👀",
    params: [
      {
        id: "inspectInfo",
        type: "div",
        mount: (container) => {
          container.innerHTML = `
            <div id="infoCell">  
              <div class="inspect-empty">Hover over the map to see cell info...</div>
            </div>
            <style>
              #infoCell {
                display: flex;
                font-family: monospace;
                font-size: 0.85rem;
                color: #fff;
                min-width: 220px;
              }
              #infoCell .inspect-empty {
                opacity: 0.5;
                font-size: 0.8rem;
              }
              #infoCell .inspect-info {
                display: flex;
                flex-direction: column;
                gap: 2px;
              }
              #infoCell .inspect-row {
                display: flex;
                gap: 6px;
                align-items: baseline;
              }
              #infoCell .inspect-label {
                opacity: 0.6;
                min-width: 60px;
              }
              #infoCell .inspect-value {
                font-weight: bold;
              }
              #infoCell .inspect-section {
                margin-top: 4px;
                padding-top: 4px;
                border-top: 1px solid rgba(255,255,255,0.15);
                opacity: 0.8;
                font-weight: bold;
              }
            </style>
          `;
        },
      },
    ],
  },
  terrainMenuTab(gameWorker),
  colorMenuTab(gameWorker),
  assetMenuTab(gameWorker, handler),
  buildingMenuTab(gameWorker, handler),
  potionMenuTab(gameWorker),
  viewMenuTab(gameWorker),
  worldsMenuTab({ worker: gameWorker, handler, world: world.id }),
];

const menu = initHeadMenu(gameWorker, { tabs: config_tag, defaultIndex: 1 });

// Hide terrain's "plateau" sub, disable color's "random shade" sub
menu.updateDisplay([
  {
    id: "terrain",
    display: "visible",
    sub: [
      { id: "raise_terrain", display: "visible" },
      { id: "lower_terrain", display: "visible" },
      { id: "flatten", display: "visible" },
      { id: "smooth", display: "visible" },
      { id: "plateau", display: "hidden" },
    ],
  },
  {
    id: "color",
    sub: [
      { id: "ColorRandom", display: "disabled" },
    ],
  },
  { id: "fly", display: "visible" },
]);

// ============================================================================
// ============================================================================
// == LOOP
// ============================================================================

let iFrame = 0;
let _shouldRun = true;

function frameTick() {
  /*
  if (gridMapDrawer) {
    gridMapDrawer.updateGrid();
  }
  */
}

// 🌟 Read Matrix & Update Grid Efficiently
function updateFrame() {
  iFrame = (iFrame + 1) % 1028;
  if (iFrame % 4 == 0) {
    frameTick();
  }
  requestAnimationFrame(updateFrame);
  // setTimeout(updateFrame, 1)
}

// ---------------------------------------------------------------------------

function startLoop() {
  console.log("GameWorker: # START #");
  _shouldRun = true;
  updateFrame();
}

function stopLoop() {
  console.log("GameWorker: # STOP #");
  _shouldRun = false;
}

// Attach Active Page listeners
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    handler.send({ action: "startRender" });
    startLoop();
  } else {
    handler.send({ action: "stopRender" });
    stopLoop();
  }
});

// ============================================================================
// ============================================================================
// ============================================================================
// == Start Drawing and Worker Loop
// ============================================================================
// ?map=<name>: play another map config of iso-config/generator-map (e.g. default-max); absent: default.
const mapParam = new URLSearchParams(location.search).get("map");
await handler.sendMessageWithResponse({ action: "initWorker", ...(mapParam && /^[A-Za-z0-9_-]{1,64}$/.test(mapParam) ? { map: mapParam } : {}) });
await callback_initWorker("");
handler.send({ action: "startRender" });

startLoop();

// What a load of a world has to say, once the page is back.
showWorldsNotice({ worker: gameWorker, handler, world: world.id });

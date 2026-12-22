import { initCanvas, initKeyBoard, pressMove } from "@iso-web/js/main/keyboard.ts";
import { initHeadMenu, type MenuTab } from "@iso-web/js/menu/headMenu.ts";
import { dialogs } from "@iso-web/js/menu/dialog.ts";
import { flyMenuTab } from "@iso-web/js/menu/sections/flyMenu.ts";
import { inspectMenuTab } from "@iso-web/js/menu/sections/inspectMenu.ts";
import { terrainMenuTab } from "@iso-web/js/menu/sections/terrainMenu.ts";
import { assetMenuTab } from "@iso-web/js/menu/sections/assetMenu.ts";
import { colorMenuTab } from "@iso-web/js/menu/sections/colorMenu.ts";
import { buildingMenuTab } from "@iso-web/js/menu/sections/buildingMenu.ts";
import { potionMenuTab } from "@iso-web/js/menu/sections/potionMenu.ts";
import { viewMenuTab } from "@iso-web/js/menu/sections/viewMenu.ts";
import { openInventoryDialog } from "@iso-web/js/menu/dialogs/inventory/inventoryDialog.ts";
import { fetchBuildingConfigList } from "@iso-web/js/menu/dialogs/building/fetch.ts";
import { selectBuilding } from "@iso-web/js/menu/dialogs/building/post.ts";
import { BrushMemory } from "@iso-web/js/control/brushMemory.ts";
import { toolController } from "@iso-web/js/control/toolController.ts";
import { installErrorScreen, showError } from "@iso-web/js/hud/errorScreen.ts";
import { savedTime } from "@iso-web/js/hud/dayLabel.ts";
import { initHudBar } from "@iso-web/js/hud/hudBar.ts";
import { closeInspect, showInspected } from "@iso-web/js/hud/inspectPanel.ts";
import { initMinimap } from "@iso-web/js/hud/minimap.ts";
import { initPlayerMode, type Mode, savedMode } from "@iso-web/js/hud/playerMode.ts";
import { initRotateHint } from "@iso-web/js/hud/rotateHint.ts";
import { showStartPanel } from "@iso-web/js/hud/startPanel.ts";
import { load } from "@iso-web/js/hud/storage.ts";
import { initTooltips } from "@iso-web/js/hud/tooltip.ts";
import { initTouchPad } from "@iso-web/js/hud/touchPad.ts";
import { indexScreenHandler, ScreenMessageHandler } from "@iso-web/js/screen/index.ts";
import { pageEvents } from "@iso-web/js/screen/pageEvents.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

// ============================================================================
// CREATE WORKER
// ============================================================================

const gameWorker = new Worker(
  new URL("./gameWorker.ts", import.meta.url).href,
  { type: "module" },
);
installErrorScreen(gameWorker);
const handler = new ScreenMessageHandler({
  tag: "screen",
  worker: gameWorker,
}, indexScreenHandler);

initKeyBoard(gameWorker);
initCanvas(handler);
initTooltips();

// ============================================================================
// == Menu
// ============================================================================

const tabs: MenuTab[] = [
  flyMenuTab(gameWorker),
  inspectMenuTab(),
  terrainMenuTab(),
  colorMenuTab(),
  assetMenuTab(gameWorker),
  buildingMenuTab(gameWorker, handler),
  potionMenuTab(gameWorker),
  viewMenuTab(gameWorker),
];

const post = (message: { action: string }) => gameWorker.postMessage(message);
const controller = toolController(post, new BrushMemory(localStorage), () => {
  dialogs.close();
  closeInspect();
});
const menu = initHeadMenu({ tabs, defaultIndex: 1, onSelect: controller.onSelect, onParam: controller.onParam });

// Hide terrain's "plateau" sub, disable color's "random shade" sub
menu.updateDisplay([
  { id: "terrain", sub: [{ id: "plateau", display: "hidden" }] },
  { id: "color", sub: [{ id: "ColorRandom", display: "disabled" }] },
]);

// ============================================================================
// == Player mode, HUD
// ============================================================================

/** Play: no editing menu and no tool (a tap inspects). Create: the menus, and their tool again. */
function applyMode(mode: Mode) {
  menu.setVisible(mode === "create");
  dialogs.close();
  closeInspect();
  if (mode === "play") post(msgToWorker.setActiveTool({ toolId: "" }));
  else menu.select(menu.getState().activeTab);
}

const playerMode = initPlayerMode(savedMode() ?? "create", applyMode);
initHudBar(playerMode.button, () => openInventoryDialog(gameWorker), () => showStartPanel(playerMode.set));
initTouchPad(pressMove);
initRotateHint();

pageEvents.onInspected = (found) =>
  showInspected(found, {
    buildSame: async (config) => {
      const known = (await fetchBuildingConfigList()).find((c) => c.id === config);
      selectBuilding(config, known?.name ?? config);
      if (playerMode.get() === "play") playerMode.set("create");
      menu.select("building", "place");
    },
    goTo: (x, y) => post(msgToWorker.setCenter({ x, y })),
  });

// Attach Active Page listeners
document.addEventListener("visibilitychange", () => {
  handler.send({ action: document.visibilityState === "visible" ? "startRender" : "stopRender" });
});

// ============================================================================
// == Start Drawing and Worker Loop
// ============================================================================
// ?map=<name>: play another map config of iso-config/generator-map (e.g. default-max); absent: default.
const mapParam = new URLSearchParams(location.search).get("map");
const map = mapParam && /^[A-Za-z0-9_-]{1,64}$/.test(mapParam) ? { map: mapParam } : {};
const startTimer = setTimeout(() => showError("The game is taking too long to start. Is the server running?"), 60_000);
await handler.sendMessageWithResponse({ action: "initWorker", ...map });
clearTimeout(startTimer);
await handler.sendMessageWithResponse({
  action: "initCanvasMap",
  mapConf: { mapGridSize: 30, mapGridTileScale: 1.5, mapGridMod: 1 },
});
handler.send({ action: "setBag", bag: load("bag", null) });
handler.send({ action: "setClock", time: savedTime() });
handler.send({ action: "startRender" });
if (playerMode.get() === "play") post(msgToWorker.setActiveTool({ toolId: "" }));
initMinimap(gameWorker, handler);
if (!savedMode()) showStartPanel(playerMode.set);
document.body.dataset.ready = "1";

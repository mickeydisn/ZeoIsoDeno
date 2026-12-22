import { initCanvas, initKeyBoard, pressMove } from "@game-page/js/main/keyboard.ts";
import { initHeadMenu, type MenuTab } from "@game-page/js/menu/headMenu.ts";
import { dialogs } from "@game-page/js/menu/dialog.ts";
import { flyMenuTab } from "@game-page/js/menu/sections/flyMenu.ts";
import { inspectMenuTab } from "@game-page/js/menu/sections/inspectMenu.ts";
import { terrainMenuTab } from "@game-page/js/menu/sections/terrainMenu.ts";
import { assetMenuTab } from "@game-page/js/menu/sections/assetMenu.ts";
import { colorMenuTab } from "@game-page/js/menu/sections/colorMenu.ts";
import { buildingMenuTab } from "@game-page/js/menu/sections/buildingMenu.ts";
import { potionMenuTab } from "@game-page/js/menu/sections/potionMenu.ts";
import { viewMenuTab } from "@game-page/js/menu/sections/viewMenu.ts";
import { openInventoryDialog } from "@game-page/js/menu/dialogs/inventory/inventoryDialog.ts";
import { fetchBuildingConfigList } from "@game-page/js/menu/dialogs/building/fetch.ts";
import { selectBuilding } from "@game-page/js/menu/dialogs/building/post.ts";
import { BrushMemory } from "@game-page/js/control/brushMemory.ts";
import { toolController } from "@game-page/js/control/toolController.ts";
import { installErrorScreen, showError } from "@game-page/js/hud/errorScreen.ts";
import { savedTime } from "@game-page/js/hud/dayLabel.ts";
import { initHudBar } from "@game-page/js/hud/hudBar.ts";
import { closeInspect, showInspected } from "@game-page/js/hud/inspectPanel.ts";
import { initMinimap } from "@game-page/js/hud/minimap.ts";
import { initPlayerMode, type Mode, savedMode } from "@game-page/js/hud/playerMode.ts";
import { initRotateHint } from "@game-page/js/hud/rotateHint.ts";
import { showStartPanel } from "@game-page/js/hud/startPanel.ts";
import { load } from "@game-page/js/hud/storage.ts";
import { initTooltips } from "@game-page/js/hud/tooltip.ts";
import { initTouchPad } from "@game-page/js/hud/touchPad.ts";
import { indexScreenHandler, ScreenMessageHandler } from "@game-page/js/screen/index.ts";
import { pageEvents } from "@game-page/js/screen/pageEvents.ts";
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
// no answer to wait for: the worker reads the messages in order
handler.send({ action: "initCanvasMap", mapConf: { mapGridSize: 30, mapGridTileScale: 1.5, mapGridMod: 1 } });
// back where the player left (the worker starts at 0, 0)
const left = load<{ x: number; y: number } | null>("player", null);
if (left && Number.isFinite(left.x) && Number.isFinite(left.y)) post(msgToWorker.setCenter(left));
handler.send({ action: "setBag", bag: load("bag", null) });
handler.send({ action: "setClock", time: savedTime() });
handler.send({ action: "startRender" });
if (playerMode.get() === "play") post(msgToWorker.setActiveTool({ toolId: "" }));
initMinimap(gameWorker, handler);
if (!savedMode()) showStartPanel(playerMode.set);
document.body.dataset.ready = "1";

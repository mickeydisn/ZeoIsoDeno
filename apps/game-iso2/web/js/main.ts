// first: the saves and settings of this game have their own prefix
import "./play/saveMenu/saves.ts";
import { initCanvas, initKeyBoard, pressMove } from "./page/keyboard.ts";
import { initHeadMenu, type MenuTab } from "./page/menu/headMenu.ts";
import { dialogs } from "./page/menu/dialog.ts";
import { flyMenuTab } from "./page/menu/sections/flyMenu.ts";
import { inspectMenuTab } from "./page/menu/sections/inspectMenu.ts";
import { terrainMenuTab } from "./page/menu/sections/terrainMenu.ts";
import { assetMenuTab } from "./page/menu/sections/assetMenu.ts";
import { colorMenuTab } from "./page/menu/sections/colorMenu.ts";
import { buildingMenuTab } from "./page/menu/sections/buildingMenu.ts";
import { potionMenuTab } from "./page/menu/sections/potionMenu.ts";
import { viewMenuTab } from "./page/menu/sections/viewMenu.ts";
import { openInventoryDialog } from "./page/menu/dialogs/inventory/inventoryDialog.ts";
import { fetchBuildingConfigList } from "./page/menu/dialogs/building/fetch.ts";
import { selectBuilding } from "./page/menu/dialogs/building/post.ts";
import { BrushMemory } from "./page/control/brushMemory.ts";
import { toolController } from "./page/control/toolController.ts";
import { installErrorScreen, showError } from "./page/hud/errorScreen.ts";
import { savedTime } from "./page/hud/dayLabel.ts";
import { initHudBar } from "./page/hud/hudBar.ts";
import { closeInspect, showInspected } from "./page/hud/inspectPanel.ts";
import { initMinimap } from "./page/hud/minimap.ts";
import { initPlayerMode, type Mode, savedMode } from "./page/hud/playerMode.ts";
import { initRotateHint } from "./page/hud/rotateHint.ts";
import { showStartPanel } from "./page/hud/startPanel.ts";
import { load, playerKey, setPlayerKey } from "./page/hud/storage.ts";
import { worldsMenuTab } from "./page/menu/sections/worldsMenu.ts";
import { openPageWorld } from "../../../../libs/web/saves/worlds.ts";
import { showWorldTaken } from "../../../../libs/web/saves/worldList.ts";
import { initTooltips } from "./page/hud/tooltip.ts";
import { initTouchPad } from "./page/hud/touchPad.ts";
import { indexScreenHandler, ScreenMessageHandler } from "./page/screen/index.ts";
import { pageEvents } from "./page/screen/pageEvents.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";
import { GAME2_OPTIONS } from "@iso-game/protocol/gameOptions.ts";

// ============================================================================
// CREATE WORKER
// ============================================================================

// The world (?world=<name>, else the last one, else "iso2"), held so that no other page writes over it.
const world = await openPageWorld("creation");
if (!world.held) await showWorldTaken("fr", world.id);
const workerUrl = new URL("./gameWorker.ts?world=iso2", import.meta.url);
workerUrl.searchParams.set("world", world.id);
const gameWorker = new Worker(workerUrl.href, { type: "module" });
// where the player stands is remembered for each world
setPlayerKey(world.id);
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
  worldsMenuTab(world.id, handler),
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
const startTimer = setTimeout(() => showError("Le jeu est long à démarrer. Le serveur est-il lancé ?"), 60_000);
await handler.sendMessageWithResponse({ action: "initWorker", ...map, options: GAME2_OPTIONS });
clearTimeout(startTimer);
// no answer to wait for: the worker reads the messages in order
handler.send({ action: "initCanvasMap", mapConf: { mapGridSize: 30, mapGridTileScale: 1.5, mapGridMod: 1 } });
// back where the player left (the worker starts at 0, 0)
const left = load<{ x: number; y: number } | null>(playerKey(), null);
if (left && Number.isFinite(left.x) && Number.isFinite(left.y)) post(msgToWorker.setCenter(left));
handler.send({ action: "setBag", bag: load("bag", null) });
handler.send({ action: "setClock", time: savedTime() });
handler.send({ action: "startRender" });
if (playerMode.get() === "play") post(msgToWorker.setActiveTool({ toolId: "" }));
initMinimap(gameWorker, handler);
if (!savedMode()) showStartPanel(playerMode.set);
document.body.dataset.ready = "1";

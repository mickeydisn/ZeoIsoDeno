import { KEY_BIND as keyBind, msgToWorker } from "@iso-game/protocol/index.ts";
import type { ScreenMessageHandler } from "@game-page/js/screen/index.ts";

const keyCheck: Record<string, boolean> = {};

/** A move held by something else than the keyboard (the touch arrows). */
export const pressMove = (move: keyof typeof keyBind, down: boolean) => {
  keyCheck[keyBind[move][0]] = down;
};

// Main thread (e.g., main.ts)
export const initKeyBoard = (gameWorker: Worker) => {
  // Listen to keyboard input
  globalThis.addEventListener("keydown", (event) => {
    // typing in a text field must not walk the player
    if ((event.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
    keyCheck[event.key] = true;
  });

  globalThis.addEventListener("keyup", (event) => {
    keyCheck[event.key] = false;
  });

  // Update player position based on input
  function updatePlayerPosition() {
    const keys = {
      up: keyBind.up.map((k) => keyCheck[k]).includes(true),
      down: keyBind.down.map((k) => keyCheck[k]).includes(true),
      left: keyBind.left.map((k) => keyCheck[k]).includes(true),
      right: keyBind.right.map((k) => keyCheck[k]).includes(true),
    };

    if (keys.down || keys.left || keys.right || keys.up) {
      // Send the updated player position to the worker (GameWorker)
      gameWorker.postMessage(msgToWorker.updateKeyboard({ keys }));
    }
  }

  // Call the update loop
  setInterval(updatePlayerPosition, 16 * 2); // Update at ~60 FPS
};

/* */
// ============================================================================
// CREATE SHARE ELEMENT
// ============================================================================
// Main thread (e.g., main.ts)
export const initCanvas = (handlers: ScreenMessageHandler) => {
  // Canvas For display Map
  const canvasImageMap = document.getElementById(
    "map-image",
  ) as HTMLCanvasElement;

  // Sync Canva with the worker
  const offscreen = canvasImageMap.transferControlToOffscreen();
  handlers.sendDataSync({
    action: "setOffScreenCanvas",
    canvas: offscreen,
  }, [offscreen]);
  /*
  // Sync Canva with the worker
  handlers.sendDataSync({
    action: "setOffScreenRender", canvas: offscreen,
  }, [offscreen]);
  */

  // Mouse tracking - send raw coordinates to worker
  canvasImageMap.addEventListener("mousemove", (e) => {
    const rect = canvasImageMap.getBoundingClientRect();
    handlers.send({
      action: "mouseMove",
      x: Math.floor(e.clientX - rect.left),
      y: Math.floor(e.clientY - rect.top),
    });
  });

  // Mouse tracking - send raw coordinates to worker
  canvasImageMap.addEventListener("click", (e) => {
    const rect = canvasImageMap.getBoundingClientRect();
    console.log("Mouse Click");
    handlers.send({
      action: "mouseClick",
      x: Math.floor(e.clientX - rect.left),
      y: Math.floor(e.clientY - rect.top),
    });
  });
};

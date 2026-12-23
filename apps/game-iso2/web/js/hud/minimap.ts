/** The minimap, top right: the land around the player, two zoom buttons, a tap walks there. */
import { msgToWorker, type Minimap } from "@iso-game/protocol/index.ts";
import type { ScreenMessageHandler } from "../screen/index.ts";
import { el } from "../menu/head/dom.ts";
import { CELL_PX, drawMinimap, tileAtPoint } from "./minimapView.ts";
import { load, save } from "./storage.ts";

const STEPS = [1, 2, 4, 8];
const PERIOD_MS = 500;

export function initMinimap(worker: Worker, handler: ScreenMessageHandler): void {
  let step = STEPS.includes(load("zoom", 2)) ? load("zoom", 2) : 2;
  let shown: Minimap | null = null;
  const size = 41 * CELL_PX;
  const canvas = el("canvas", { id: "minimap", width: String(size), height: String(size), title: "Petite carte : clique pour y aller", "aria-label": "Petite carte" });
  const zoom = (delta: number) => {
    step = STEPS[Math.min(STEPS.length - 1, Math.max(0, STEPS.indexOf(step) + delta))];
    save("zoom", step);
    refresh();
  };
  const button = (text: string, title: string, delta: number) => {
    const b = el("button", { class: "hud-btn", title, "aria-label": title }, text);
    b.addEventListener("click", () => zoom(delta));
    return b;
  };
  document.body.appendChild(el("div", { id: "minimapBox" }, canvas, el("div", { class: "hud-row" }, button("+", "Plus près", -1), button("−", "Plus loin", 1))));

  canvas.addEventListener("click", (e) => {
    if (!shown) return;
    const rect = canvas.getBoundingClientRect();
    const tile = tileAtPoint(shown, (e.clientX - rect.left) * size / rect.width, (e.clientY - rect.top) * size / rect.height);
    worker.postMessage(msgToWorker.setCenter(tile));
  });

  let waiting = false;
  async function refresh() {
    if (waiting || document.hidden) return;
    waiting = true;
    try {
      const answer = await handler.sendMessageWithResponse({ action: "getMinimap", step }) as { result?: Minimap };
      if (answer.result) {
        shown = answer.result;
        drawMinimap(canvas.getContext("2d")!, shown);
      }
    } finally {
      waiting = false;
    }
  }
  setInterval(refresh, PERIOD_MS);
  refresh();
}

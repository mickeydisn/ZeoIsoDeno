/** "Mondes" menu tab: the worlds of this browser, those of the creation mode; open one, make, rename or erase. */
import type { MenuTab } from "../head/types.ts";
import { el } from "../head/dom.ts";
import { dialogs } from "../dialog.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";
import type { ScreenMessageHandler } from "../../screen/index.ts";
import { worldList } from "../../../../../../../libs/web/saves/worldList.ts";
import { worldUrl } from "../../../../../../../libs/web/saves/worlds.ts";

export const worldsMenuTab = (current: string, handler: ScreenMessageHandler): MenuTab => {
  /** The world shown is written down first. */
  async function go(id: string): Promise<void> {
    const written = await Promise.race([
      handler.sendMessageWithResponse(msgToWorker.saveNow({})).then(() => true),
      new Promise<false>((resolve) => setTimeout(() => resolve(false), 5000)),
    ]);
    if (!written) throw new Error("le monde ouvert n'a pas pu être écrit. Réessaie dans un instant.");
    location.assign(worldUrl(id));
  }
  function open(): void {
    const { body } = dialogs.setPanel("Mondes");
    body.append(worldList({ lang: "fr", current, open: go }));
    dialogs.open();
  }
  return {
    id: "worlds",
    icon: { svg: "map" },
    label: "Mondes",
    sub: [{
      id: "list",
      icon: { svg: "map" },
      label: "Mes mondes",
      callback_select: open,
      params: [{
        id: "worlds_card",
        type: "div",
        mount: (container) => {
          const button = el("button", { class: "hm-chip", title: "La liste des mondes" }, "Ouvrir la liste");
          button.addEventListener("click", open);
          container.appendChild(button);
        },
      }],
    }],
  };
};

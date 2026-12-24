/**
 * Worlds Menu Tab: the worlds of this browser, and their saved games.
 * Picking the tab opens the dialog (../dialogs/worlds/); the chip opens it again.
 */
import type { MenuTab } from "../headMenu.ts";
import { openWorldsDialog } from "../dialogs/worlds/worldsDialog.ts";
import { type Game, takeNotice } from "../dialogs/worlds/worldsGame.ts";

export const worldsMenuTab = (game: Game): MenuTab => {
  const open = () => openWorldsDialog(game);
  return {
    id: "worlds",
    icon: "💾",
    sub: [
      {
        id: "save_load",
        icon: "💾",
        callback_select: open,
        params: [
          {
            id: "worlds_open",
            type: "div",
            mount: (container) => {
              container.innerHTML = `<button type="button" class="hm-chip"><span class="hm-chip-label">Worlds:</span><span class="hm-chip-name">Open / Save / Load</span></button>`;
              container.querySelector("button")!.addEventListener("click", open);
            },
          },
        ],
      },
    ],
  };
};

/** After a load has reloaded the page: back on this tab, with what happened. */
export function showWorldsNotice(game: Game): void {
  const notice = takeNotice();
  if (!notice) return;
  document.querySelector<HTMLElement>('#HeadMenuIcons [data-tab-id="worlds"]')?.click();
  openWorldsDialog(game, notice);
}

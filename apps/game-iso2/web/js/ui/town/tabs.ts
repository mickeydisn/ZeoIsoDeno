/**
 * The tabs of the window "Ville" that come from elsewhere. Add one to `extraTabs`: it takes its place between
 * "Aperçu" and "Production", in the order of the list. townWindow.ts draws them.
 */
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { mayorTab } from "./mayorTab.ts";
import { peopleTab } from "./peopleTab.ts";

export interface TownTabDef {
  /** "habitants": the line of "Aperçu" on the inhabitants leads to it. */
  id: string;
  label: string;
  /**
   * What the tab shows, called again when `stamp` changes (without `stamp`: at each look, about once a second) and
   * after `again()`. The same elements given back are left where they are. A button with `data-k` keeps the focus
   * when it is made again. `show`: goes to another tab.
   */
  body(host: WindowHost, again: () => void, show: (tab: string) => void): (HTMLElement | null)[];
  stamp?(host: WindowHost): unknown;
  /** False: no tab. */
  visible?(host: WindowHost): boolean;
}

/** `send`: "Envoyer du monde" to these posts. */
export const extraTabs = (send: (ids: number[]) => void): TownTabDef[] => [peopleTab(undefined, send), mayorTab()];

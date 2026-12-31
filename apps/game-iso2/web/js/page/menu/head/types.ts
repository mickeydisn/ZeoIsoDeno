/** What the head menu is made of: its tabs, tools and settings, and the callbacks of the page. */

import type { IconName } from "../../../../../../../libs/web/gameUi/kit/icons.ts";

export type DisplayState = "visible" | "disabled" | "hidden";

/**
 * Icon of a tab / sub-tool.
 * `svg`: a drawing of the interface's own set (ui/icons.ts), the usual case; a picture file; or a word.
 */
export type MenuIcon = { svg: IconName } | string | { src: string; alt?: string };

export interface ParamConfig {
  id: string;
  type: "range" | "color" | "div";
  /** Tooltip and accessible name (default: the id). */
  label?: string;
  default?: number | string;
  min?: number;
  max?: number;
  step?: number;
  callback_change?: (value: number | string) => void;
  // for type "div": dev mounts content into the returned element
  mount?: (container: HTMLElement) => void;
}

export interface SubTool {
  id: string;
  icon: MenuIcon;
  /** Tooltip and accessible name. */
  label?: string;
  /** The word under the icon, when the name is too long for it. */
  short?: string;
  /** The engine tool this button activates (the page posts it, see control/toolController.ts). */
  toolId?: string;
  display?: DisplayState;
  usesBrushSize?: boolean;
  callback_select?: () => void;
  params?: ParamConfig[];
}

export interface MenuTab {
  id: string;
  icon: MenuIcon;
  label?: string;
  display?: DisplayState;
  sub?: SubTool[];
  params?: ParamConfig[];
}

/** Everything the menu shows: one object, the DOM is drawn from it. */
export interface MenuState {
  activeTab: string;
  /** Tab id → id of its chosen sub-tool. */
  activeSub: Record<string, string>;
  /** "tab" or "tab/sub" → state set by `updateDisplay` (or the config). */
  display: Record<string, DisplayState>;
  /** "tab/scope/param" → current value (scope: "tab" or a sub id). */
  params: Record<string, number | string>;
}

export interface SelectEvent {
  tab: MenuTab;
  sub: SubTool | null;
  menu: HeadMenu;
}

export interface ParamEvent {
  tab: MenuTab;
  sub: SubTool | null;
  /** "tab" or the sub id the setting belongs to. */
  scope: string;
  id: string;
  value: number | string;
}

export interface HeadMenuConfig {
  tabs: MenuTab[];
  defaultIndex?: number;
  mountTo?: HTMLElement;
  /** Arrows / swipes loop from last to first (and back). Default false. */
  wrap?: boolean;
  /** A tool was chosen (or tapped again). */
  onSelect?: (event: SelectEvent) => void;
  /** A setting has a value to apply (changed, or its tool was just chosen). */
  onParam?: (event: ParamEvent) => void;
}

// Partial update shape — only ids + display needed
export interface DisplayUpdateSub {
  id: string;
  display?: DisplayState;
}
export interface DisplayUpdateTab {
  id: string;
  display?: DisplayState;
  sub?: DisplayUpdateSub[];
}

export interface HeadMenu {
  updateDisplay(updates: DisplayUpdateTab[]): void;
  /** Choose a tab, and a tool of it. */
  select(tabId: string, subId?: string): void;
  /** Put a value in a setting's control (no callback is called). */
  setParam(tabId: string, scope: string, id: string, value: number | string): void;
  getState(): MenuState;
  /** Hide or show the whole menu (player mode). */
  setVisible(visible: boolean): void;
  destroy(): void;
}

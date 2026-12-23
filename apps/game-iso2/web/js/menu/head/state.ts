/** The logic of the head menu, without the DOM: what is shown, what can be chosen, where an arrow goes. */
import type { DisplayState, DisplayUpdateTab, MenuState, MenuTab } from "./types.ts";

export const duplicates = (ids: string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

export const paramKey = (tabId: string, scope: string, id: string) => `${tabId}/${scope}/${id}`;

const displayKey = (tabId: string, subId?: string) => subId === undefined ? tabId : `${tabId}/${subId}`;

export const displayOf = (s: MenuState, tabId: string, subId?: string): DisplayState =>
  s.display[displayKey(tabId, subId)] ?? "visible";

/** The state at start: the config's display and param values, the first sub of each tab. */
export function initialState(tabs: MenuTab[], defaultIndex: number): MenuState {
  const state: MenuState = { activeTab: tabs[defaultIndex]?.id ?? tabs[0]?.id ?? "", activeSub: {}, display: {}, params: {} };
  for (const tab of tabs) {
    if (tab.sub?.length) state.activeSub[tab.id] = tab.sub[0].id;
    const scoped = [["tab", tab.params ?? []] as const, ...(tab.sub ?? []).map((s) => [s.id, s.params ?? []] as const)];
    for (const [scope, params] of scoped) {
      for (const p of params) {
        if (p.type === "div") continue;
        state.params[paramKey(tab.id, scope, p.id)] = p.default ?? (p.type === "range" ? 0 : "#000000");
      }
    }
  }
  applyUpdates(state, tabs, []);
  return state;
}

/** `updateDisplay`: anything not mentioned goes back to the config's value. Returns the unknown ids. */
export function applyUpdates(state: MenuState, tabs: MenuTab[], updates: DisplayUpdateTab[]): string[] {
  const unknown: string[] = [];
  for (const u of updates) {
    const tab = tabs.find((t) => t.id === u.id);
    if (!tab) unknown.push(`unknown tab id "${u.id}"`);
    else {
      for (const s of u.sub ?? []) {
        if (!tab.sub?.some((x) => x.id === s.id)) unknown.push(`unknown sub id "${s.id}" in tab "${tab.id}"`);
      }
    }
  }
  for (const tab of tabs) {
    const u = updates.find((x) => x.id === tab.id);
    state.display[tab.id] = u?.display ?? tab.display ?? "visible";
    for (const sub of tab.sub ?? []) {
      state.display[displayKey(tab.id, sub.id)] = u?.sub?.find((s) => s.id === sub.id)?.display ?? sub.display ?? "visible";
    }
  }
  return unknown;
}

export const usableTabs = (s: MenuState, tabs: MenuTab[]): string[] =>
  tabs.filter((t) => displayOf(s, t.id) === "visible").map((t) => t.id);

export const usableSubs = (s: MenuState, tab: MenuTab): string[] =>
  (tab.sub ?? []).filter((x) => displayOf(s, tab.id, x.id) === "visible").map((x) => x.id);

/** The next id from `current` in `list` (null: nowhere to go). */
export function step(list: string[], current: string, delta: number, wrap: boolean): string | null {
  if (!list.length) return null;
  const pos = list.indexOf(current);
  if (pos === -1) return list[0];
  let next = pos + delta;
  if (wrap) next = (next + list.length) % list.length;
  if (next < 0 || next >= list.length || list[next] === current) return null;
  return list[next];
}

/** Which arrows are greyed out. */
export function arrowsOff(list: string[], current: string, wrap: boolean): { left: boolean; right: boolean } {
  const pos = list.indexOf(current);
  const single = list.length <= 1;
  return { left: single || (!wrap && pos <= 0), right: single || (!wrap && pos >= list.length - 1) };
}

/** If the tool of a tab is not usable any more, take the first usable one. True when it changed. */
export function fixActiveSub(s: MenuState, tab: MenuTab): boolean {
  if (!tab.sub?.length) return false;
  const usable = usableSubs(s, tab);
  if (!usable.length || usable.includes(s.activeSub[tab.id])) return false;
  s.activeSub[tab.id] = usable[0];
  return true;
}

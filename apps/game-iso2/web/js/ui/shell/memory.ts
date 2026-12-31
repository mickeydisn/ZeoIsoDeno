/** How each building was left, for the life of the page: the last tab of its kind, and its own scroll. */
const tabs = new Map<string, string>();
const scrolls = new Map<number, { tab: string; top: number }>();

export function leave(kind: string, id: number, tab: string, top: number): void {
  if (!tab) return;
  tabs.set(kind, tab);
  scrolls.set(id, { tab, top });
}

/** `carried`: the tab of the window it takes the place of, tried first. */
export const comeBack = (kind: string, id: number, carried = ""): { prefer: string[]; restore?: { tab: string; top: number } } =>
  ({ prefer: [carried, tabs.get(kind) ?? ""].filter(Boolean), restore: scrolls.get(id) });

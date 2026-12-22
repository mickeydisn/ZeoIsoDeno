/**
 * The head menu: a bar of tabs at the top, the tools and settings of the active tab at the bottom.
 * It knows nothing of the game: the page is told by `onSelect` / `onParam` (control/toolController.ts).
 * State and rules: head/state.ts; elements: head/render.ts; styles: styles/headMenu*.css.
 */
import { applyDisplay, attachSwipe, updateFade } from "./head/dom.ts";
import { setParamValue } from "./head/params.ts";
import { render, tabName } from "./head/render.ts";
import * as S from "./head/state.ts";
import type { DisplayUpdateTab, HeadMenu, HeadMenuConfig, MenuTab, ParamConfig, SubTool } from "./head/types.ts";

export type * from "./head/types.ts";

export const initHeadMenu = (config: HeadMenuConfig): HeadMenu => {
  const { tabs, defaultIndex = 0, mountTo = document.body, wrap = false } = config;

  // ── Config checks (ids are used for lookup: they must be unique) ──
  const dupTabs = S.duplicates(tabs.map((t) => t.id));
  if (dupTabs.length) console.warn(`[HeadMenu] duplicate tab id(s): ${dupTabs.join(", ")}`);
  for (const tab of tabs) {
    const dups = S.duplicates((tab.sub ?? []).map((s) => s.id));
    if (dups.length) console.warn(`[HeadMenu] tab "${tabName(tab)}" has duplicate sub id(s): ${dups.join(", ")}`);
  }

  document.getElementById("HeadMenuRoot")?.remove();
  const state = S.initialState(tabs, defaultIndex);
  const abort = new AbortController();
  const { signal } = abort;

  const activeTab = () => tabs.find((t) => t.id === state.activeTab);
  const activeSub = (tab: MenuTab): SubTool | null => tab.sub?.find((s) => s.id === state.activeSub[tab.id]) ?? null;

  const changed = (tab: MenuTab, scope: string, param: ParamConfig, value: number | string) => {
    state.params[S.paramKey(tab.id, scope, param.id)] = value;
    param.callback_change?.(value);
    config.onParam?.({ tab, sub: activeSub(tab), scope, id: param.id, value });
  };

  const views = render(tabs, state, changed);
  mountTo.appendChild(views.root);
  for (const { param, container } of views.mounts) param.mount!(container);

  // ── Height of the floating settings strip, for the dialog (dialogFrame.css) ──
  const updateFloatHeight = () => {
    const area = views.sections.get(state.activeTab)?.matches(".has-sub")
      ? views.sections.get(state.activeTab)!.querySelector<HTMLElement>(".hm-params:not(.is-empty)")
      : null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const h = area ? area.offsetHeight + 0.4 * rem : 0; // 0.4rem = CSS gap
    document.documentElement.style.setProperty("--menu-float-h", `${h}px`);
  };
  const refreshFades = () =>
    requestAnimationFrame(() => {
      views.paramAreas.forEach(updateFade);
      updateFloatHeight();
    });
  globalThis.addEventListener("resize", refreshFades, { signal });
  // div params mount async and can change size later
  const resize = new ResizeObserver(refreshFades);
  for (const area of views.paramAreas) {
    resize.observe(area);
    area.addEventListener("scroll", () => updateFade(area), { passive: true, signal });
  }

  // ── Drawing from the state ────────────────────────────────
  const syncHead = () => {
    const usable = S.usableTabs(state, tabs);
    for (const lbl of views.icons.querySelectorAll<HTMLElement>("[data-tab-id]")) {
      const id = lbl.dataset.tabId!;
      applyDisplay(lbl, S.displayOf(state, id));
      lbl.classList.toggle("is-checked", id === state.activeTab);
      lbl.setAttribute("aria-pressed", String(id === state.activeTab));
    }
    for (const [id, section] of views.sections) section.classList.toggle("is-active", id === state.activeTab);
    const off = S.arrowsOff(usable, state.activeTab, wrap);
    document.getElementById("HeadMenuSelectLeft")?.classList.toggle("hm-disabled", off.left);
    document.getElementById("HeadMenuSelectRight")?.classList.toggle("hm-disabled", off.right);
  };

  const syncSubs = (tab: MenuTab) => {
    const section = views.sections.get(tab.id)!;
    const current = state.activeSub[tab.id];
    for (const lbl of section.querySelectorAll<HTMLElement>("[data-sub-id]")) {
      applyDisplay(lbl, S.displayOf(state, tab.id, lbl.dataset.subId));
      lbl.classList.toggle("is-checked", lbl.dataset.subId === current);
      lbl.setAttribute("aria-pressed", String(lbl.dataset.subId === current));
    }
    // Keep the active icon visible (centered) when the icons overflow
    const icons = section.querySelector<HTMLElement>(".hm-sub-icons");
    const lbl = icons?.querySelector<HTMLElement>(".is-checked");
    if (icons && lbl && icons.scrollWidth > icons.clientWidth) {
      icons.scrollTo({ left: lbl.offsetLeft - (icons.clientWidth - lbl.offsetWidth) / 2, behavior: "smooth" });
    }
    const off = S.arrowsOff(S.usableSubs(state, tab), current, wrap);
    section.querySelector('[data-sub-nav="left"]')?.classList.toggle("hm-disabled", off.left);
    section.querySelector('[data-sub-nav="right"]')?.classList.toggle("hm-disabled", off.right);

    for (const w of section.querySelectorAll<HTMLElement>("[data-param-scope]")) {
      if (w.dataset.paramScope !== "tab") w.classList.toggle("hidden", w.dataset.paramScope !== current);
    }
    const area = section.querySelector<HTMLElement>(".hm-params");
    area?.classList.toggle("is-empty", !area.querySelector(".hm-param:not(.hidden)"));
  };

  /** Tell the page: a tool is chosen, then the value of each setting it shows. */
  const fire = (tab: MenuTab) => {
    const sub = activeSub(tab);
    config.onSelect?.({ tab, sub, menu });
    sub?.callback_select?.();
    const scoped: [string, ParamConfig][] = [
      ...(tab.params ?? []).map((p) => ["tab", p] as [string, ParamConfig]),
      ...(sub?.params ?? []).map((p) => [sub!.id, p] as [string, ParamConfig]),
    ];
    for (const [scope, param] of scoped) {
      if (param.type === "div") continue;
      changed(tab, scope, param, state.params[S.paramKey(tab.id, scope, param.id)]);
    }
    refreshFades();
  };

  const showTab = (id: string) => {
    const tab = tabs.find((t) => t.id === id);
    if (!tab) return;
    state.activeTab = id;
    S.fixActiveSub(state, tab);
    syncHead();
    if (tab.sub?.length) syncSubs(tab);
    fire(tab);
  };

  const selectSub = (tab: MenuTab, subId: string) => {
    state.activeSub[tab.id] = subId;
    syncSubs(tab);
    fire(tab);
  };

  const moveSub = (tab: MenuTab, delta: number) => {
    const next = S.step(S.usableSubs(state, tab), state.activeSub[tab.id], delta, wrap);
    if (next !== null) selectSub(tab, next);
  };
  const moveTab = (delta: number) => {
    const next = S.step(S.usableTabs(state, tabs), state.activeTab, delta, wrap);
    if (next !== null) showTab(next);
  };

  // ── Clicks and swipes ─────────────────────────────────────
  views.icons.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (target.closest("#HeadMenuSelectLeft")) return moveTab(-1);
    if (target.closest("#HeadMenuSelectRight")) return moveTab(1);
    const id = target.closest<HTMLElement>("[data-tab-id]")?.dataset.tabId;
    if (id && S.usableTabs(state, tabs).includes(id)) showTab(id);
  }, { signal });
  views.panel.addEventListener("click", (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-sub-id],[data-sub-nav]");
    if (!target) return;
    const tab = tabs.find((t) => t.id === target.dataset.tabId)!;
    if (target.dataset.subNav) return moveSub(tab, target.dataset.subNav === "left" ? -1 : 1);
    if (S.usableSubs(state, tab).includes(target.dataset.subId!)) selectSub(tab, target.dataset.subId!);
  }, { signal });
  attachSwipe(views.icons, moveTab, signal);
  for (const tab of tabs) {
    const strip = views.sections.get(tab.id)!.querySelector<HTMLElement>(".hm-sub-strip");
    if (strip) attachSwipe(strip, (delta) => moveSub(tab, delta), signal);
  }

  const menu: HeadMenu = {
    /** A partial list: anything not mentioned goes back to the config's value. */
    updateDisplay(updates: DisplayUpdateTab[]) {
      for (const u of S.applyUpdates(state, tabs, updates)) console.warn(`[HeadMenu] updateDisplay: ${u}`);
      const usable = S.usableTabs(state, tabs);
      if (usable.length && !usable.includes(state.activeTab)) return showTab(usable[0]);
      const tab = activeTab();
      const fixed = tab ? S.fixActiveSub(state, tab) : false;
      syncHead();
      for (const t of tabs) if (t.sub?.length) syncSubs(t);
      if (tab && fixed) fire(tab);
    },
    select(tabId: string, subId?: string) {
      const tab = tabs.find((t) => t.id === tabId);
      if (!tab || !S.usableTabs(state, tabs).includes(tabId)) return;
      if (subId && S.usableSubs(state, tab).includes(subId)) state.activeSub[tabId] = subId;
      showTab(tabId);
    },
    setParam(tabId, scope, id, value) {
      state.params[S.paramKey(tabId, scope, id)] = value;
      const node = views.sections.get(tabId)?.querySelector<HTMLElement>(`[data-param-scope="${scope}"][data-param-id="${id}"]`);
      if (node) setParamValue(node, value);
    },
    getState: () => structuredClone(state),
    setVisible(visible: boolean) {
      views.root.hidden = !visible;
      if (!visible) document.documentElement.style.setProperty("--menu-float-h", "0px");
      else refreshFades();
    },
    destroy() {
      abort.abort();
      resize.disconnect();
      views.root.remove();
      document.documentElement.style.removeProperty("--menu-float-h");
    },
  };

  // ── Start ─────────────────────────────────────────────────
  const usable = S.usableTabs(state, tabs);
  if (usable.length && !usable.includes(state.activeTab)) state.activeTab = usable[0];
  for (const t of tabs) {
    S.fixActiveSub(state, t);
    if (t.sub?.length) syncSubs(t);
  }
  showTab(state.activeTab);
  return menu;
};

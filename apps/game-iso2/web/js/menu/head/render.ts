/** Builds the elements of the head menu: the bar of tabs and the panel of each tab. */
import { applyDisplay, arrow, el, renderIcon } from "./dom.ts";
import { buildParam } from "./params.ts";
import { displayOf, paramKey } from "./state.ts";
import type { MenuState, MenuTab, ParamConfig } from "./types.ts";

export const tabName = (t: MenuTab) => t.label ?? t.id;

export type Views = {
  root: HTMLElement;
  icons: HTMLElement;
  panel: HTMLElement;
  sections: Map<string, HTMLElement>;
  paramAreas: HTMLElement[];
  /** The content areas of the "div" settings, with what fills them. */
  mounts: { param: ParamConfig; container: HTMLElement }[];
};

export function render(
  tabs: MenuTab[],
  state: MenuState,
  onInput: (tab: MenuTab, scope: string, param: ParamConfig, value: number | string) => void,
): Views {
  const icons = el("div", { id: "HeadMenuIcons" });
  icons.append(arrow("left", { id: "HeadMenuSelectLeft", class: "hm-label nav left" }, "Onglet précédent"));
  for (const tab of tabs) {
    const name = tabName(tab);
    const lbl = el("label", { class: "hm-label menu-icone", "data-tab-id": tab.id, title: name, "aria-label": name, role: "button" }, renderIcon(tab.icon), el("small", {}, name));
    applyDisplay(lbl, displayOf(state, tab.id));
    icons.append(lbl);
  }
  icons.append(arrow("right", { id: "HeadMenuSelectRight", class: "hm-label nav right" }, "Onglet suivant"));

  const panel = el("div", { id: "HeadMenuPanel" });
  const views: Views = { root: el("div", { id: "HeadMenuRoot" }, icons, panel), icons, panel, sections: new Map(), paramAreas: [], mounts: [] };

  for (const tab of tabs) {
    const section = el("div", { id: `section-${tab.id}`, class: "panel-section" });
    views.sections.set(tab.id, section);
    panel.append(section);

    if (tab.sub?.length) {
      const list = el("div", { class: "hm-sub-icons" });
      for (const sub of tab.sub) {
        const name = sub.label ?? sub.id, short = sub.short ?? name;
        const lbl = el("span", { class: "hm-label menu-icone", "data-sub-id": sub.id, "data-tab-id": tab.id, title: name, "aria-label": name, role: "button" }, renderIcon(sub.icon), el("small", {}, short));
        applyDisplay(lbl, displayOf(state, tab.id, sub.id));
        list.append(lbl);
      }
      section.classList.add("has-sub");
      section.append(el("div", { class: "hm-sub-strip" },
        arrow("left", { class: "hm-label nav", "data-sub-nav": "left", "data-tab-id": tab.id }, "Outil précédent"),
        list,
        arrow("right", { class: "hm-label nav", "data-sub-nav": "right", "data-tab-id": tab.id }, "Outil suivant"),
      ));
    }

    // Settings: the tab's (always), then each tool's (shown with its tool).
    const scoped = [...(tab.params ?? []).map((p) => ["tab", p] as const), ...(tab.sub ?? []).flatMap((s) => (s.params ?? []).map((p) => [s.id, p] as const))];
    if (!scoped.length) continue;
    const area = el("div", { class: "hm-params" });
    for (const [scope, param] of scoped) {
      const node = buildParam(param, scope, state.params[paramKey(tab.id, scope, param.id)] ?? "", (value) => onInput(tab, scope, param, value));
      if (scope !== "tab") node.classList.add("hidden");
      if (param.type === "div" && param.mount) views.mounts.push({ param, container: node.querySelector(".hm-param-div") as HTMLElement });
      area.append(node);
    }
    views.paramAreas.push(area);
    section.append(area);
  }
  return views;
}

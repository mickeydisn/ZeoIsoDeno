import { DialogManager } from "@iso-web/js/menu/dialog.ts";
import { assetCssClass } from "./sections/assetMenu.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

/* ═══════════════════════════════════════════════════════════════
   Types
═══════════════════════════════════════════════════════════════ */
export type DisplayState = "visible" | "disabled" | "hidden";

/**
 * Icon of a tab / sub-tool.
 * Emoji placeholder today ("🎨"), real art later ({ src: "img/icons/color.png" }).
 */
export type MenuIcon = string | { src: string; alt?: string };

export interface ParamConfig {
  id: string;
  type: "range" | "color" | "div";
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
  display?: DisplayState;
  usesBrushSize?: boolean;
  callback_select?: () => void;
  params?: ParamConfig[];
}

export interface MenuTab {
  id: string;
  icon: MenuIcon;
  display?: DisplayState;
  sub?: SubTool[];
  params?: ParamConfig[];
}

export interface HeadMenuConfig {
  tabs: MenuTab[];
  defaultIndex?: number;
  mountTo?: HTMLElement;
  /** Arrows / swipes loop from last to first (and back). Default false. */
  wrap?: boolean;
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

/* ═══════════════════════════════════════════════════════════════
   CSS
═══════════════════════════════════════════════════════════════ */
const STYLE_ID = "HeadMenuStyle";

const buildCss = (tabs: MenuTab[]): string => {
  const sectionRules = tabs
    .map((tab) => `
      #radio-${tab.id}:checked ~ #HeadMenuPanel #section-${tab.id} {
        opacity: 1;
        transform: translateY(0) scale(1);
        pointer-events: auto;
        transition:
          opacity   0.45s cubic-bezier(0.34, 1.56, 0.64, 1) 0.05s,
          transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) 0.05s;
      }`)
    .join("\n");

  return /* css */ `
    #HeadMenuIcons,  #HeadMenuPanel  {

      --menu-opacity-hover: 0.9;
      --menu-opacity-disabled: 0.25;
      --menu-color-back-tranp : rgba(0, 0, 0, 0);
      --menu-color-back-white: rgba(255, 255, 255, 0.5);
      /* --menu-color-back: rgba(0, 0, 0, 0.5); */
      --menu-color-back: #3A3A3A;
      --menu-color-active: rgba(0, 0, 0, 1);

      /* touch: minimum finger target, icon size, selected-icon zoom */
      --menu-hit: 48px;
      --menu-icon-size: clamp(1.5rem, 7vh, 1.9rem);
      --menu-active-scale: 1.3;

      -webkit-tap-highlight-color: transparent;
    }

    #HeadMenuIcons {
      position: fixed;
      top: 0px;
      left: 50%;
      width: var( --menu-back-width);
      height: var(--menu-back-hieght);
      transform: translateX(-50%);
      display: flex;
      flex-direction: row;
      gap: .5rem;
      z-index: 2001;
      color: white;
      font-family: monospace;
      align-items: center;
      justify-content: center;
      background-color: var( --menu-color-back);
      border-top: var(--menu-back-border-hieght) solid var(--menu-color-back);
      border-radius:  0 0 calc(var(--menu-back-radius-hieght) / 2) calc(var(--menu-back-radius-hieght) / 2);
      /* swipe left/right = change tab; no page scroll / zoom */
      touch-action: none;
      user-select: none;
    }

    #HeadMenuIcons input[type="radio"] { display: none; }

    .hm-radio-hidden {
      display: none;
    }

    /*--------------*/

    .hm-label {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: .5rem;
      margin-right: 0.5rem;
      padding: .2rem;
      font-size: var(--menu-icon-size);
      line-height: 1;
      user-select: none;
      touch-action: manipulation;

      /* only transform/scale/opacity animate: no layout work per frame */
      transition:
        transform  0.45s cubic-bezier(0.34, 1.56, 0.64, 1),
        scale      0.12s ease,
        background 0.3s ease,
        opacity    0.3s ease;
    }
    /* tap feedback (hover never fires on touch) */
    .hm-label:active { scale: 0.88; }

    .hm-icon-img {
      width: 1em;
      height: 1em;
      object-fit: contain;
      pointer-events: none;
      -webkit-user-drag: none;
    }

    .hm-label.nav {
      /* anchor + own stacking context for the ::before ring below
         (was provided implicitly by the old will-change: transform) */
      position: relative;
      isolation: isolate;
      font-size: var(--menu-back-text-hieght);
      padding: var(--menu-nav-butt-padding);
      height: var(--menu-back-radius-hieght);
      width: var(--menu-back-radius-hieght);
      min-width: var(--menu-hit);
      min-height: var(--menu-hit);
      border-radius: 100%;
      line-height: 0;
      opacity: .3;
    }
    .hm-label.nav::before {
        content: "";
        position: absolute;
        z-index: -1;
        top: .1rem; left: .1rem; right: .1rem; bottom: .1rem;
        border-radius: inherit;
        background-color: var(--menu-color-active);
    }
    @media (hover: hover) {
      .hm-label.nav:hover { background: rgba(64, 64, 64, 0.9); }
    }

    .hm-label.nav.left { margin-right: 2rem;  margin-left: .5rem; }
    .hm-label.nav.right { margin-right: .5rem; margin-left: 2rem; }

    .hm-label.menu-icone {
      box-sizing: border-box;
      min-width: var(--menu-hit);
      min-height: var(--menu-hit);
      opacity: .4;
      background-color: var(--menu-color-active);
    }
    .hm-label.is-checked {
      transform: scale(var(--menu-active-scale));
      opacity: 1;
    }

    /* display states (tool icons and nav arrows) */
    .hm-label.hm-disabled {
      opacity: 0.1;
      background-color: #900;
      cursor: default;
      pointer-events: none;
    }
    .hm-label.nav.hm-disabled {
      opacity: var(--menu-opacity-disabled);
      background-color: transparent;
    }
    .hm-label.hm-hidden {
      display: none;
    }


    /*--------------*/
    #HeadMenuPanel {
      z-index: 2000;
      position: fixed;
      left: 50%;
      transform: translateX(-50%);
      width: var( --menu-back-width);
      height: var(--menu-back-hieght);
      border-bottom: var(--menu-back-border-hieght) solid var(--menu-color-back);
      bottom:0px;



      .panel-section {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;

        background-color: var(--menu-color-back);
        border-radius: calc(var(--menu-back-radius-hieght) / 2) calc(var(--menu-back-radius-hieght) / 2) 0 0;
        /* keep content clear of phone notches in landscape */
        padding: 0
          max(.75rem, env(safe-area-inset-right))
          0
          max(.75rem, env(safe-area-inset-left));

        color: white;
        font-family: monospace;
        pointer-events: none;
        transform: translateY(12px) scale(0.98);
        opacity: 0;
        transition:
          opacity   0.45s cubic-bezier(0.34, 1.3, 0.64, 1),
          transform 0.45s cubic-bezier(0.34, 1.3, 0.64, 1);
      }

    }

    #HeadMenuPanel {


      select {
        appearance: base-select;
        background-color:  var(--menu-color-active);
        color: white;
        display: flex;
        align-items: center;
        font-weight: 900;
        padding: 1rem .5rem;
        border: none;
        border-radius: 1rem;
        width:10rem;
      }
      select::picker-icon {
        content:'▽';
      }
      select::picker(select) {
        appearance: base-select;

        /* ✅ Size */
        width:25rem;
        height: 40vh;
        overflow-y: auto;
        margin-bottom: 3rem;

        background-color: var(--menu-color-back-white);
        border: none;
        border-radius: 1rem;
        padding: 0.5rem .5rem;
        color: white;

      }

      option {
        padding: 1rem 0;
        margin: 1.5rem 0;

        background-color: var(--menu-color-back);
        border-radius: 1rem;
        font-size: 1.2rem;

        border: none;
        color: white;

        &:hover {
          background-color: var(--menu-color-active);
        }
        &:checked {
          background-color: var(--menu-color-active);
        }

      }
    }


    /* bottom bar: [◀  tool icons  ▶], centered */
    .hm-sub-strip {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: .4rem;
      max-width: 100%;
      align-self: stretch;
      /* swipe left/right = change sub-tool */
      touch-action: none;
      user-select: none;
    }
    /* icons scroll (by code) when there are too many; arrows stay visible */
    .hm-sub-icons {
      position: relative;
      display: flex;
      flex-direction: row;
      align-items: center;
      align-self: stretch;
      min-width: 0;
      padding: 0 .6rem;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
    }
    .hm-sub-icons::-webkit-scrollbar { display: none; }

    /* settings of the active tool */
    .hm-params {
      /* edge fades, switched on by JS only when there is more to scroll */
      --fade-l: 0px;
      --fade-r: 0px;
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: .75rem;
      flex: 1;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
      padding: 0 .25rem;
      -webkit-mask-image: linear-gradient(to right, transparent, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent);
              mask-image: linear-gradient(to right, transparent, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent);
    }
    .hm-params::-webkit-scrollbar { display: none; }

    /* tab with tools: settings float in a strip just above the bar */
    .panel-section.has-sub .hm-params {
      position: absolute;
      bottom: calc(100% + .4rem);
      left: 50%;
      transform: translateX(-50%);
      flex: none;
      width: max-content;
      max-width: calc(100% - 1.5rem);
      box-sizing: border-box;
      padding: .4rem .9rem;
      background-color: var(--menu-color-back);
      border-radius: calc(var(--menu-back-radius-hieght) / 2);
    }
    .panel-section.has-sub .hm-params.is-empty { display: none; }

    /* tab without tools: settings stay in the bar, centered */
    .panel-section:not(.has-sub) .hm-params { justify-content: center; }

    /* short screens (phone in landscape): smaller zoom so the
       selected icon fits in the bar */
    @media (max-height: 500px) {
      #HeadMenuIcons, #HeadMenuPanel { --menu-active-scale: 1.12; }
    }

    .hm-param {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0;
      flex-shrink: 0;
    }
    .hm-param.hidden { display: none; }

    /* param label row: id + numeric readout */
    .hm-param-header { line-height: 1; }
    .hm-param-value {
        font-size: clamp(1rem, 4vh, 1.5rem);
        opacity: 0.85;
        font-family: monospace;
        text-align: right;
        padding-left: .2rem;
    }

    /* range: wide track + big thumb for fingers */
    .hm-param input[type="range"] {
      -webkit-appearance: none;
      appearance: none;
      width: clamp(140px, 18vw, 220px);
      height: 32px;
      margin: 0;
      background: transparent;
      cursor: pointer;
    }
    .hm-param input[type="range"]::-webkit-slider-runnable-track {
      height: 8px;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.3);
    }
    .hm-param input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 28px;
      height: 28px;
      margin-top: -10px;
      border: none;
      border-radius: 50%;
      background: white;
    }
    .hm-param input[type="range"]::-moz-range-track {
      height: 8px;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.3);
    }
    .hm-param input[type="range"]::-moz-range-thumb {
      width: 28px;
      height: 28px;
      border: none;
      border-radius: 50%;
      background: white;
    }

    /* color: swatch as big as an icon */
    .hm-param input[type="color"] {
      width: var(--menu-hit);
      height: calc(var(--menu-hit) - 8px);
      border: none;
      border-radius: .5rem;
      cursor: pointer;
      background: none;
      padding: 0;
    }
    .hm-param input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
    .hm-param input[type="color"]::-webkit-color-swatch {
      border: none;
      border-radius: .5rem;
    }
    .hm-param input[type="color"]::-moz-color-swatch {
      border: none;
      border-radius: .5rem;
    }

    /* chip: one tappable "Label: value" button for div params
       (e.g. building "Selected: House" → opens a dialog) */
    .hm-chip {
      display: inline-flex;
      align-items: center;
      gap: .5rem;
      min-height: var(--menu-hit);
      max-width: 60vw;
      padding: 0 1rem;
      border: none;
      border-radius: calc(var(--menu-hit) / 2);
      background-color: var(--menu-color-active);
      color: white;
      font-family: monospace;
      font-size: 1rem;
      cursor: pointer;
      touch-action: manipulation;
      transition: scale 0.12s ease;
    }
    .hm-chip:active { scale: 0.95; }
    /* display-only chip (no action) */
    .hm-chip.hm-chip-static { cursor: default; }
    .hm-chip.hm-chip-static:active { scale: 1; }
    .hm-chip-label { opacity: 0.6; }
    .hm-chip-name {
      font-weight: bold;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .hm-chip-icon { opacity: 0.6; }

    /* div param: dev-mounted content area */
    .hm-param-div {
      display: flex;
      align-items: center;
      min-width: 32px;
      min-height: 22px;
    }

    ${sectionRules}

    ${assetCssClass}

  ` /* css */;
};

/* ═══════════════════════════════════════════════════════════════
   DOM helpers
═══════════════════════════════════════════════════════════════ */
const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const child of children) {
    node.appendChild(
      typeof child === "string" ? document.createTextNode(child) : child,
    );
  }
  return node;
};

const renderIcon = (icon: MenuIcon): Node => {
  if (typeof icon === "string") return document.createTextNode(icon);
  const img = el("img", { class: "hm-icon-img", src: icon.src, alt: icon.alt ?? "" });
  img.draggable = false;
  return img;
};

const isNavigableLabel = (lbl: HTMLElement | null | undefined): boolean =>
  !!lbl && !lbl.classList.contains("hm-hidden") &&
  !lbl.classList.contains("hm-disabled");

const duplicates = (ids: string[]): string[] =>
  [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/* ═══════════════════════════════════════════════════════════════
   Swipe (pointer events: works for touch, pen and mouse drag)
═══════════════════════════════════════════════════════════════ */
const SWIPE_MIN_PX = 30;

const attachSwipe = (
  target: HTMLElement,
  onSwipe: (delta: 1 | -1) => void,
) => {
  let startX = 0;
  let startY = 0;
  let pointerId: number | null = null;
  let swiped = false;

  target.addEventListener("pointerdown", (e) => {
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    swiped = false;
  });
  target.addEventListener("pointerup", (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy)) return;
    swiped = true;
    // finger moves left → next item
    onSwipe(dx < 0 ? 1 : -1);
  });
  target.addEventListener("pointercancel", () => {
    pointerId = null;
  });
  // A swipe must not also count as a tap on the icon under the finger
  target.addEventListener("click", (e) => {
    if (!swiped) return;
    swiped = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
};

/* ═══════════════════════════════════════════════════════════════
   Param builder
═══════════════════════════════════════════════════════════════ */
const buildParam = (param: ParamConfig, scope: string): HTMLElement => {
  const wrapper = el("div", {
    class: "hm-param",
    "data-param-id": param.id,
    "data-param-scope": scope,
  });

  if (param.type === "range") {
    const header = el("div", { class: "hm-param-header" });
    const title = el("span", { class: "hm-param-title" }, param.id);
    const readout = el(
      "span",
      { class: "hm-param-value" },
      String(param.default ?? 0),
    );
    header.appendChild(title);
    header.appendChild(readout);
    wrapper.appendChild(header);

    const input = el("input", {
      type: "range",
      min: String(param.min ?? 0),
      max: String(param.max ?? 1),
      step: String(param.step ?? 1),
      value: String(param.default ?? 0),
    }) as HTMLInputElement;

    input.addEventListener("input", () => {
      readout.textContent = input.value;
      param.callback_change?.(parseFloat(input.value));
    });

    wrapper.appendChild(input);
  } else if (param.type === "color") {
    const input = el("input", {
      type: "color",
      value: String(param.default ?? "#000000"),
    }) as HTMLInputElement;

    input.addEventListener("input", () => param.callback_change?.(input.value));
    wrapper.appendChild(input);
  } else if (param.type === "div") {
    const container = el("div", { class: "hm-param-div" });
    wrapper.appendChild(container);

    // Let dev mount content asynchronously after DOM is ready
    if (param.mount) {
      requestAnimationFrame(() => param.mount!(container));
    }
  }

  return wrapper;
};

/* ═══════════════════════════════════════════════════════════════
   Fire visible params with current values
═══════════════════════════════════════════════════════════════ */
const fireVisibleParams = (
  section: HTMLElement,
  tab: MenuTab,
  activeSubId: string | null,
) => {
  const scoped: [string, ParamConfig][] = [
    ...(tab.params ?? []).map((p) => ["tab", p] as [string, ParamConfig]),
    ...(activeSubId
      ? (tab.sub?.find((s) => s.id === activeSubId)?.params ?? []).map(
        (p) => [activeSubId, p] as [string, ParamConfig],
      )
      : []),
  ];

  for (const [scope, param] of scoped) {
    if (!param.callback_change) continue;
    // Scope the lookup: the same param id may exist under several subs
    const inputEl = section.querySelector<HTMLInputElement>(
      `[data-param-scope="${scope}"][data-param-id="${param.id}"] input`,
    );
    if (!inputEl) continue;
    const value = param.type === "range"
      ? parseFloat(inputEl.value)
      : inputEl.value;
    param.callback_change(value);
  }
};

/* ═══════════════════════════════════════════════════════════════
   Apply display state to a label element
═══════════════════════════════════════════════════════════════ */
const applyDisplay = (el: HTMLElement, state: DisplayState) => {
  el.classList.remove("hm-disabled", "hm-hidden");
  if (state === "disabled") el.classList.add("hm-disabled");
  if (state === "hidden") el.classList.add("hm-hidden");
};

/* ═══════════════════════════════════════════════════════════════
   Params edge fade (only when the row overflows)
═══════════════════════════════════════════════════════════════ */
const updateFade = (area: HTMLElement) => {
  const max = area.scrollWidth - area.clientWidth;
  area.style.setProperty("--fade-l", area.scrollLeft > 1 ? "1.5rem" : "0px");
  area.style.setProperty(
    "--fade-r",
    area.scrollLeft < max - 1 ? "1.5rem" : "0px",
  );
};

/* ═══════════════════════════════════════════════════════════════
   Init
═══════════════════════════════════════════════════════════════ */
export const initHeadMenu = (gameWorker: Worker, config: HeadMenuConfig) => {
  const { tabs, defaultIndex = 0, mountTo = document.body, wrap = false } =
    config;

  // ── Config checks (ids are used for lookup: they must be unique) ──
  const dupTabs = duplicates(tabs.map((t) => t.id));
  if (dupTabs.length) {
    console.warn(`[HeadMenu] duplicate tab id(s): ${dupTabs.join(", ")}`);
  }
  for (const tab of tabs) {
    const dupSubs = duplicates((tab.sub ?? []).map((s) => s.id));
    if (dupSubs.length) {
      console.warn(
        `[HeadMenu] tab "${tab.id}" has duplicate sub id(s): ${
          dupSubs.join(", ")
        }`,
      );
    }
  }

  // ── Cleanup (also radios left by a previous config) ────────
  document.getElementById(STYLE_ID)?.remove();
  document.querySelectorAll('input.hm-radio-hidden[name="menu-select"]')
    .forEach((r) => r.remove());
  document.getElementById("HeadMenuIcons")?.remove();
  document.getElementById("HeadMenuPanel")?.remove();

  // ── Styles ─────────────────────────────────────────────────
  mountTo.appendChild(el("style", { id: STYLE_ID }, buildCss(tabs)));

  // ── Tab radios ─────────────────────────────────────────────
  tabs.forEach((tab, i) => {
    const radio = el("input", {
      class: "hm-radio-hidden",
      type: "radio",
      name: "menu-select",
      id: `radio-${tab.id}`,
      value: tab.id,
      ...(i === defaultIndex ? { checked: "" } : {}),
    });
    mountTo.appendChild(radio);
  });

  // ── Head icon strip ────────────────────────────────────────
  const iconsEl = el("div", { id: "HeadMenuIcons" });
  const leftNav = el("label", {
    id: "HeadMenuSelectLeft",
    class: "hm-label nav left",
  });
  const rightNav = el("label", {
    id: "HeadMenuSelectRight",
    class: "hm-label nav right",
  });
  leftNav.innerHTML =
    `<i class="fa fa-arrow-circle-left"  aria-hidden="true"></i>`;
  rightNav.innerHTML =
    `<i class="fa fa-arrow-circle-right" aria-hidden="true"></i>`;

  iconsEl.appendChild(leftNav);
  tabs.forEach((tab) => {
    const lbl = el("label", {
      for: `radio-${tab.id}`,
      class: "hm-label menu-icone",
      "data-tab-id": tab.id,
    }, renderIcon(tab.icon));
    applyDisplay(lbl, tab.display ?? "visible");
    iconsEl.appendChild(lbl);
  });
  iconsEl.appendChild(rightNav);
  mountTo.appendChild(iconsEl);

  // ── Panel ──────────────────────────────────────────────────
  const panelEl = el("div", { id: "HeadMenuPanel" });

  // Persist active sub index per tab
  const activeSubIndex: Record<string, number> = {};
  const paramAreas: HTMLElement[] = [];
  const subStrips: { tab: MenuTab; strip: HTMLElement }[] = [];

  tabs.forEach((tab) => {
    const section = el("div", {
      id: `section-${tab.id}`,
      class: "panel-section",
    });
    const hasSub = (tab.sub?.length ?? 0) > 0;
    const hasParam = (tab.params?.length ?? 0) > 0 ||
      tab.sub?.some((s) => (s.params?.length ?? 0) > 0);

    activeSubIndex[tab.id] = 0;

    // Sub-tool strip
    if (hasSub) {
      const strip = el("div", { class: "hm-sub-strip" });
      const subLeft = el("label", {
        class: "hm-label nav",
        "data-sub-nav": "left",
        "data-tab-id": tab.id,
      });
      const subRight = el("label", {
        class: "hm-label nav",
        "data-sub-nav": "right",
        "data-tab-id": tab.id,
      });
      subLeft.innerHTML =
        `<i class="fa fa-arrow-circle-left"  aria-hidden="true"></i>`;
      subRight.innerHTML =
        `<i class="fa fa-arrow-circle-right" aria-hidden="true"></i>`;

      const icons = el("div", { class: "hm-sub-icons" });
      tab.sub!.forEach((sub) => {
        const lbl = el("span", {
          class: "hm-label menu-icone",
          "data-sub-id": sub.id,
          "data-tab-id": tab.id,
        }, renderIcon(sub.icon));
        applyDisplay(lbl, sub.display ?? "visible");
        icons.appendChild(lbl);
      });
      strip.appendChild(subLeft);
      strip.appendChild(icons);
      strip.appendChild(subRight);
      section.classList.add("has-sub");
      section.appendChild(strip);
      subStrips.push({ tab, strip });
    }

    // Params area (floats above the bar when the tab has tools, see CSS)
    if (hasParam) {
      const paramsArea = el("div", { class: "hm-params" });

      // Tab-level params — always visible when tab is active
      for (const param of tab.params ?? []) {
        paramsArea.appendChild(buildParam(param, "tab"));
      }

      // Sub-level params — scoped, hidden until their sub is active
      for (const sub of tab.sub ?? []) {
        for (const param of sub.params ?? []) {
          const w = buildParam(param, sub.id);
          w.classList.add("hidden");
          paramsArea.appendChild(w);
        }
      }

      paramsArea.addEventListener("scroll", () => updateFade(paramsArea), {
        passive: true,
      });
      paramAreas.push(paramsArea);
      section.appendChild(paramsArea);
    }

    panelEl.appendChild(section);
  });

  mountTo.appendChild(panelEl);

  // Height taken by the active floating settings strip (0 when none), exposed
  // as --menu-float-h so the dialog (stylesIso.css) ends right above it.
  const updateFloatHeight = () => {
    const tab = tabs[getActiveTabIndex()];
    const area = tab
      ? document.querySelector<HTMLElement>(
        `#section-${tab.id}.has-sub .hm-params:not(.is-empty)`,
      )
      : null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const h = area ? area.offsetHeight + 0.4 * rem : 0; // 0.4rem = CSS gap
    document.documentElement.style.setProperty("--menu-float-h", `${h}px`);
  };

  const refreshFades = () =>
    requestAnimationFrame(() => {
      paramAreas.forEach(updateFade);
      updateFloatHeight();
    });
  globalThis.addEventListener("resize", refreshFades);
  // div params mount async and can change size later
  const paramsResize = new ResizeObserver(refreshFades);
  paramAreas.forEach((a) => paramsResize.observe(a));

  /* ── Navigation helpers ────────────────────────────────────── */

  // Returns navigable (visible + not disabled) indices for head tabs
  const navigableTabIndices = (): number[] =>
    tabs.reduce<number[]>((acc, tab, i) => {
      const lbl = iconsEl.querySelector<HTMLElement>(
        `[data-tab-id="${tab.id}"]`,
      );
      if (isNavigableLabel(lbl)) acc.push(i);
      return acc;
    }, []);

  // Returns navigable sub indices for a given tab
  const navigableSubIndices = (tab: MenuTab): number[] => {
    const section = document.getElementById(`section-${tab.id}`)!;
    return (tab.sub ?? []).reduce<number[]>((acc, sub, i) => {
      const lbl = section.querySelector<HTMLElement>(
        `[data-sub-id="${sub.id}"]`,
      );
      if (isNavigableLabel(lbl)) acc.push(i);
      return acc;
    }, []);
  };

  // Next navigable index from `current` (null = nowhere to go)
  const stepIndex = (
    navigable: number[],
    current: number,
    delta: number,
  ): number | null => {
    if (!navigable.length) return null;
    const pos = navigable.indexOf(current);
    if (pos === -1) return navigable[0];
    let next = pos + delta;
    if (wrap) next = (next + navigable.length) % navigable.length;
    if (next < 0 || next >= navigable.length) return null;
    return navigable[next] === current ? null : navigable[next];
  };

  // Arrow enabled/disabled from the position in the navigable list
  const syncArrows = (
    left: HTMLElement | null,
    right: HTMLElement | null,
    navigable: number[],
    current: number,
  ) => {
    const pos = navigable.indexOf(current);
    const single = navigable.length <= 1;
    left?.classList.toggle("hm-disabled", single || (!wrap && pos <= 0));
    right?.classList.toggle(
      "hm-disabled",
      single || (!wrap && pos >= navigable.length - 1),
    );
  };

  const getTabRadios = () =>
    tabs.map((t) =>
      document.getElementById(`radio-${t.id}`) as HTMLInputElement
    );

  const getActiveTabIndex = () => getTabRadios().findIndex((r) => r.checked);

  // If the remembered sub is hidden/disabled, fall back to the first usable one
  const ensureValidSub = (tab: MenuTab): boolean => {
    if (!tab.sub?.length) return false;
    const navigable = navigableSubIndices(tab);
    if (!navigable.length || navigable.includes(activeSubIndex[tab.id])) {
      return false;
    }
    activeSubIndex[tab.id] = navigable[0];
    return true;
  };

  /* ── Sync sub strip state ───────────────────────────────────── */
  const syncSubStrip = (tab: MenuTab) => {
    const section = document.getElementById(`section-${tab.id}`)!;
    const activeIdx = activeSubIndex[tab.id] ?? 0;

    section.querySelectorAll<HTMLElement>("[data-sub-id]").forEach((lbl, i) => {
      lbl.classList.toggle("is-checked", i === activeIdx);
    });

    // Keep the active icon visible (centered) when the icons overflow
    const icons = section.querySelector<HTMLElement>(".hm-sub-icons");
    const activeLbl = icons?.querySelectorAll<HTMLElement>("[data-sub-id]")[
      activeIdx
    ];
    if (icons && activeLbl && icons.scrollWidth > icons.clientWidth) {
      icons.scrollTo({
        left: activeLbl.offsetLeft -
          (icons.clientWidth - activeLbl.offsetWidth) / 2,
        behavior: "smooth",
      });
    }

    syncArrows(
      section.querySelector<HTMLElement>('[data-sub-nav="left"]'),
      section.querySelector<HTMLElement>('[data-sub-nav="right"]'),
      navigableSubIndices(tab),
      activeIdx,
    );

    // Show/hide sub-scoped params
    const activeSub = tab.sub![activeIdx];
    section.querySelectorAll<HTMLElement>("[data-param-scope]").forEach((w) => {
      const scope = w.dataset.paramScope!;
      if (scope === "tab") return;
      w.classList.toggle("hidden", scope !== activeSub?.id);
    });

    // No settings for this tool → no floating strip
    const paramsArea = section.querySelector<HTMLElement>(".hm-params");
    paramsArea?.classList.toggle(
      "is-empty",
      !paramsArea.querySelector(".hm-param:not(.hidden)"),
    );
  };

  /* ── Sync head labels ───────────────────────────────────────── */
  const syncHeadChecked = () => {
    const idx = getActiveTabIndex();

    iconsEl.querySelectorAll<HTMLElement>("[data-tab-id]").forEach((lbl, i) =>
      lbl.classList.toggle("is-checked", i === idx)
    );

    syncArrows(leftNav, rightNav, navigableTabIndices(), idx);
  };

  /* ── Fire callbacks ─────────────────────────────────────────── */
  const fireTabActive = (tab: MenuTab) => {
    // Clean Current
    gameWorker.postMessage(msgToWorker.setActiveTool({
      toolId: "",
    }));
    const dialog = DialogManager.getInstance();
    dialog.close();

    const section = document.getElementById(`section-${tab.id}`)!;
    const activeSub = tab.sub?.[activeSubIndex[tab.id] ?? 0] ?? null;

    // If the selected tool doesn't use brush size, reset the brush size slider to 1
    if (activeSub && !activeSub.usesBrushSize) {
      const brushInput = section.querySelector<HTMLInputElement>(
        '[data-param-id="brushSize"] input',
      );
      if (brushInput) {
        brushInput.value = "1";
        const readout = section.querySelector<HTMLElement>(
          '[data-param-id="brushSize"] .hm-param-value',
        );
        if (readout) readout.textContent = "1";
        gameWorker.postMessage(msgToWorker.setBrushSize({
          size: 1,
        }));
      }
    }

    activeSub?.callback_select?.();
    fireVisibleParams(section, tab, activeSub?.id ?? null);
    refreshFades();
  };

  /* ── Selection ──────────────────────────────────────────────── */
  const selectSub = (tab: MenuTab, idx: number) => {
    activeSubIndex[tab.id] = idx;
    syncSubStrip(tab);
    fireTabActive(tab);
  };

  const moveSub = (tab: MenuTab, delta: number) => {
    const next = stepIndex(
      navigableSubIndices(tab),
      activeSubIndex[tab.id],
      delta,
    );
    if (next !== null) selectSub(tab, next);
  };

  const selectTab = (idx: number) => {
    const radio = getTabRadios()[idx];
    if (!radio) return;
    radio.checked = true;
    radio.dispatchEvent(new Event("change"));
  };

  const moveTab = (delta: number) => {
    const next = stepIndex(navigableTabIndices(), getActiveTabIndex(), delta);
    if (next !== null) selectTab(next);
  };

  /* ── Sub-strip click delegation ─────────────────────────────── */
  panelEl.addEventListener("click", (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-sub-id],[data-sub-nav]",
    );
    if (!target) return;

    const tabId = target.dataset.tabId!;
    const tab = tabs.find((t) => t.id === tabId)!;

    if (target.dataset.subNav) {
      moveSub(tab, target.dataset.subNav === "left" ? -1 : 1);
      return;
    }

    // Current state (after updateDisplay), not the original config
    if (!isNavigableLabel(target)) return;
    const idx = tab.sub!.findIndex((s) => s.id === target.dataset.subId);
    if (idx === -1) return;
    selectSub(tab, idx);
  });

  /* ── Tab radio change ───────────────────────────────────────── */
  tabs.forEach((tab) => {
    document.getElementById(`radio-${tab.id}`)?.addEventListener(
      "change",
      () => {
        ensureValidSub(tab);
        syncHeadChecked();
        if (tab.sub?.length) syncSubStrip(tab);
        fireTabActive(tab);
      },
    );
  });

  /* ── Arrows + swipes (skip hidden/disabled) ─────────────────── */
  leftNav.addEventListener("click", () => moveTab(-1));
  rightNav.addEventListener("click", () => moveTab(+1));

  attachSwipe(iconsEl, (delta) => moveTab(delta));
  for (const { tab, strip } of subStrips) {
    attachSwipe(strip, (delta) => moveSub(tab, delta));
  }

  /* ── Bootstrap ─────────────────────────────────────────────── */
  {
    const navTabs = navigableTabIndices();
    let startIdx = defaultIndex;
    if (!navTabs.includes(startIdx) && navTabs.length) {
      startIdx = navTabs[0];
      getTabRadios()[startIdx].checked = true;
    }
    const startTab = tabs[startIdx];
    if (startTab) ensureValidSub(startTab);
    syncHeadChecked();
    if (startTab) {
      if (startTab.sub?.length) syncSubStrip(startTab);
      fireTabActive(startTab);
    }
  }

  /* ═══════════════════════════════════════════════════════════
     Public API: updateDisplay
     Accepts a partial list — anything not mentioned resets to
     the original config display value (or "visible" if absent).
     If the active tab / sub becomes hidden or disabled, the
     selection moves to the first usable one.
  ═══════════════════════════════════════════════════════════ */
  const updateDisplay = (updates: DisplayUpdateTab[]) => {
    // Warn on ids that match nothing (silent no-ops otherwise)
    for (const upd of updates) {
      const tab = tabs.find((t) => t.id === upd.id);
      if (!tab) {
        console.warn(`[HeadMenu] updateDisplay: unknown tab id "${upd.id}"`);
        continue;
      }
      for (const s of upd.sub ?? []) {
        if (!tab.sub?.some((sub) => sub.id === s.id)) {
          console.warn(
            `[HeadMenu] updateDisplay: unknown sub id "${s.id}" in tab "${tab.id}"`,
          );
        }
      }
    }

    tabs.forEach((tab) => {
      const upd = updates.find((u) => u.id === tab.id);
      const tabState = upd?.display ?? tab.display ?? "visible";

      // Head label
      const tabLbl = iconsEl.querySelector<HTMLElement>(
        `[data-tab-id="${tab.id}"]`,
      );
      if (tabLbl) applyDisplay(tabLbl, tabState);

      // Sub labels
      const section = document.getElementById(`section-${tab.id}`);
      tab.sub?.forEach((sub) => {
        const subUpd = upd?.sub?.find((s) => s.id === sub.id);
        const subState = subUpd?.display ?? sub.display ?? "visible";
        const subLbl = section?.querySelector<HTMLElement>(
          `[data-sub-id="${sub.id}"]`,
        );
        if (subLbl) applyDisplay(subLbl, subState);
      });
    });

    // Active tab no longer usable → move to the first usable tab
    const navTabs = navigableTabIndices();
    const activeIdx = getActiveTabIndex();
    if (navTabs.length && !navTabs.includes(activeIdx)) {
      selectTab(navTabs[0]); // change handler re-syncs + fires
      return;
    }

    syncHeadChecked();
    const activeTab = tabs[activeIdx];
    if (activeTab?.sub?.length) {
      const changed = ensureValidSub(activeTab);
      syncSubStrip(activeTab);
      if (changed) fireTabActive(activeTab);
    }
  };

  return { updateDisplay };
};

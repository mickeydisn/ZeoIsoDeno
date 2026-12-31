# Head Menu — Review & Improvement Proposal

Scope: `web/js/menu/` (`headMenu.ts`, `dialog.ts`, `infoCard.ts`, `sections/*`, `dialogs/*`) and how `main.ts` wires it.

> **Design intent (confirmed):** the interface is meant to look and behave like a **landscape (horizontal) mobile game screen**: big icons, minimal text, touch first.
> The emoji icons are **placeholders** and will be replaced later. This review keeps that direction: it does **not** propose adding text labels or changing the visual style, only making the current style hold up on touch screens.

## TL;DR

The menu has a good idea at its core: **declarative tabs → sub-tools → params**, with a CSS-only tab switch
(radio + `:checked ~`) and a small public API (`updateDisplay`). Keep that.

What holds it back:

1. **Real bugs** – duplicate sub ids in the Fly tab, CSS rules silently dropped, an `updateDisplay` call that targets a non-existent id, stale display state on click.
2. **Game logic in the UI component** – `headMenu.ts` posts `setActiveTool` / `setBrushSize` itself and knows about a param called `brushSize`.
3. **Touch gaps** – some behaviour relies on hover, small controls (range 90px, color 32×22px) are hard to hit with a finger, and there's no swipe.
4. **Boilerplate in sections** – every sub repeats `gameWorker.postMessage({action:"setActiveTool", toolId})`.
5. **CSS is scattered** – CSS in a template string, inline `style.cssText` in dialogs/cards, typo'd CSS vars (`hieght`). This is about where the CSS lives, not how the menu looks.

Proposed path: fix bugs (Phase 1, ~1h) → small API redesign that stays backward compatible (Phase 2) → touch polish (Phase 3).

---

**Status (2026-12-22): all four phases done.** The menu is split (`headMenu.ts` + `head/`), has one state object and the
`onSelect` / `onParam` callbacks (`control/toolController.ts`), `toolId` on the tools, `destroy()`, the CSS in
`web/styles/`, and no more radios. B10: `brushStrength` is an engine setting (smooth colours, random shade). Brush size:
one per tool, remembered. Tooltips on every button (`hud/tooltip.ts`). The text below is the review as it was written.

## 1. What works well (keep)

- **Declarative config** (`MenuTab` / `SubTool` / `ParamConfig`) – sections are easy to read and add.
- **Tab-level vs sub-level params** with `data-param-scope` – nice, simple scoping.
- **`type: "div"` + `mount()`** escape hatch – lets sections render anything (potion cards, inspect panel).
- **`updateDisplay` resets to config defaults** for anything not mentioned – predictable.
- **Arrow nav skips hidden/disabled items** – correct behaviour.
- **Springy transitions** (`cubic-bezier(0.34, 1.56, …)`) – gives the menu personality.

---

## 2. Bugs (fix first)

| # | Where | Problem | Effect |
|---|-------|---------|--------|
| B1 | [sections/flyMenu.ts](../sections/flyMenu.ts) | Sub ids are duplicated: `player`×3, `ground`×3, `fly`×7, `space`×4. Click handler does `tab.sub.findIndex(s => s.id === clickedId)` ([headMenu.ts:735](../headMenu.ts#L735)). | Clicking any 🧍 always selects the **first** 🧍. Only 4 of 17 zoom levels are reachable by click (arrows still work because they use indices). Sub-scoped params / `updateDisplay` also can't target them. |
| B2 | [headMenu.ts:315](../headMenu.ts#L315) | Stray `}` after `.hm-param-value { … }`. | CSS parser swallows the next rule: **`.hm-param input[type="range"] { width: 90px; accent-color… }` is dropped.** |
| B3 | [headMenu.ts:168](../headMenu.ts#L168) | `background-color: #900` missing `;`. | `background-color` *and* `cursor: default` are both invalid → disabled tools have no red tint, still show pointer cursor. |
| B4 | [main.ts](../../main.ts) `updateDisplay` | Color sub is targeted as `{ id: "random" }` but the real id is `"ColorRandom"`. Comment ("Hide terrain, disable inspect") no longer matches the code. | Silent no-op: Random-shade tool is **not** disabled. |
| B5 | [headMenu.ts:737-740](../headMenu.ts#L737-L740) | Click guard checks `tab.sub[idx].display` (the **original config**), not the current state set by `updateDisplay`. | A sub disabled in config but enabled at runtime can't be clicked. |
| B6 | [headMenu.ts:779](../headMenu.ts#L779), `updateDisplay` | Bootstrap always selects sub `0`; `updateDisplay` never re-selects when the **active** tab/sub becomes hidden/disabled. | Active tool can be a hidden/disabled one; arrows then start from an invalid position (`indexOf` → `-1`). |
| B7 | [headMenu.ts:441](../headMenu.ts#L441) | `fireVisibleParams` uses `section.querySelector('[data-param-id="…"] input')` – first match. | If two subs define a param with the same id (e.g. `brushStrength`), the hidden one's value is sent. |
| B8 | [headMenu.ts:471](../headMenu.ts#L471) | Cleanup removes radios only for the **new** config's tab ids. | Re-init with different tabs leaves orphan radios in `<body>`. |
| B9 | [headMenu.ts:455](../headMenu.ts#L455) | `console.log` on every `applyDisplay`. | Console spam (≈40 lines at boot). |
| B10 | [sections/colorMenu.ts](../sections/colorMenu.ts) | `brushStrength` has `callback_change: () => {}`. | Slider does nothing. |
| B11 | `indexIso.html` | `< !-- BagroundDialog -->` (space after `<`) is not a comment; static `<div id="HeadMenuIcons">` is removed at init anyway. | Literal text rendered in the page; dead markup. |

**Fix suggestions**

- B1: give unique ids (`player_25`, `player_20`, `player_16`, …) **and** make the component validate: `console.warn` on duplicate tab/sub ids at init.
- B2/B3: one-character fixes. Consider moving the CSS to a real `headMenu.css` so the editor/linter catches these (see §4.4).
- B4: fix id; add a dev-time warning in `updateDisplay` when an id isn't found.
- B5/B6: keep a single runtime state map (`state.display[tabId/subId]`) and derive everything from it (see §4.1).

---

## 3. Touch / landscape-mobile proposals

These keep the current look (big icons, no text labels, dark bars at the top and bottom). They only make it work better on a phone or tablet held sideways.

### 3.1 Touch targets
- Keep icons big, but guarantee a **minimum hit area of ~48×48 px** for every icon and arrow, even when the icon itself is smaller (padding or `::before` hit area).
- Params are the weak spot: range `width: 90px` and color `32×22px` are hard to use with a thumb. Use a larger range track and thumb (≥ 160px wide, ≥ 32px thumb) and a color swatch at least as large as an icon.
- `:hover` styles ([headMenu.ts:148](../headMenu.ts#L148)) never trigger on touch. Add matching `:active` feedback (quick scale-down) so a tap feels registered.

### 3.2 Gestures
- **Swipe left/right on the bottom sub-strip** = previous/next sub (Pointer Events, threshold ~30px). Same on the top bar for tabs.
- Optional `wrap: true` (last → first) so swiping never dead-ends.
- `touch-action: none` on the bars so a swipe doesn't scroll or zoom the page; `user-select: none` + `-webkit-tap-highlight-color: transparent`.

### 3.3 Active-state animation
- `is-checked` animates `font-size` and `padding`, which recalculates layout on every frame (janky on mobile) and makes the strip shift sideways. Animate **`transform: scale()`** only and reserve the space; remove `will-change: font-size, padding` ([headMenu.ts:128](../headMenu.ts#L128)). It looks the same, just smoother.
- Two classes mean "disabled": `.disabled` (arrows) and `.hm-disabled` (icons). Unify on `.hm-disabled`.

### 3.4 Landscape layout
- Sizes are mostly `rem` + `80vw`. On a phone in landscape (≈ 390px tall), the top and bottom bars take ~2 × 5rem ≈ 40% of the height. Use `clamp()` with `vh` for the bar height and icon size, e.g. `--menu-bar-height: clamp(3rem, 14vh, 5rem)`, so icons stay big without eating the map.
- Respect notches: `padding-left/right: env(safe-area-inset-left/right)` and `viewport-fit=cover` in the `<meta viewport>`.
- Optional portrait handling: a simple "rotate your device" overlay with `@media (orientation: portrait)`.

### 3.5 Params
- Keep `brushSize` either per tool or global (pick one): today it resets to 1 when a non-brush tool is chosen but is remembered per tab.
- Overflowing params scroll horizontally with a hidden scrollbar. A fade on the edges shows there's more without adding text.

### 3.6 Icons as placeholders
Since icons will be replaced later, make that swap cheap:
- `icon` accepts either an emoji string (today) or an image path / `{ src }` so real art can drop in without touching `headMenu.ts`.
- Size icons with one CSS variable (`--menu-icon-size`) so emoji and images render at the same size.

---

## 4. Architecture / API proposals

### 4.1 One state object, rendering derived from it
```ts
interface MenuState {
  activeTab: string;
  activeSub: Record<string, string>;          // by id, not index
  display: Record<string, DisplayState>;      // "tab" or "tab/sub" → state
  params: Record<string, number | string>;    // "scope/paramId" → value
}
```
- `syncHeadChecked`, `syncSubStrip`, `navigable*Indices` read from `state` instead of querying the DOM for classes.
- Fixes B5/B6/B7 by construction and makes the menu serialisable (persist last tool in `localStorage`).

### 4.2 Keep the component game-agnostic
Today `headMenu.ts` sends `setActiveTool ""`, `setBrushSize`, and knows the `brushSize` param id ([headMenu.ts:681-713](../headMenu.ts#L681-L713)). Proposal:

```ts
initHeadMenu({
  tabs,
  onSelect: ({ tab, sub }) => { /* main.ts decides what to post */ },
  onParam:  ({ scope, id, value }) => { … },
});
```
- `DialogManager.close()` + `setActiveTool ""` move to `main.ts` (`onSelect`).
- `usesBrushSize` stays in config but is interpreted by `main.ts`, not by the menu.
- `gameWorker` disappears from the component signature → easier to test, reusable in other pages (`indexIsoThree.html`).

### 4.3 Less boilerplate in sections
Most subs are just "activate this tool":
```ts
{ id: "flatten", icon: "⏹️", toolId: "flatten", usesBrushSize: true }
```
`main.ts`'s `onSelect` posts `setActiveTool` when `toolId` is set. `terrainMenu.ts` goes from ~145 lines to ~30.
Fly menu: generate subs from a table:
```ts
const ZOOMS = [
  { id: "player", icon: "🧍", scales: [2.5, 2, 1.6], gridSize: 30 },
  { id: "ground", icon: "🧚", scales: [...], gridSize: … },
  …
];
```
(Also fixes B1 — ids become `player_2.5`, etc.)

### 4.4 Styles
- Move CSS into `menu/headMenu.css` (or a `<style>` loaded once); keep only the generated `#radio-x:checked …` rules in JS.
- Fix variable typos: `--menu-back-hieght` → `--menu-bar-height`, etc.; group them in one `:root` block with the colours (`--menu-color-*` live in `headMenu.ts`, sizes live in `stylesIso.css` today).
- Replace inline `style.cssText` in `dialogHelpers.ts`, `potionMenu.ts`, `viewMenu.ts`, `infoCard.ts` with classes (`.hm-card`, `.hm-btn`, `.hm-field`). The look stays the same; it just becomes one place to change it, and the dialogs get the same big touch-friendly sizes as the menu.
- `appearance: base-select` is Chromium-only (customizable select); on iOS Safari it falls back to the native picker. Fine, just be aware of it.

### 4.5 Radio trick vs state
The CSS-only switch (`#radio-x:checked ~ #HeadMenuPanel …`) forces radios to be loose siblings in `<body>`. Once state drives rendering (§4.1), toggling an `.is-active` class on the section is simpler and the radios can go.
Developer keyboard shortcuts (tab/sub/brush size) are optional for desktop testing; they're not needed for the mobile target.

### 4.6 Lifecycle
- Return `{ updateDisplay, select(tabId, subId?), setParam(scope, id, value), getState(), destroy() }`.
- `destroy()` removes listeners, style and DOM (fixes B8; needed for hot reload).
- Mount radios + bar + panel inside one root element instead of loose children of `<body>`.

### 4.7 Smaller things
- `DialogManager` / `InfoCardManager` are singletons that `console.error` if the element is missing → fine, but `InfoCardManager.updateAllPos` uses `cardList.includes()` inside a loop (O(n²)) and injects its style on every `animateTitle` call check — use a `Set` and inject once in the constructor.
- `infoCard.ts` sets 7 inline styles per card → move to `.infocard-el` CSS.
- `param.mount` runs in `requestAnimationFrame` ([headMenu.ts:416](../headMenu.ts#L416)); elements are already in the DOM after `mountTo.appendChild(panelEl)` — call `mount` synchronously after mounting to avoid a first-frame flash.

---

## 5. Suggested plan

| Phase | Content | Size | Risk |
|-------|---------|------|------|
| **1 – Fix** | B1–B11, duplicate-id + unknown-id warnings | S (≈1h) | Very low |
| **2 – API** | §4.1 state object, §4.2 `onSelect`/`onParam`, §4.3 `toolId`, §4.6 `destroy`/`select`; keep old fields working | M | Low (config stays compatible) |
| **3 – Touch** | §3.1 hit areas + bigger params, §3.2 swipe, §3.3 transform animation, §3.4 landscape sizing + safe areas, §3.6 image-ready icons | M | Low, same look |
| **4 – CSS cleanup** | §4.4 CSS file + shared classes across dialogs/cards, §4.5 drop the radio trick | M | Visual parity only |

**Status (2026-12-16):** Phase 1 done except B10 (`brushStrength` needs a strength setting in the game engine first; `random_shade` has none). Phase 3 done, including the swipe `wrap` option (`initHeadMenu(worker, { tabs, wrap: true })`, off by default). Brush size per tool vs. global (§3.5) is still open.

Phase 1 can be done right away without changing how sections are written. Tell me which phases you want and I'll implement them.

## Decisions (2026-12-22)

- **B10, brush strength: fixed.** `brushStrength` is a setting of the engine now; `control/toolController.ts` sends it.
- **Brush size (§3.5): per tool.** Each brush tool remembers its own size (`control/brushMemory.ts`). No global size.
- **Old code:** `js/simplex-noise.js` removed (imported nowhere; the engine has `libs/engine/core/simplexNoise.ts`).
  The `_archive` folders stay: the owner keeps his old work.

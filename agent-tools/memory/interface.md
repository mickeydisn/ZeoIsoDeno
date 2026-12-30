# Interface

## Game panels (pixel style, approved and wired 2026-12-30)
- Square, compact, clear. All colours and sizes in `libs/web/gameUi/kit/theme.css`; panels are made only of
  kit pieces (`libs/web/gameUi/kit/`), never own button, frame or colour. Missing piece: put it beside the
  panel and say so. `ui_styles_test.ts` refuses unused CSS and colours outside the theme.
- Why: rounded boxes and large text were confusing and out of tone with the pixel art.
- Day/night, people and pause stay on the right. No name labels left on the map (station names only while
  the train panel or "show routes" is on). Every window and the stocks close or fold. Build shows all
  families and ages. Never drop a function.
- One click acts; what costs or destroys keeps a 3 s cancel. Goods are squares with numbers, crews are
  little people. French, short, nothing said twice.
- Keep the `data-*` marks and aria labels that tests and `shell/steady.ts` use; no jump or lost focus on
  redraw (`morph`, `anchor`).
- Approved mockup: `agent-tools/archive/interface/`. Trial page without the engine:
  `../skills/try-interface.md`.

## Building windows (12-26)
- Same tabs everywhere: function, settings, then "Amélioration" (improve / build / demolish).
- Goods and filters are squares (filters with a maximum), never rows. Demolition uses the same cards as
  construction with the count standing. Crews set with the little people, not with minus/plus.
- Why: everything in one column was a catastrophe. A new function goes in one of these tabs.
- Show a clickable mockup before a big interface change.

## Research window (Savoir, approved 12-26)
- Each age shows the same panels in the same places. The composed building is in the panel title; small
  arrows only inside a panel; the whole chain lights up on choice. One research unlocks one thing.
- Improvements sit in the panel they serve; a small icon tells improvement / quarter building / single one.
- Refused: swimlanes with long lines everywhere, square boxes with sub-menus.

## Other windows and pages
- Quarter inventory ("the game age by age"): look of the refonte study, everything read from the live
  configs, nothing typed by hand; one row per block, small pictures, detail on click. Outposts and dungeons
  use the same tables: fixed blocks are "Bloc isolé"; only the cut ruins take quarter words. Extend this
  app, not the study page.
- Editor apps: one shared look and menu; header = title, Reload, Save, Force, extra options below; lists
  left, details right; collapsible sections; explicit Save, never silent writes.
- Phones: bigger, spaced buttons (action buttons about 98 px), icons over text.
- A shared CSS class name between a menu button and an in-game element once broke a menu.
- "The game age by age" is `apps/quarter-inventory`. Most pixel panels were checked on the trial page only,
  not by the owner in play (2026-12-30, unsure).

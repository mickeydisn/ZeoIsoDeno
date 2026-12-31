/**
 * Browser trial: every menu of the 2D page opened and used, on a desktop and on a 390x800 touch screen.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/panels/trials/menus.ts desktop|phone   (server.ts running on port 8105)
 */
import { check, finish, launch, openPage, type Session, VIEWS, wait } from "./pages.ts";

const browser = await launch();

/** Buttons with no tooltip, among those of the page. */
const untitled = (s: Session) =>
  s.page.evaluate(() =>
    [...document.querySelectorAll("button, [role=button]")].filter((b) => !b.getAttribute("title")).map((b) => b.outerHTML.slice(0, 80))
  );

/** Is the element inside the window? */
const inWindow = (s: Session, selector: string) =>
  s.page.evaluate((sel) => {
    const r = document.querySelector(sel)?.getBoundingClientRect();
    return !!r && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1;
  }, selector);

// one view per run keeps a run under 5 minutes: menus.ts desktop | phone
for (const view of (Deno.args.length ? Deno.args : Object.keys(VIEWS)) as (keyof typeof VIEWS)[]) {
  console.log(`--- ${view}`);
  const s = await openPage(browser, view);
  await s.load();
  await s.shot("01-start");
  check("start panel on first visit", !!(await s.page.$("#startPanel")));
  await s.press('[data-start="create"]');
  check("menu shown in create mode", await inWindow(s, "#HeadMenuIcons"));
  check("minimap and day shown", !!(await s.page.$("#minimap")) && (await s.page.$eval("#dayLabel", (e) => e.textContent ?? "")).startsWith("Day 1"));

  const tabs = await s.page.$$eval("#HeadMenuIcons [data-tab-id]", (l) => l.map((e) => (e as HTMLElement).dataset.tabId!));
  for (const tab of tabs) {
    await s.press(`#HeadMenuIcons [data-tab-id="${tab}"]`);
    const subs = await s.page.$$eval(`#section-${tab} [data-sub-id]`, (l) =>
      l.filter((e) => !e.matches(".hm-hidden, .hm-disabled")).map((e) => (e as HTMLElement).dataset.subId!));
    // the zoom tab has 17 levels that only redraw the map: a few are enough
    for (const sub of tab === "fly" ? [subs[5], subs[2]] : subs) {
      // bring the icon into the strip (it scrolls), then press it
      await s.page.$eval(`#section-${tab} [data-sub-id="${sub}"]`, (e) => e.scrollIntoView({ inline: "center", block: "nearest" }));
      await s.press(`#section-${tab} [data-sub-id="${sub}"]`);
      const chosen = await s.page.$eval(`#section-${tab} [data-sub-id="${sub}"]`, (e) => e.classList.contains("is-checked"));
      if (!chosen) check(`${tab}/${sub} chosen`, false);
      if (await s.page.$("#mainDialog[open]")) {
        check(`${tab}/${sub} dialog inside the window`, await inWindow(s, "#mainDialog .dlg"));
        await s.shot(`02-${tab}-${sub}-dialog`);
      }
    }
    check(`tab ${tab}: ${subs.length || "no"} tools used`, true);
    await s.shot(`02-${tab}`);
  }
  check("every button has a tooltip", (await untitled(s)).length === 0, await untitled(s));

  // the dialogs behind a button of the bottom panel
  const tool = async (tab: string, sub: string) => {
    await s.press(`#HeadMenuIcons [data-tab-id="${tab}"]`);
    await s.page.$eval(`#section-${tab} [data-sub-id="${sub}"]`, (e) => e.scrollIntoView({ inline: "center", block: "nearest" }));
    await s.press(`#section-${tab} [data-sub-id="${sub}"]`);
  };
  const dialogButton = async (name: string) => {
    await wait(300);
    check(`dialog ${name} open and inside the window`, !!(await s.page.$("#mainDialog[open]")) && await inWindow(s, "#mainDialog .dlg"));
    await s.shot(`03-${name}`);
  };

  await tool("view", "configure");
  await s.press('[title="Choose which layers the map shows"]');
  await dialogButton("view");

  await tool("potion", "craft_potion");
  await s.press('[title="Open the potion workshop"]');
  await dialogButton("craft");
  await s.page.type(".potion-name-input", `Trial ${view}`);
  await s.page.select("#mainDialog select", await s.page.$eval("#mainDialog select option:nth-child(2)", (o) => (o as HTMLOptionElement).value));
  await s.press('[title="Add the action to the potion"]');
  await s.press('[title="Save the potion"]');
  await wait(800);
  await tool("potion", "potion_list");
  await s.press('[title="Open potions and items"]');
  await dialogButton("inventory-potions");
  check("the crafted potion is in the inventory", (await s.page.$$eval(".potion-row-name", (l) => l.map((e) => e.textContent))).includes(`Trial ${view}`));
  await s.press('[data-inventory-tab="items"]');
  await dialogButton("inventory-items");
  await tool("potion", "use_potion");
  check("the potion is in the quick bar", !!(await s.page.$(`.potion-slot[title^="Trial ${view}"]`)));

  // the brush size of each tool is remembered
  const setRange = (value: number) =>
    s.page.$eval('#section-terrain [data-param-id="brushSize"] input', (e, v) => {
      (e as HTMLInputElement).value = String(v);
      e.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  const range = () => s.page.$eval('#section-terrain [data-param-id="brushSize"] input', (e) => Number((e as HTMLInputElement).value));
  await tool("terrain", "raise_terrain");
  await setRange(9);
  await tool("terrain", "flatten");
  const other = await range();
  await tool("terrain", "raise_terrain");
  check("brush size kept per tool", other === 1 && await range() === 9, [other, await range()]);

  // swipe on the bottom strip changes the tool
  const checked = () => s.page.$eval("#section-terrain [data-sub-id].is-checked", (e) => (e as HTMLElement).dataset.subId);
  const before = await checked();
  await s.page.$eval("#section-terrain .hm-sub-strip", (strip) => {
    const at = (type: string, x: number) => strip.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: 0, bubbles: true }));
    at("pointerdown", 200);
    at("pointerup", 100);
  });
  await wait(300);
  check("swipe changes the tool", before !== await checked(), [before, await checked()]);

  // play mode: the menus are gone, the arrows of a touch screen are there
  await s.press("#modeSwitch");
  check("play mode hides the menu", await s.page.$eval("#HeadMenuRoot", (e) => !!(e as HTMLElement).hidden));
  const mini = () => s.page.$eval("#minimap", (c) => (c as HTMLCanvasElement).toDataURL());
  await wait(700);
  const start = await mini();
  if (view === "desktop") {
    await s.page.keyboard.down("ArrowRight");
    await wait(2500);
    await s.page.keyboard.up("ArrowRight");
  } else {
    check("touch arrows shown", await inWindow(s, "#touchPad .pad-right"));
    const box = (await (await s.page.$("#touchPad .pad-right"))!.boundingBox())!;
    const finger = await s.page.touchscreen.touchStart(box.x + box.width / 2, box.y + box.height / 2);
    await wait(2500);
    await finger.end();
  }
  await wait(900);
  check("walking moves the minimap", start !== await mini());
  await s.shot("04-play");

  // minimap zoom
  const zoomed = await mini();
  await s.press('#minimapBox [title="Zoom out"]');
  await wait(700);
  check("minimap zoom changes the picture", zoomed !== await mini());

  // the error screen
  await s.page.evaluate(() => setTimeout(() => {
    throw new Error("trial error");
  }));
  await wait(400);
  // thrown from the trial's own script, the browser may hide the message ("Script error.")
  const message = await s.page.$eval("#errorScreen .error-message", (e) => e.textContent ?? "");
  check("a readable error screen", /trial error|Script error/.test(message), message);
  await s.shot("05-error");
  await s.press('[title="Close and keep playing"]');
  check("error screen closed", !(await s.page.$("#errorScreen")));

  // the mode is remembered
  await s.load();
  check("play mode remembered, no start panel", !(await s.page.$("#startPanel")) && await s.page.$eval("#HeadMenuRoot", (e) => !!(e as HTMLElement).hidden));

  const errors = s.errors.filter((e) => !e.includes("trial error"));
  check("no console error", errors.length === 0, errors.slice(0, 8));
  await s.context.close();
}

await browser.close();
finish();

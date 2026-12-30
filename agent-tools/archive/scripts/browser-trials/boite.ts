/**
 * Browser trial: a box of items is written, placed on the map, tapped in play mode and taken into the bag.
 *   deno run -A --no-lock boite.ts desktop|phone     (server of serveur.ts; then `git checkout data` in the worktree)
 */
import { check, finish, launch, openPage, VIEWS, wait } from "./outils.ts";

const view = (Deno.args[0] ?? "desktop") as keyof typeof VIEWS;
const browser = await launch();
const s = await openPage(browser, view);
// a free tile next to the player, in the middle of the window
const AT = { x: VIEWS[view].width / 2 + 60, y: VIEWS[view].height / 2 + 60 };

await s.load();
await s.press('[data-start="create"]');
await s.press('#HeadMenuIcons [data-tab-id="Struct"]');
await s.page.$eval('#section-Struct [data-sub-id="itemsBox"]', (e) => e.scrollIntoView({ inline: "center", block: "nearest" }));
await s.press('#section-Struct [data-sub-id="itemsBox"]');
await s.press('[title="Write a new box"]');
await s.page.type("#itemsbox-title", "Trial box");
await s.page.type("#itemsbox-items", "wood x 5");
await s.shot("08-box-editor");
await s.press('[title="Save the box"]');
await wait(500);
await s.pressAt(AT.x, AT.y);
await wait(500);
await s.shot("08-box-placed");

await s.press("#modeSwitch");
await s.pressAt(AT.x, AT.y);
await wait(500);
check("a tap on the box opens it", !!(await s.page.$("#mainDialog[open]")));
await s.shot("08-box-open");
await s.press('[title="Put the items in your bag"]');
await wait(500);
await s.press("#hudInventory");
await s.press('[data-inventory-tab="items"]');
const bag = await s.page.$eval("#mainDialog", (e) => e.textContent ?? "");
check("the items are in the bag", /wood/.test(bag) && /5/.test(bag), bag.replace(/\s+/g, " ").slice(0, 120));
await s.shot("08-bag");

check("no console error", s.errors.length === 0, s.errors.slice(0, 8));
await browser.close();
finish();

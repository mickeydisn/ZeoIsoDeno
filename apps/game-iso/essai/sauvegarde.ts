/**
 * Browser trial of STORY_001 5.5: edit tiles in the game, reload (IndexedDB path), clear the site data, reload
 * (server path). The tiles are read in the "look" tab.
 *   deno run -A --no-lock sauvegarde.ts     (server of serveur.ts; then `git checkout data` in the worktree)
 */
import { check, finish, launch, openPage, type Session, URL_GAME, wait } from "./outils.ts";

// open ground, away from the statues of the start (on them the level does not move)
const AT = { x: 1000, y: 520 };
const browser = await launch();
const s = await openPage(browser, "desktop");

const tab = (id: string) => s.press(`#HeadMenuIcons [data-tab-id="${id}"]`);
/** The level of the tile under AT. */
async function level(s: Session): Promise<{ position: string; level: number }> {
  await tab("inspect");
  await s.page.mouse.move(AT.x + 40, AT.y + 20);
  await wait(200);
  await s.page.mouse.move(AT.x, AT.y);
  await wait(800);
  return await s.page.$eval("#infoCell", (cell) => {
    const value = (label: string) =>
      [...cell.querySelectorAll(".inspect-row")].find((r) => r.textContent!.includes(label))?.querySelector(".inspect-value")?.textContent ?? "";
    return { position: value("Position:"), level: Number(value("Level:")) };
  });
}

await s.load();
await s.press('[data-start="create"]');
const before = await level(s);
await tab("terrain");
await s.press('#section-terrain [data-sub-id="raise_terrain"]');
// what the page and its worker say about the clicks, printed when the tile does not move
const said: string[] = [];
s.page.on("console", (m) => said.push(m.text().slice(0, 200)));
s.page.on("workercreated", (w: any) => w.on?.("console", (m: any) => said.push(`worker: ${m.text().slice(0, 200)}`)));
for (let i = 0; i < 4; i++) await s.pressAt(AT.x, AT.y);
const edited = await level(s);
check("the tile is raised", edited.position === before.position && edited.level > before.level, [before, edited]);
await s.shot("06-edited");
if (edited.level <= before.level) console.log(said.filter((t) => /click|tool|error/i.test(t)).slice(0, 12).join("\n"));
await wait(7000); // IndexedDB (1 s debounce) then the server (every 5 s)

await s.load();
const local = await level(s);
check("after a reload, the tile is still raised (IndexedDB)", local.level === edited.level, [edited, local]);

// clear the site data: only the server has the edit
const client = await s.page.createCDPSession();
await s.page.goto("about:blank");
await client.send("Storage.clearDataForOrigin", { origin: new URL(URL_GAME).origin, storageTypes: "all" });
await s.load();
check("site data cleared: the start panel is back", !!(await s.page.$("#startPanel")));
await s.press('[data-start="create"]');
const server = await level(s);
check("after clearing the site data, the tile comes from the server", server.level === edited.level, [edited, server]);
await s.shot("06-from-server");

check("no console error", s.errors.length === 0, s.errors.slice(0, 8));
await browser.close();
finish();

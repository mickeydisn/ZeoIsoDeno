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
/**
 * The tile under AT, or (with `want`) the tile `want` wherever its top is now: a raised tile stands higher on the
 * screen, and the pointer on its side wall picks nothing. Looks upwards from AT until the panel shows it.
 */
async function level(s: Session, want?: string): Promise<{ position: string; level: number }> {
  await tab("inspect");
  let read = { position: "", level: NaN };
  // under load a move may be made before the map is drawn: the panel then stays on the corner (-15, -15)
  for (let i = 0; i < 20; i++) {
    const up = want ? (i % 13) * 10 : 0;
    await s.page.mouse.move(AT.x + 40, AT.y - up + 20);
    await wait(200);
    await s.page.mouse.move(AT.x, AT.y - up);
    await wait(500);
    read = await readCell(s);
    if (want ? read.position === want : read.position !== "(-15, -15)") break;
  }
  return read;
}

function readCell(s: Session): Promise<{ position: string; level: number }> {
  return s.page.$eval("#infoCell", (cell) => {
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
const edited = await level(s, before.position);
check("the tile is raised", edited.position === before.position && edited.level > before.level, [before, edited]);
await s.shot("06-edited");
if (edited.level <= before.level) console.log(said.filter((t) => /click|tool|error/i.test(t)).slice(0, 12).join("\n"));
await wait(7000); // IndexedDB (1 s debounce) then the server (every 5 s)

await s.load();
await s.shot("06-reloaded");
const local = await level(s, before.position);
check("after a reload, the tile is still raised (IndexedDB)", local.level === edited.level, [edited, local]);

// clear the site data: only the server has the edit
const client = await s.page.createCDPSession();
await s.page.goto("about:blank");
await client.send("Storage.clearDataForOrigin", { origin: new URL(URL_GAME).origin, storageTypes: "all" });
await s.load();
check("site data cleared: the start panel is back", !!(await s.page.$("#startPanel")));
await s.press('[data-start="create"]');
const server = await level(s, before.position);
check("after clearing the site data, the tile comes from the server", server.level === edited.level, [edited, server]);
await s.shot("06-from-server");

// the player walks away from the start: it must be found there again
const walked = async () => await s.page.evaluate(() => localStorage.getItem("game-iso.player"));
await s.page.keyboard.down("ArrowUp");
await wait(1500);
await s.page.keyboard.up("ArrowUp");
await wait(1500);
const place = await walked();
check("the player walked and its place is kept", !!place && place !== '{"x":0,"y":0}', place);
await s.load();
check("after a reload, the player is where it left", await walked() === place, [place, await walked()]);
check("no console error", s.errors.length === 0, s.errors.slice(0, 8));
await browser.close();
finish();

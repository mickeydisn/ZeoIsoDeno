/**
 * Pictures of every panel and tab, with what goes wrong while each opens. Its own server on a free port and its own
 * headless browser, one page at a time; every write the page asks for is refused, and its storage is thrown away.
 * Command: imported by run.ts. Output: notebook/panels/img/*.png and a `Result` per panel.
 */
import { startServer } from "../shared/server.ts";
import { openGame, type Player, wait } from "../shared/player.ts";
import { HERE, OUT, type Panel, ROOT } from "./catalog.ts";
import { keptGame } from "./saves.ts";

export interface Picture {
  file: string;
  tab: string;
  label: string;
}
export interface Result {
  pictures: Picture[];
  /** Why it did not open. */
  failed?: string;
  errors: string[];
  cut: string[];
}
export interface Survey {
  [build: string]: { frame: string; tabs: string[] }[];
}

const ORDER = ["title", "title2", "a7", "a7-loupe", "a7-tel", "a7-maire", "a7-fin", "a5", "create"];
const INPAGE = await Deno.readTextFile(`${HERE}inpage.js`);

async function play(p: Player, step: string): Promise<void> {
  const w = step.match(/^A\.wait\((\d+)\)$/);
  if (w) return void await wait(Number(w[1]));
  // the real mouse and keys, where a script is not enough
  if (step === "hover") {
    const at = await p.ask("A.spot()");
    await p.page.mouse.move(at.x - 3, at.y);
    await p.page.mouse.move(at.x, at.y);
  } else if (step.startsWith("alt-until:")) {
    // Alt turns the loupe to its next view: until the wanted one shows
    for (let i = 0; i < 4 && !await p.ask(`A.box(${JSON.stringify(step.slice(10))})`); i++) await p.page.keyboard.press("Alt"), await wait(1500);
  } else if (step === "reload") {
    await p.open();
    await p.ask(INPAGE);
    await wait(2000);
  } else if (step.startsWith("key:")) await p.page.keyboard.press(step.slice(4));
  else await p.ask(step);
  await wait(150);
}

/** The page of one group of panels, ready to be asked. */
async function prepare(port: number, group: string): Promise<{ p: Player; fresh: () => Promise<void> }> {
  const p = await openGame(String(port), `${OUT}img`);
  // "-tel": a phone held sideways, with touch
  await p.page.setViewport(group.endsWith("-tel") ? { width: 844, height: 390, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
  await p.page.setRequestInterception(true);
  p.page.on("request", (r: any) => r.method() === "GET" || r.method() === "HEAD" ? r.continue() : r.respond({ status: 204 }));
  const fresh = async () => {
    await p.open();
    await p.ask(INPAGE);
    await wait(1500);
  };
  await fresh();
  if (group === "title2") {
    await p.newGame();
    await wait(2500);
  }
  if (group.startsWith("a")) {
    await p.importGame(await keptGame(group.slice(0, 2)));
    await wait(7000);
  }
  if (group === "create") {
    await p.page.goto(`http://127.0.0.1:${port}/game-iso2/create.html`, { waitUntil: "domcontentloaded" });
    await p.page.waitForFunction("!!document.querySelector('#HeadMenuIcons')", { timeout: 60000, polling: 200 });
    await p.ask(INPAGE);
    // its drawing loop soon keeps the headless page too busy to answer: stopped as soon as the menu is there
    await wait(800);
    await p.ask("window.requestAnimationFrame = () => 0");
  }
  return { p, fresh };
}

async function one(p: Player, panel: Panel, fresh: () => Promise<void>): Promise<Result> {
  const shot = panel.shot!, result: Result = { pictures: [], errors: [], cut: [] };
  let before = p.errors.length;
  try {
    // the menus before the game keep their place: each one from a new page
    if (shot.save.startsWith("title")) await fresh(), before = p.errors.length;
    else await p.ask("A.reset()"), await wait(300);
    for (const step of shot.do) await play(p, step);
    await wait(500);
    const take = async (tab: string, label: string) => {
      const clip = await p.ask(`A.box(${JSON.stringify(shot.sel)})`);
      if (!clip || clip.width < 2 || clip.height < 2) throw new Error(`rien de visible pour ${shot.sel}`);
      const file = `${panel.id}${tab && "-" + tab.replace(/\W/g, "")}.png`;
      await p.page.screenshot({ path: `${OUT}img/${file}`, clip, captureBeyondViewport: false });
      result.pictures.push({ file, tab, label });
      result.cut.push(...(await p.ask(`A.check(${JSON.stringify(shot.sel)})`) as string[]).map((c) => (label ? `${label} : ${c}` : c)));
    };
    const tabs: { i: number; id: string; label: string }[] = shot.tabs ? await p.ask(`A.tabs(${JSON.stringify(shot.tabs)})`) : [];
    if (!tabs.length) await take("", "");
    for (const t of tabs) {
      await p.ask(`A.pick(${JSON.stringify(shot.tabs)}, ${t.i})`);
      await wait(400);
      await take(t.id, t.label);
    }
  } catch (e) {
    result.failed = String((e as Error).message ?? e).split("\n")[0].replace(/^Error: /, "");
  }
  result.errors = [...new Set(p.errors.slice(before))].filter((e) => !e.includes("essai audit")).slice(0, 4);
  result.cut = [...new Set(result.cut)].slice(0, 8);
  return result;
}

function freePort(): number {
  const l = Deno.listen({ hostname: "127.0.0.1", port: 0 }), { port } = l.addr as Deno.NetAddr;
  l.close();
  return port;
}

export async function shoot(panels: Panel[], log: (text: string) => void): Promise<{ results: Map<string, Result>; survey: Survey }> {
  const results = new Map<string, Result>(), survey: Survey = {}, stop = new AbortController(), port = freePort();
  await Deno.mkdir(`${OUT}img`, { recursive: true });
  const back = Deno.cwd();
  await startServer(port, stop.signal, ROOT);
  try {
    for (const group of ORDER) {
      // those that break the page come last
      const mine = panels.filter((x) => x.shot?.save === group).sort((x, y) => Number(x.shot!.last ?? false) - Number(y.shot!.last ?? false));
      if (!mine.length) continue;
      let page: Player | undefined;
      try {
        const { p, fresh } = await prepare(port, group);
        page = p;
        for (const panel of mine) {
          const r = await one(p, panel, fresh);
          results.set(panel.id, r);
          log(`${r.failed ? "NON" : "ok "} ${panel.id}${r.failed ? " : " + r.failed : ` (${r.pictures.length})`}`);
        }
        if (group === "a7" || group === "a5") Object.assign(survey, await p.ask("A.survey()"));
      } catch (e) {
        const why = `page « ${group} » : ${String((e as Error).message ?? e).split("\n")[0]}`;
        log(`NON ${why}`);
        for (const panel of mine) if (!results.has(panel.id)) results.set(panel.id, { pictures: [], errors: [], cut: [], failed: why });
      } finally {
        await page?.browser.close();
      }
    }
  } finally {
    stop.abort();
    Deno.chdir(back);
  }
  return { results, survey };
}

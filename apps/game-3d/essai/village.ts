/**
 * A second town seen for real: founded with its cart, lived 10 minutes of game, then reached from the list
 * of places of the window "Ville". Shortcuts of the trial: the research, the age and the goods are given.
 *   deno run -A --no-lock village.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("village");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 120000 });
  await wait(6000);
  const founded = await p.evaluate(() => {
    const j = (globalThis as any).__jeu, s = j.session.state;
    s.age = 6;
    s.unlocks = j.session.rules.unlocks.map((u: any) => u.id);
    s.inventory.size = 40;
    s.inventory.slots = ["plank", "cutstone", "rope"].map((id) => ({ id, n: 20 }));
    const home = s.home ?? s.player;
    for (let d = 50; d < 140; d += 10) {
      for (let a = 0; a < 12; a++) {
        const x = Math.round(home.x + Math.cos(a / 2) * d), y = Math.round(home.y + Math.sin(a / 2) * d);
        if (!j.works.groundOf([{ x: x - 8, y }, { x, y }, { x: x + 8, y }, { x, y: y - 8 }, { x, y: y + 8 }])?.dry) continue;
        const said = j.session.dispatch({ type: "foundTown", x, y, biome: "forest", name: "Beaubois" });
        if (s.towns?.length) return { x, y, said: said.map((e: any) => e.type) };
      }
    }
    return null;
  });
  t.check("town founded on dry land", !!founded, founded);
  const town = await p.evaluate(() => {
    const j = (globalThis as any).__jeu;
    for (let i = 0; i < 600; i++) j.session.dispatch({ type: "tick", dt: 1 });
    return j.session.state.towns[0];
  });
  t.check("10 minutes later it is a village", town.people >= 16, town);
  const button = async (text: string) => {
    const ok = await p.evaluate((text: string) => {
      const list = [...document.querySelectorAll("button")].filter((b) => (b as HTMLElement).innerText.includes(text) && (b as HTMLElement).offsetParent);
      (list.at(-1) as HTMLElement | undefined)?.click();
      return list.length > 0;
    }, text);
    t.check(`button "${text}"`, ok);
    await wait(1200);
  };
  await button("Ville");
  await p.screenshot({ path: `${out}/fenetre-lieux.png` as any });
  await button("Y aller");
  await button("✕");
  await p.evaluate(() => ((globalThis as any).__w3d.player.top.px = 30));
  await wait(15000);
  await p.screenshot({ path: `${out}/village.png` as any });
} finally {
  await b.close();
  t.finish();
}

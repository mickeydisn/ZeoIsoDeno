/**
 * Pictures of the two windows of the trade routes on a kept game: route shut, route open, large outpost, trading post, the outpost on the map.
 * Command: deno run -A --no-lock --no-check agent-tools/mayor/outposts/windows.ts <port of server.ts> <out folder> [village] [kept game .json.gz]
 * Output: <out folder>/NN-name.png, and the text of each window. The goods needed are put in the reserve of the post beforehand.
 */
import { openGame, wait } from "../../shared/player.ts";
import { referenceGame } from "../../panels/saves.ts";

const [port = "8117", out = ".", village = "forest_folk", given] = Deno.args;
const kept = given ?? await referenceGame("montagne1", 4);
const GOODS = ["plank", "cutstone", "stone", "wood", "rope", "brick", "beam", "smoked_fish", "thatch", "lamp", "hinge", "pot", "wheel", "bread", "torch", "bucket"];
Deno.mkdirSync(out, { recursive: true });
const p = await openGame(port, out);
const text = async (what: string) => console.log(`${what}:`, await p.ask(`[...document.querySelectorAll('[data-dialog]')].filter((d) => d.offsetWidth).map((d) => d.innerText.replace(/\\n+/g, ' | ')).join(' ### ')`));
const press = async (selector: string) => (await p.ask(`document.querySelector('${selector}')?.scrollIntoView({ block: 'center' })`), await p.click(selector), await wait(500));
const pass = (seconds: number) => p.ask(`(() => { for (let i = 0; i < ${seconds}; i++) __jeu.session.update(1); })()`);
/** A village growing asks something in the middle of the screen: answered, then pictured. */
const shot = async (name: string) => {
  for (let i = 0; i < 4 && await p.ask("document.body.innerText.includes('grandit')"); i++) await p.click("Métiers", 1).catch(() => {}), await wait(700);
  await p.shot(name);
};
const show = () => p.ask(`dispatchEvent(new CustomEvent('zeoiso-outpost', { detail: '${village}' }))`);
try {
  await p.open();
  await p.importGame(kept, (game: any) => {
    game.tradeRoads = {};
    const post = game.placed.find((q: any) => q.build === "tradepost"), store = game.placed.find((q: any) => q.id === post.part.of);
    post.trade = [];
    for (const id of GOODS) store.store = [...store.store.filter((x: any) => x?.id !== id), { id, n: 90 }];
  });
  await wait(4000);
  await show(), await wait(5000);
  await shot("route-fermee"), await text("shut");
  await press('[data-do="open"]');
  await pass(900), await wait(1500), await text("open");
  for (const on of await p.ask(`[...document.querySelectorAll('[data-deal$=":on"]')].map((b) => b.dataset.deal)`) as string[]) await press(`[data-deal="${on}"]`);
  // room for more, or the full reserves of the kept game stop every trip
  await p.ask(`(() => { const s = __jeu.session, d = s.state.neighbours['${village}'].deals; for (const deal of Object.keys(d)) s.dispatch({ type: 'setDeal', village: '${village}', deal, limit: 3000 }); })()`);
  await pass(20), await wait(1500);
  await shot("route-ouverte"), await text("deals");
  for (let i = 0; i < 2; i++) await press('[data-do="grow"]').catch((e) => console.log(String(e)));
  await wait(6000), await shot("avant-poste-grand"), await text("large");
  await p.page.keyboard.press("Escape"), await wait(1500), await shot("carte");
  // a merchant half way, by day
  for (let i = 0; i < 40; i++) {
    const at = await p.ask(`(() => { const s = __jeu.session.state, t = s.placed.flatMap((q) => q.trade ?? []).find((r) => r.village === '${village}')?.trips?.[0], h = document.body.innerText.match(/(\\d+)H\\d\\d/); return t && h && h[1] >= 8 && h[1] < 18 && Math.abs((t.back - s.time) - 40) < 15; })()`);
    if (at) break;
    await pass(15), await wait(60);
  }
  await wait(1200);
  const road = await p.ask(`(() => { const r = __jeu.session.state.tradeRoads['${village}'].nodes, n = r[r.length >> 1]; if (n) __jeu.isoHud.shell.look(n.x, n.y); return [r.length, n]; })()`);
  console.log("road", JSON.stringify(road)), await wait(3500), await shot("chemin");
  await p.ask(`(() => { const s = __jeu.session.state, q = s.placed.find((x) => x.build === 'tradepost'); __jeu.isoHud.openPart?.(q.id); __jeu.isoHud.openBuilding?.(q.id); __jeu.isoHud.grow.open(q.part.of); })()`);
  await wait(800), await p.click("Commerce"), await wait(800);
  await shot("comptoir"), await text("post");
} catch (e) {
  console.log(String(e)), await p.shot("erreur");
} finally {
  console.log(p.errors.slice(0, 8).join("\n") || "no page error");
  await p.browser.close();
}

// The pictures of the games menu that are seen in the games themselves: La Grande Carte, Le Rempart, Les Foyers, Les Mauvais Coups.
// Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/menuPictures.ts [bigmap rempart foyers city]
// Output: writes apps/demo-dungeon/web/img/<id>.png (900 x 530), from its own read-only server.
import { cardsOf } from "../../apps/demo-dungeon/web/js/linked/core.ts";
import { Game, openSite, ROOT, wait } from "./audit/game.ts";

const ALL = ["bigmap", "rempart", "foyers", "city"], named = ALL.filter((id) => Deno.args.includes(id));
const VIEW = { width: 900, height: 530 }, site = await openSite();
const path = (id: string) => `${ROOT}apps/demo-dungeon/web/img/${id}.png` as `${string}.png`;
const ONLY_CANVAS = `document.head.append(Object.assign(document.createElement("style"), { textContent: "body * { visibility: hidden !important } canvas { visibility: visible !important }" }))`;

/** The page « Jeux d’arène » of a save with these sectors, then the map. */
async function map(g: Game, sectors: unknown[]): Promise<void> {
  await g.ask(`localStorage.setItem("demo-dungeon:linked", ${JSON.stringify(JSON.stringify({ v: 1, science: 99, later: [99, 99, 99, 99, 99, 99], lend: true, sectors }))})`);
  await g.load();
  await g.ask(`trial.ui.app.show(null); trial.ui.app.turn("more")`), await wait(400);
  await g.page.click(".app .game.bigmap"), await wait(1500);
}
const sector = (at: number[], role: string, cards: string[], seed: number, stars: number) => ({ id: `s${at}`, at, role, cards, seed, stars });

const SHOOT: Record<string, (g: Game) => Promise<void>> = {
  /** Sectors round the Heart, most of them held (shown so, whatever their sum), without their long names. */
  async bigmap(g) {
    const ring = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [2, -1], [-2, 1], [1, 1], [-1, 2]], roles = ["rempart", "foyers", "fonderie"];
    const own: Record<string, string[]> = { rempart: ["necropolis", "camp"], foyers: ["fire3", "feast3"], fonderie: ["haul3", "haul2"] };
    await map(g, ring.map((at, i) => sector(at, i === 9 ? "foyers" : roles[i % 3], own[i === 9 ? "foyers" : roles[i % 3]], i + 3, 1 + i % 3)));
    await g.ask(`[...document.querySelectorAll(".bm-map g.half")].forEach((e, i) => { if (i % 3 === 2) return; e.classList.replace("half", "full"); e.querySelector(".fill")?.remove(); [...e.querySelectorAll("text")].at(-1).textContent = "★★★".slice(0, 2 + i % 2); });
      for (const t of document.querySelectorAll(".bm-map text")) if (t.classList.contains("age") || /[a-z]{3}/i.test(t.textContent)) t.remove();
      document.head.append(Object.assign(document.createElement("style"), { textContent: "body * { visibility: hidden !important } .bm-map, .bm-map * { visibility: visible !important } .bm-map { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 999 }" }))`);
    await wait(500);
  },
  /** A mine with its turrets, and the monsters on their way to it. */
  async rempart(g) {
    await arena(g, "rempart", cardsOf(3).slice(0, 2) as string[]);
    await g.ask(`(() => { const { siege: s } = rempart; s.p.earned += 9000; const o = s.field.patches[0], w = s.p.grid.w, c = o.core[0]; s.placeMine(o);
      let n = 0;
      for (let r = 3; r < 7 && n < 6; r++) for (const [dx, dy] of [[-r, 1], [r, -1], [1, r], [-1, -r], [r, r - 1], [-r, -r + 1]]) if (n < 6 && !s.place(["arrow", "hammer", "arrow"][n % 3], c + dx + dy * w)) n++;
      s.running = true, s.queue = [...s.waves[0].foes, ...s.waves[0].foes, ...s.waves[0].foes], s.clock = 0, s.maps(); })()`);
    await g.ask(ONLY_CANVAS), await wait(22_000);
    await g.ask("rempart.view.pinch(2.6)"), await wait(800);
    for (let i = 0; i < 8; i++) await g.ask(`(() => { const { siege: s, view } = rempart, [x, y] = view.screenOf(s.p, s.mines[0].cell, 0); view.pan((450 - x) * 0.6, (360 - y) * 0.6); })()`), await wait(500);
  },
  /** The town, its houses and a ride. */
  async foyers(g) {
    await arena(g, "foyers", ["fire3", "feast3"]);
    await g.ask(ONLY_CANVAS), await wait(2500);
    await g.ask("foyers.view.pinch(2.2); foyers.view.pan(40, 170)"), await wait(2000);
  },
  /** « Les Mauvais Coups », in the street, a few steps on. */
  async city(g) {
    await g.ask(`Promise.all([import("/demo-dungeon/js/decks/daily.ts"), import("/demo-dungeon/js/decks/decks.ts")]).then(([d, t]) => trial.ui.app.act.city(d.surpriseOf(7, t.DECK_IDS, "normal"), "normal", false))`);
    await g.enter(), await wait(2500), await g.ask(ONLY_CANVAS);
    await g.page.keyboard.down("ArrowUp"), await wait(1200), await g.page.keyboard.up("ArrowUp"), await wait(700);
  },
};
/** One sector of that game beside the Heart, opened and begun. */
async function arena(g: Game, role: "rempart" | "foyers", cards: string[]): Promise<void> {
  await g.page.setViewport({ width: 900, height: 700 });
  await map(g, [sector([1, 0], role, cards, 13, 2)]);
  const hex = ".bm-map g.hex:not(.free):not(.heart)";
  await g.ask(`document.querySelector("${hex}").dispatchEvent(new MouseEvent("click", { bubbles: true }))`), await wait(500);
  await g.ask(`document.querySelector(".bm-go").click()`);
  await g.until(`(() => { const r = document.querySelector(".side:not(.bigmap) .ready"); return r && !r.hidden })()`, 90_000);
  await g.page.click(".side:not(.bigmap) .ready .go"), await wait(1500);
  await g.page.setViewport(VIEW), await wait(600);
}

for (const id of named.length ? named : ALL) {
  const g = await Game.open(site, VIEW);
  await SHOOT[id](g);
  await g.page.screenshot({ path: path(id) });
  console.log(id, g.errors.slice(0, 2).join(" | "));
  await g.page.browserContext().close();
}
await site.close();
Deno.exit(0);

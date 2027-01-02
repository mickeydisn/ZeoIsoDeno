// What one sees while an arena of a linked game is made: each step shown, each word of the bar, the longest time nothing moves; first and second opening.
// Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/arenaWait.ts [foundry rempart foyers] [--fast] [--pictures=<folder>]
// Output: two lines a game (ms); Chrome runs on the slow cores of the Mac, about as a phone (--fast: as it is). --pictures: one image a game, of its steps.
import { cardsOf } from "../../apps/demo-dungeon/web/js/linked/core.ts";
import { Game, openSite, wait } from "./audit/game.ts";

const ROLES = { foundry: "fonderie", rempart: "rempart", foyers: "foyers" }, named = Object.keys(ROLES).filter((g) => Deno.args.includes(g)) as (keyof typeof ROLES)[];
const folder = Deno.args.find((a) => a.startsWith("--pictures="))?.slice(11), cards = cardsOf(3) as string[];
const site = await openSite();
/** Every process of this Chrome, on the slow cores. */
async function slow(): Promise<void> {
  const top = site.browser.process()!.pid!, out = new TextDecoder().decode((await new Deno.Command("ps", { args: ["-axo", "pid=,ppid="] }).output()).stdout);
  const all = out.trim().split("\n").map((l) => l.trim().split(/\s+/).map(Number)), own = [top];
  for (const p of own) for (const [pid, from] of all) if (from === p) own.push(pid);
  for (const p of own) await new Deno.Command("taskpolicy", { args: ["-b", "-p", `${p}`] }).output();
}
/** In the page: when each thing was told, and each time the bar said something else. */
const LISTEN = () => {
  const w = globalThis as unknown as { seen: { at: number; what: string }[]; from: number; Worker: typeof Worker };
  w.seen = [];
  const say = (what: string) => w.from && w.seen.push({ at: Math.round(performance.now() - w.from), what });
  const Own = w.Worker;
  w.Worker = class extends Own {
    constructor(url: string | URL, o?: WorkerOptions) {
      super(url, o);
      this.addEventListener("message", ({ data: d }) => d?.packed && say(`étape ${d.packed.grows?.step}/${d.packed.grows?.wanted} (${(d.packed.position.length / 3e3).toFixed(0)}k)`));
    }
  };
  let text = "", ready = false, last = 0;
  const look = (now: number) => {
    requestAnimationFrame(look);
    if (w.from && last && now - last > 250) say(`image figée ${Math.round(now - last)}`);
    last = now;
    const t = document.querySelector<HTMLElement>(".side:not(.bigmap) .busy:not([hidden])")?.textContent ?? "";
    if (t !== text) text = t, t && say(t.replace("Construction… ", "") || "…");
    const go = document.querySelector<HTMLElement>(".side:not(.bigmap) .ready"), is = !!go && !go.hidden;
    if (is !== ready) ready = is, is && say("prêt");
  };
  requestAnimationFrame(look);
};
for (const game of named.length ? named : Object.keys(ROLES) as (keyof typeof ROLES)[]) {
  const g = await Game.open(site, { width: 390, height: 844, phone: true } as Parameters<typeof Game.open>[1]), own = game === "foundry" ? [cards.find((c) => c.startsWith("haul"))!, cards.find((c) => !c.startsWith("haul"))!] : cards.slice(0, 2);
  await g.page.evaluateOnNewDocument(LISTEN);
  await g.ask(`localStorage.setItem("demo-dungeon:linked", ${JSON.stringify(JSON.stringify({ v: 1, science: 99, later: [99, 99, 99, 99, 99, 99], lend: true, sectors: [{ id: "s1,0", at: [1, 0], role: ROLES[game], cards: own, seed: 13, stars: 0 }] }))})`);
  for (const n of [1, 2]) {
    await g.page.reload({ waitUntil: "load" });
    await g.page.waitForFunction("!!window.trial", { timeout: 30_000 });
    await g.ask(`trial.ui.app.show(null); trial.ui.app.turn("more")`), await wait(300);
    await g.page.click(".app .game.bigmap");
    const hex = ".bm-map g.hex:not(.free):not(.heart)", there = (s: string) => g.page.waitForFunction(`!!document.querySelector("${s}")`, { timeout: 15_000 });
    await there(hex), await g.ask(`document.querySelector("${hex}").dispatchEvent(new MouseEvent("click", { bubbles: true }))`), await there(".bm-go");
    if (!Deno.args.includes("--fast")) await slow();
    await g.ask(`window.from = performance.now(); document.querySelector(".bm-go").click()`);
    const shots: string[] = [];
    const end = g.page.waitForFunction(`window.seen.some((s) => s.what === "prêt")`, { timeout: 60_000, polling: 100 }).then(() => true);
    if (folder && n === 1) {
      let over = false;
      end.then(() => over = true, () => over = true);
      while (!over) shots.push(await g.page.screenshot({ encoding: "base64", type: "jpeg", quality: 70 }) as string), await wait(150);
      shots.push(await g.page.screenshot({ encoding: "base64", type: "jpeg", quality: 70 }) as string);
    }
    await end;
    const seen = await g.ask(`window.seen`) as { at: number; what: string }[];
    // (the bar or a step: what shows that it goes on)
    const moves = seen.filter((s) => !s.what.startsWith("image")), still = moves.map((s, i) => ({ ms: s.at - (moves[i - 1]?.at ?? 0), after: moves[i - 1]?.what ?? "le toucher" })).sort((a, b) => b.ms - a.ms)[0];
    console.log(`${game} ${n}re : prêt à ${seen.find((s) => s.what === "prêt")!.at}, plus long sans rien ${still.ms} après « ${still.after} » | ${seen.map((s) => `${s.at} ${s.what}`).join(", ")}${g.errors.length ? ` ERREURS ${g.errors.slice(0, 2)}` : ""}`);
    if (shots.length) {
      // (at most ten of them, spread over the wait)
      const some = shots.length <= 10 ? shots : Array.from({ length: 10 }, (_, i) => shots[Math.round(i * (shots.length - 1) / 9)]), sheet = await g.page.browserContext().newPage();
      await sheet.setViewport({ width: 1300, height: 1130 });
      await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(5,1fr)">${some.map((s) => `<img style="width:100%" src="data:image/jpeg;base64,${s}">`).join("")}`);
      await sheet.screenshot({ path: `${folder}/${game}.png` as `${string}.png` }), await sheet.close();
    }
    await wait(Deno.args.includes("--fast") ? 1500 : 6000);
  }
  await g.page.browserContext().close();
}
await site.close();
Deno.exit(0);

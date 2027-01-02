/**
 * The linked games on screen, from « La Grande Carte »: each one opened from its hexagon at every age, played a moment, won, left.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/audit/linkedTrial.ts [rempart foyers foundry] [--ages=2,3] [--view=large|debout]
 * Output: one line per case (ready, stars told to the map, errors), and notebook/dungeons/linked.json with one picture per case.
 */
import { Game, openSite, ROOT, type Site, wait } from "./game.ts";
import { cardsOf } from "../../../apps/demo-dungeon/web/js/linked/core.ts";

const ROLE = { rempart: "rempart", foyers: "foyers", foundry: "fonderie" } as const;
type Id = keyof typeof ROLE;
const VIEWS = { large: { width: 844, height: 390, phone: true }, debout: { width: 390, height: 844, phone: true } };
const OUT = `${ROOT}agent-tools/notebook/dungeons/`;

/** The map with one sector of this age, then in it: the menu, « Jeux d’arène », the map, the hexagon, its button. */
async function enter(g: Game, id: Id, age: number): Promise<void> {
  const cards = cardsOf(age).slice(0, 2), later = [99, 99, 99, 99, 99, 99];
  const map = { v: 1, science: 99, later, lend: true, sectors: [{ id: "s1,0", at: [1, 0], role: ROLE[id], cards, seed: 10 + age, stars: 0 }] };
  await g.ask(`localStorage.setItem("demo-dungeon:linked", ${JSON.stringify(JSON.stringify(map))})`);
  await g.ask(`trial.ui.app.show(null); trial.ui.app.turn("more")`);
  await wait(300);
  await g.page.click(".app .game.bigmap");
  await g.until(`!!document.querySelector(".bm-map g.hex:not(.free):not(.heart)")`);
  await g.ask(`document.querySelector(".bm-map g.hex:not(.free):not(.heart)").dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
  await g.until(`!!document.querySelector(".bm-go")`);
  await g.ask(`document.querySelector(".bm-go").click()`);
}
const click = (g: Game, sel: string) => g.ask(`document.querySelector(${JSON.stringify(sel)}).click()`);
const failed = `/ne vient pas|Rien n’est arrivé|trop serré/.test(document.querySelector(".side:not(.bigmap)")?.textContent ?? "")`;

/** Opened, begun, then brought to its end by its own trial hook (winning by play: linkedPlay.ts). */
const PLAY: Record<Id, (g: Game) => Promise<string>> = {
  rempart: async (g) => {
    await g.until(`!!window.rempart?.rules || ${failed}`, 90_000);
    await click(g, ".rcard .rgo");
    await click(g, ".rhud .rgo");
    await wait(5000);
    await g.ask(`(() => { const r = rempart.rules; r.foes.length = 0; r.held = r.waves.length; })()`);
    await g.until(`[...document.querySelectorAll(".rcard h2")].some((e) => /tenu|pris/.test(e.textContent))`, 20_000);
    await g.ask(`[...document.querySelectorAll(".rcard button")].find((b) => b.textContent === "Continuer").click()`);
    return "";
  },
  foyers: async (g) => {
    await g.until(`!!window.foyers || ${failed}`, 90_000);
    await click(g, ".fy-card .fy-go");
    await wait(2000);
    // a loop by script: round the stops by angle, then figures until the village likes it
    const said = await g.ask(`(() => {
      const { town: t, loop: l, reach, put, judge, edit, run } = window.foyers, W = t.plant.grid.w, at = (c) => [c % W, Math.floor(c / W)];
      const [sx, sy] = at(t.station), angle = (c) => Math.atan2(at(c)[1] - sy, at(c)[0] - sx);
      const round = [...t.stops].sort((a, b) => angle(a.cells[0]) - angle(b.cells[0]));
      let shut = "";
      // (fewer stops, from another first one, until the way back is free)
      for (let n = round.length; n > 1 && !l.closed; n--) for (let k = 0; k < round.length && !l.closed; k++) {
        Object.assign(l, { cells: [t.station], closed: false, figs: [] });
        for (const s of [...round.slice(k), ...round.slice(0, k)].slice(0, n)) {
          s.cells.some((c) => [-1, 1, -W, W, -2, 2, -2 * W, 2 * W].some((d) => c + d >= 0 && reach(c + d) === ""));
        }
        shut = reach(l.cells[0]);
      }
      for (const f of ["launch", "hill", "colline", "loop", "twist", "launch", "brake"]) for (let i = 0; i < l.cells.length && judge().stars < 1; i++) put(i, f);
      run();
      const v = judge();
      return "boucle " + l.cells.length + (l.closed ? " fermée" : " ouverte (" + shut + ")") + ", " + v.word + " " + v.stars + "★";
    })()`);
    await g.ask(`document.querySelector(".fy-sq[aria-label='Plus vite']")?.click()`);
    await g.until(`!document.querySelector(".fy-report").hidden`, 60_000).catch(() => {});
    await g.ask(`document.querySelector(".fy-sq[aria-label='Quitter']").click()`);
    return said;
  },
  foundry: async (g) => {
    await g.until(`(!!window.foundry && !document.querySelector(".side.foundry .ready").hidden) || ${failed}`, 90_000);
    await click(g, ".side.foundry .ready .go");
    await wait(3000);
    const said = await g.ask(`(() => { const p = foundry.plant, states = p.orders.map((o) => o.state).join(" "); p.orders.forEach((o) => o.state = "done"); p.delivered++; return "commandes " + p.orders.length + " (" + states + ")"; })()`);
    await wait(3000);
    // « Quitter » is behind the pause: Escape, then its button
    await g.page.keyboard.press("Escape");
    await wait(500);
    await g.ask(`[...document.querySelectorAll(".side.foundry .over button")].find((b) => /Quitter|Retour à la carte/.test(b.textContent))?.click()`);
    return said;
  },
};

export interface Tried { id: string; game: Id; age: number; view: string; stars: number; said: string; errors: string[]; picture: string }
async function one(site: Site, game: Id, age: number, view: keyof typeof VIEWS): Promise<Tried> {
  const g = await Game.open(site, VIEWS[view]), id = `${game}-${age}-${view}`, picture = `img/linked/${id}.webp`;
  const out: Tried = { id, game, age, view, stars: 0, said: "", errors: g.errors, picture };
  try {
    await enter(g, game, age);
    const hook = game === "foundry" ? "foundry" : game;
    await g.until(`!!window.${hook} || ${failed}`, 90_000);
    await wait(3000);
    await g.page.screenshot({ path: `${OUT}${picture}`, type: "webp", quality: 70 });
    out.said = await PLAY[game](g);
    await wait(800);
    out.stars = await g.ask(`JSON.parse(localStorage.getItem("demo-dungeon:linked")).sectors[0].stars`);
    if (!await g.ask(`document.querySelector(".side.bigmap")?.hidden === false && !document.querySelector(".side.${game}")`)) out.said += " ; pas de retour à la carte";
  } catch (e) {
    out.said += ` ; ÉCHEC ${(e as Error).message.slice(0, 160)}`;
    await g.page.screenshot({ path: `${OUT}${picture}`, type: "webp", quality: 70 }).catch(() => {});
  }
  await g.page.browserContext().close();
  return out;
}

if (import.meta.main) {
  const named = Deno.args.filter((a) => !a.startsWith("--")) as Id[];
  const ages = Deno.args.find((a) => a.startsWith("--ages="))?.slice(7).split(",").map(Number) ?? [1, 2, 3, 4, 5, 6, 7];
  const view = (Deno.args.find((a) => a.startsWith("--view="))?.slice(7) ?? "large") as keyof typeof VIEWS;
  const site = await openSite();
  await Deno.mkdir(`${OUT}img/linked/`, { recursive: true });
  for (const game of named.length ? named : Object.keys(ROLE) as Id[]) {
    for (const age of ages) {
      const r = await one(site, game, age, view);
      console.log(`${r.id}\t${r.stars}★\t${r.said}${r.errors.length ? `\terreurs: ${[...new Set(r.errors)].slice(0, 3).join(" | ")}` : ""}`);
      const kept: Tried[] = JSON.parse(await Deno.readTextFile(`${OUT}linked.json`).catch(() => "[]"));
      await Deno.writeTextFile(`${OUT}linked.json`, JSON.stringify([...kept.filter((k) => k.id !== r.id), r], null, 1));
    }
  }
  await site.close();
}

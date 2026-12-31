/**
 * Browser trial of the sounds of Iso game 2 in a kept game: every sound the page asks for is written down (one-shots,
 * steps, loops with their loudness, the volumes given to WebAudio). Nothing is listened to.
 *   deno run -A --no-lock --no-check sounds.ts <port> <shots folder> <kept game .json.gz>
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { phaseOf } from "../../../libs/engine/game/day/clock.ts";
import { weatherAt } from "../../../libs/engine/game/day/weather.ts";
import { RENDER_ORDER } from "../../../libs/web/gameUi/sound/catalog.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { openGame, wait } from "../../shared/player.ts";

const [port = "8126", shots = ".", kept = ""] = Deno.args;
const { rules } = checkRules(JSON.parse(await readGameText()));
const p = await openGame(port, shots);

/** In the page: the doors of the sound are watched. */
const SPY = `(() => { const s = __iso.sound, log = globalThis.__heard = { play: {}, step: {}, loop: {}, volumes: null };
  const count = (o, n) => o[n] = (o[n] ?? 0) + 1;
  const play = s.play.bind(s); s.play = (n, ...a) => { const ok = play(n, ...a); if (ok) count(log.play, n); return ok; };
  const step = s.step.bind(s); s.step = (g, ...a) => { const ok = step(g, ...a); if (ok) count(log.step, g); return ok; };
  const loop = s.synth.loop.bind(s.synth); s.synth.loop = (n, c, b, level) => { log.loop[n] = Math.max(log.loop[n] ?? 0, Math.round(level * 100) / 100); return loop(n, c, b, level); };
  log.music = 0; for (const door of ["note", "track"]) { const d = s.synth[door]?.bind(s.synth); if (d) s.synth[door] = (...a) => { log.music++; return d(...a); }; }
  const volumes = s.synth.volumes.bind(s.synth); s.synth.volumes = (l, m) => { log.volumes = { ...l, master: m }; return volumes(l, m); };
  return !!s.synth; })()`;
const heard = async (what: string, ms = 3500) => {
  await p.ask("__heard.play = {}, __heard.step = {}, __heard.loop = {}");
  await wait(ms);
  console.log(what, JSON.stringify(await p.ask("({ play: __heard.play, step: __heard.step, loop: Object.fromEntries(Object.entries(__heard.loop).filter((e) => e[1] > 0)) })")));
};
const reset = () => p.ask("__heard.play = {}, __heard.step = {}, __heard.loop = {}");
const said = async (what: string) => console.log(what, JSON.stringify(await p.ask("({ play: __heard.play })")));

try {
  await p.open();
  await wait(1500);
  await p.importGame(kept);
  await wait(4000);
  await p.page.mouse.click(800, 450, { button: "middle" });
  console.log("synth", await p.ask(SPY));
  await p.page.waitForFunction("__iso.sound.bank.stats.done", { timeout: 90000 }).catch(() => console.log("bank not done"));
  const stats = await p.ask("__iso.sound.bank.stats"), missing = [];
  for (const n of RENDER_ORDER) if (!(await p.ask(`!!__iso.sound.bank.get(${JSON.stringify(n)})`))) missing.push(n);
  console.log("files", RENDER_ORDER.length, "rendered", stats.sounds, "missing", JSON.stringify(missing));

  await p.page.keyboard.down("KeyD");
  await heard("walking", 2500);
  await p.page.keyboard.up("KeyD");

  // a tree cut at its foot with the real mouse, then a path laid and taken back, a building taken down
  const tree = await p.ask(`(() => { const l = __iso.land().land, me = __iso.scene.walk.pos, s = __jeu.session.state;
    for (let r = 3; r < 60; r++) for (let a = 0; a < 40; a++) { const x = Math.floor(me.x + Math.cos(a / 40 * 6.283) * r), y = Math.floor(me.y + Math.sin(a / 40 * 6.283) * r), q = l.plantAt(x, y);
      if (q?.sheet === "VoxTree" && !s.placed.some((b) => Math.hypot(b.x - x, b.y - y) < 6)) return { x, y }; } return null; })()`);
  await p.ask(`__iso.scene.walk.place(${tree.x} + 1.5, ${tree.y} + .5)`);
  await wait(2000);
  await reset();
  await p.mouse(tree.x + .5, tree.y + .5, 1);
  await p.page.mouse.down();
  await wait(5000);
  await p.page.mouse.up();
  await said("tool held on a tree");
  await reset();
  console.log("path", await p.ask(`(() => { const l = __iso.land().land, s = __jeu.session.state, me = __iso.scene.walk.pos;
    const taken = new Set([...Object.keys(s.paths), ...s.placed.flatMap((q) => q.cells.map((t) => t.x + "," + t.y))]);
    for (let r = 1; r < 30; r++) for (let a = 0; a < 40; a++) { const x = Math.floor(me.x + Math.cos(a / 40 * 6.283) * r), y = Math.floor(me.y + Math.sin(a / 40 * 6.283) * r);
      if (taken.has(x + "," + y) || l.wetTile(x, y) || l.plantAt(x, y)) continue;
      const got = __jeu.act({ type: "path", tiles: [{ x, y }], on: true }).map((e) => e.type); if (got.includes("pathChanged")) return got; } return "none"; })()`));
  await wait(1000);
  await said("path laid");
  await reset();
  console.log("dismantle", await p.ask(`(() => { for (const q of [...__jeu.session.state.placed].reverse()) { const got = __jeu.act({ type: "dismantle", id: q.id }).map((e) => e.type); if (got.includes("dismantled")) return q.build; } return "none"; })()`));
  await wait(1000);
  await said("building taken down");

  // where the things of the world are heard
  const near = async (what: string, find: string) => {
    const at = await p.ask(find);
    if (!at) return console.log(what, "no such place in this game");
    await p.ask(`__iso.scene.walk.place(${at.x} + .5, ${at.y} + .5)`);
    await wait(2500);
    await heard(what);
  };
  console.log("links", await p.ask("(__jeu.session.state.links ?? []).length"));
  // no kept game has rails nor a link between two towns: both are written into the state, for the ear only
  await p.ask(`(() => { const s = __jeu.session.state, me = __iso.scene.walk.pos; s.towns = [1, 2].map((id) => ({ id, name: "Ville " + id, biome: "forest", x: 70 * id, y: -20, level: 1, homes: 3, people: 6, stock: [], grows: [], acc: 0 }));
    s.links = [{ id: 999, a: 1, b: 2, kind: "porters", item: "wood" }];
    for (let i = 0; i < 6; i++) s.paths[(Math.floor(me.x) + i) + "," + (Math.floor(me.y) + 2)] = "rail"; })()`);
  await near("by the rails", "(() => { const k = Object.entries(__jeu.session.state.paths).find(([, v]) => v === 'rail')?.[0]; if (!k) return null; const [x, y] = k.split(',').map(Number); return { x, y }; })()");
  await near("by the water (boats)", `(() => { const l = __iso.land().land, me = __iso.scene.walk.pos;
    for (let r = 4; r < 120; r += 2) for (let a = 0; a < 64; a++) { const x = Math.round(me.x + Math.cos(a / 64 * 6.283) * r), y = Math.round(me.y + Math.sin(a / 64 * 6.283) * r);
      if (l.wetTile(x, y) && !l.wetTile(x + 2, y)) return { x: x + 2, y }; } return null; })()`);
  await near("in the village", "(() => { const q = __jeu.session.state.placed.find((p) => p.build === 'campfire') ?? __jeu.session.state.placed[0]; return q && { x: q.x + 1, y: q.y + 1 }; })()");

  const start = await p.ask("__jeu.session.state.clockStart"), seed = await p.ask("__jeu.session.state.seed");
  const jump = async (yes: (t: number) => boolean) => {
    const now: number = await p.ask("__jeu.session.state.time");
    for (let t = now; t < now + 3e5; t += 20) if (yes(t)) return void await p.ask(`__jeu.session.state.time = ${t}`);
    console.log("no such time");
  };
  await jump((t) => phaseOf(t, rules.settings, start) === "day" && weatherAt(seed, t, rules, start).kind === "rain");
  await wait(2500);
  await heard("rain by day");
  await jump((t) => phaseOf(t, rules.settings, start) === "night" && weatherAt(seed, t, rules, start).kind === "clear");
  await wait(2500);
  await heard("clear night", 9000);

  console.log("music notes or pieces asked so far", await p.ask("__heard.music"));
  // mute and volumes, by the window of the settings
  console.log("volumes before", JSON.stringify(await p.ask("(__iso.sound.setVolumes && __heard.volumes)")));
  await p.ask("dispatchEvent(new Event('zeoiso-pause'))");
  await wait(800);
  await p.click("Paramètres");
  await wait(800);
  await p.shot("settings");
  await p.click("[data-set=muted]");
  console.log("muted", JSON.stringify(await p.ask("__heard.volumes")));
  await reset();
  await p.click("[data-set=muted]");
  console.log("unmuted", JSON.stringify(await p.ask("__heard.volumes")));
  console.log("sliders", JSON.stringify(await p.ask(`(() => [...document.querySelectorAll("input[type=range][id^=zs-]")].filter((i) => /volume/i.test(i.id)).map((i) => { i.value = i.min; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); return i.id; }))()`)));
  console.log("all sliders at their least", JSON.stringify(await p.ask("__heard.volumes")));
  console.log("a click then", await p.ask("__iso.sound.play('click')"));
} catch (e) {
  console.log("STOPPED", String(e));
  await p.shot("stopped").catch(() => {});
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}

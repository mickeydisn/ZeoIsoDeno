/**
 * Browser trial of the small map that follows the player, with the real mouse and keys: at the start, in the woods, in a
 * village (a kept game, imported by "Sauvegardes" and "Oui, charger"), at the three zooms, from the sky, on a phone.
 *   deno run -A --no-lock --no-check petiteCarte.ts <port> <shots folder> start|village|phone <kept game .json.gz>
 * (server of serveur.ts; the kept games are those of the robot, one for each age)
 */
import { openGame, wait } from "./player.ts";

const [port = "8129", shots = ".", part = "start", game = ""] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "RATE", name, JSON.stringify(info)));
const p = await openGame(port, shots);
const map = async (name: string) => (await p.page.$(".mp-follow")).screenshot({ path: `${shots}/${name}.png` });
const FOLLOW = "__jeu.screen.follow";

/** Milliseconds of the map in each picture while a key is held: middle, 95 %, worst. */
async function cost(key: string, ms: number) {
  await p.ask(`(() => { const f = ${FOLLOW}, own = Object.getPrototypeOf(f).frame, t = globalThis.took = []; f.frame = function (...a) { const at = performance.now(); own.apply(this, a); t.push(performance.now() - at); }; })()`);
  // and of its parts: total, worst, calls
  await p.ask(`(() => { const f = ${FOLLOW}, parts = globalThis.parts = {}; const wrap = (o, name, as) => { const own = Object.getPrototypeOf(o)[name]; o[name] = function (...a) { const at = performance.now(), out = own.apply(this, a), ms = performance.now() - at, q = parts[as] ??= [0, 0, 0]; q[0] += ms; q[1] = Math.max(q[1], ms); q[2]++; return out; }; }; for (const n of ["look", "makeSheet", "walkers", "missing"]) wrap(f, n, n); wrap(f.plates, "look", "plates.look"); wrap(f.plates, "draw", "plates.draw"); })()`);
  await p.page.keyboard.down(key);
  await wait(ms);
  await p.page.keyboard.up(key);
  return p.ask(`(() => { delete ${FOLLOW}.frame; const t = took.sort((a, b) => a - b), at = (k) => +t[Math.floor((t.length - 1) * k)].toFixed(2); return { frames: t.length, mean: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(3), half: at(.5), most: at(.95), worst: at(1), parts: Object.entries(parts).map(([k, v]) => k + " " + v.map((n) => +n.toFixed(1)).join("/")) }; })()`);
}
async function zooms(name: string) {
  await p.ask("document.querySelector('.mp-follow').scrollIntoView()");
  for (const [i, zoom] of ["near", "middle", "whole"].entries()) {
    if (i) await p.click('[title="Plus loin"]'), await wait(2500);
    await map(`${name}-${zoom}`);
  }
  check(`${name}: the last zoom is kept`, await p.ask("Object.entries(localStorage).some(([k, v]) => k.endsWith('zeoiso-minicarte-zoom') && v === '2')"));
  await p.click('[title="Plus près"]');
  await p.click('[title="Plus près"]');
  await wait(1500);
}

async function village() {
  const file = await Deno.makeTempFile({ suffix: ".json" });
  const zipped = await Deno.open(game);
  const kept = await new Response(zipped.readable.pipeThrough(new DecompressionStream("gzip"))).json();
  const save = JSON.parse(kept.save), world = await p.ask("__jeu.worldId()");
  save.world.id = world;
  await Deno.writeTextFile(file, JSON.stringify(save));
  await p.click("Sauvegardes");
  await wait(400);
  await (await p.page.$(".zm-save-file")).uploadFile(file);
  await wait(800);
  await p.shot("import-asked");
  await p.click("Oui, charger");
  await p.playing();
  await wait(6000);
  check("the village is loaded", await p.ask("__jeu.session.state.placed.length") > 10, await p.ask("({ placed: __jeu.session.state.placed.length, age: __jeu.session.state.age })"));
}

try {
  if (part === "phone") await p.page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.open();
  await wait(4000);
  if (part === "start") {
    await p.newGame();
    await wait(5000);
    await p.shot("start");
    await zooms("start");
    for (const key of ["KeyW", "KeyD"]) check(`walking with ${key}, ms a picture`, true, await cost(key, 5000));
    const tree = await p.ask("(() => { const q = __iso.scene.walk.pos, l = __iso.land(); let best = null, top = 0; for (let x = -60; x <= 60; x += 4) for (let y = -60; y <= 60; y += 4) { let n = 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (l.plantAt(Math.floor(q.x) + x + a, Math.floor(q.y) + y + b)?.tree) n++; n -= Math.hypot(x, y) / 12; if (n > top) top = n, best = { x: Math.floor(q.x) + x, y: Math.floor(q.y) + y }; } return best; })()");
    check("walks to the woods", !!tree && await p.walkTo(tree.x, tree.y, 4), tree);
    await wait(1200);
    await p.shot("wood");
    await map("wood-near");
    await p.page.keyboard.press("KeyG");
    await wait(2500);
    await p.shot("sky");
  } else {
    await village();
    await p.shot(part);
    if (part === "village") {
      await zooms("village");
      for (const key of ["KeyW", "KeyD"]) check(`village, walking with ${key}, ms a picture`, true, await cost(key, 5000));
      const box = await (await p.page.$(".mp-follow canvas")).boundingBox();
      await p.page.mouse.click(box.x + 60, box.y + 60);
      await wait(700);
      check("a click opens the big map", await p.ask("!!document.querySelector('[data-dialog=map]')"));
      await p.shot("village-click");
    } else {
      await map("phone-standing");
      await p.page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      await wait(2000);
      await p.shot("phone-lying");
    }
  }
  check("no error in the console", p.errors.length === 0, p.errors.slice(0, 5));
} catch (e) {
  check("the trial went to its end", false, String(e));
  await p.shot("stopped").catch(() => {});
} finally {
  p.browser.close().catch(() => {});
  setTimeout(() => Deno.exit(bad ? 1 : 0), 2500);
}

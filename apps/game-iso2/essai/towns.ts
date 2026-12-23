/**
 * Browser trial of the towns: a village, a burg and a city put in the state by script, their picture, the frames a
 * second, and a real click on the city. deno run -A --no-lock --no-check towns.ts <port> <shots folder>
 */
import { openGame, wait } from "./player.ts";
const [port = "8132", shots = "."] = Deno.args;
const p = await openGame(port, shots);
try {
  await p.open();
  await wait(2000);
  await p.newGame();
  await wait(2500);
  const site = await p.ask(`(() => { const l = __iso.land().land, s = __jeu.session.state, at = __iso.scene.walk.pos;
    s.age = 6; return l.townSite({ x: Math.floor(at.x) + 100, y: Math.floor(at.y) }, s, 240); })()`);
  console.log("site", JSON.stringify(site));
  for (const [name, people, homes] of [["village", 20, 10], ["burg", 40, 14], ["city", 80, 20]] as const) {
    await p.ask(`(() => { const s = __jeu.session.state;
      s.towns = [{ id: 1, name: "Essai", biome: "forest", level: 1, stock: [], grows: [], acc: 0, people: ${people}, homes: ${homes}, x: ${site.x}, y: ${site.y} }];
      __iso.scene.player.spawn(${site.x}, ${site.y + 1}); })()`);
    await wait(1000);
    await p.ask("__iso.scene.draw.sync(__jeu.session.state, __jeu.rules)");
    if (name === "village") for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 });
    await p.ask("__jeu.view && (__iso.scene.draw.covered(__jeu.session.state).forEach((k) => { const [x, y] = k.split(',').map(Number); __iso.scene.draw.hide(x, y, true); }))");
    await wait(4000);
    const fps = await p.ask("new Promise((done) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : done(Math.round(n / 2)); }; requestAnimationFrame(f); })");
    console.log(name, "fps", fps, "things", await p.ask("[...__iso.scene.list.wanted.values()].filter((t) => t.id.startsWith('town-')).length"));
    await p.shot(name);
  }
  // a real click on the fire of the city
  await p.mouse(site.x + 0.5, site.y - 2.5);
  await p.page.mouse.down();
  await wait(60);
  await p.page.mouse.up();
  await wait(1000);
  console.log("window open:", await p.ask("document.body.innerText.includes('Essai')"));
  await p.shot("click");
} catch (e) {
  console.log("RATE", (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();

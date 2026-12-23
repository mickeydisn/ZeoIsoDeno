/**
 * Browser trial of the figures at their size in the real page, on the save of trainSave.ts: the train at its station,
 * the walk, the aim, a tool in hand, the stone viaduct with the train on it and the far stop.
 *   deno run -A --no-lock --no-check trainTrial.ts <port> <shots folder> <save .json.gz>
 */
import { openGame, wait } from "./player.ts";

const [port = "8128", shots = ".", from] = Deno.args;
const p = await openGame(port, shots);
const shot = (name: string) => p.page.screenshot({ path: `${shots}/${name}.png` });
const wheel = async (notches: number) => {
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < Math.abs(notches); i++) await p.page.mouse.wheel({ deltaY: Math.sign(notches) * 100 }), await wait(150);
  await wait(1500);
};
const train = () => p.ask("(() => { const t = __jeu.session.state.rail.trains[0]; return t && { x: t.tiles[t.at]?.x ?? t.tiles[t.at]?.[0], at: t.at, waiting: t.waiting, speed: t.speed, car: t.car, wagons: t.wagons }; })()");
try {
  const kept = await new Response((await Deno.open(from)).readable.pipeThrough(new DecompressionStream("gzip"))).json();
  const save = kept.save, file = await Deno.makeTempFile({ suffix: ".json" });
  await p.open();
  await wait(1500);
  save.world.id = await p.ask("__jeu.worldId()");
  await Deno.writeTextFile(file, JSON.stringify(save));
  await p.click("Sauvegardes");
  await wait(300);
  await (await p.page.$(".zm-save-file")).uploadFile(file);
  await wait(600);
  await p.click("Oui, charger");
  await p.playing();
  await wait(5000);
  console.log("train", JSON.stringify(await train()));
  await shot("01-station");
  await wheel(-3);
  await shot("02-close");
  await p.page.keyboard.down("KeyD");
  await wait(700);
  await shot("03-walk");
  await wait(130);
  await shot("04-walk");
  await p.page.keyboard.up("KeyD");
  // a tree within reach: aimed at, then cut
  const tree = await p.ask(`(() => { const l = __iso.land(), o = __iso.scene.walk.pos, out = [];
    for (let x = -14; x <= 14; x++) for (let y = -4; y <= 14; y++) { const a = l.plantAt(Math.floor(o.x) + x, Math.floor(o.y) + y); if (a && /tree_/.test(a.label)) out.push({ ...a, d: Math.hypot(x, y) }); }
    return out.sort((a, b) => a.d - b.d)[0] ?? null; })()`);
  if (tree && await p.walkTo(tree.x + 0.5, tree.y + 0.5, 1.5)) {
    await wait(600);
    await p.mouse(tree.x + 0.5, tree.y + 0.5, tree.height * 0.5);
    await wait(300);
    await shot("05-aim");
    await p.page.mouse.down();
    await wait(700);
    await shot("06-tool");
    await wait(260);
    await shot("07-tool");
    await p.page.mouse.up();
  } else console.log("no tree in reach", JSON.stringify(tree));
  await wheel(3);
  // beside the valley: the viaduct, and the train as it comes over it
  const st = await p.ask("__jeu.session.state.rail.stations[0]");
  await p.ask(`__iso.scene.walk.place(${st.x + 11.5}, ${st.y + 4.5})`);
  await wait(3000);
  await shot("08-viaduct");
  for (let i = 0; i < 90 && ((await train())?.waiting ?? true); i++) await wait(1000);
  console.log("departs", JSON.stringify(await train()));
  for (let i = 0; i < 14; i++) {
    await wait(1100);
    await shot(`09-crossing-${String(i).padStart(2, "0")}`);
    console.log("crossing", i, JSON.stringify(await train()));
  }
  await p.ask(`__iso.scene.walk.place(${st.x + 22.5}, ${st.y + 4.5})`);
  await wait(3000);
  await shot("10-far-stop");
  console.log("train", JSON.stringify(await train()));
} catch (e) {
  console.log("STOPPED", String(e));
  await shot("stopped").catch(() => {});
} finally {
  console.log("missing:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')").catch(() => "?"), "errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}

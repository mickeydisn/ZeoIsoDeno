/** The play controller without any picture: a whole beginning of game, then the hand, the keys and the messages. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { rules } from "../../../engine/game/tests/helpers.ts";
import { COMMANDS } from "../play/input/commands.ts";
import { saidOf } from "../play/screen/messages.ts";
import type { PlantSeen } from "../play/world/scene.ts";
import { ACTIONS, detailMode, PLAYER_CODE } from "../games/settings.ts";
import { sound } from "../sound/sound.ts";
import { fakePlay, fakeScene, memory } from "./fakeScene.ts";

const plant = (x: number, y: number, sheet: string, label: string): PlantSeen => ({ x, y, sheet, label, height: 2, tree: sheet === "VoxTree" });
/** A wood in the west, stones in the north, bushes in the south; the middle is bare. */
const land = () => [
  ...Array.from({ length: 40 }, (_, i) => plant(10 + i % 5, 20 + Math.floor(i / 5), "VoxTree", "vox_tree_oak")),
  ...Array.from({ length: 12 }, (_, i) => plant(24 + i, 10, "VoxRock", "vox_stone_small_a")),
  ...Array.from({ length: 24 }, (_, i) => plant(24 + i % 12, 36 + Math.floor(i / 12), "VoxTree", "vox_tree_bush_a")),
];
type Game = ReturnType<typeof fakePlay>;
const has = (g: Game, item: string) => count(g.state.inventory, item);
const built = (g: Game, build: string) => g.state.placed.find((p) => p.build === build && p.built);

/** Walks to each plant of a label and holds the click, until the bag has `n` of the item. */
function gather(g: Game, scene: ReturnType<typeof fakeScene>, sheet: RegExp, item: string, n: number) {
  for (const p of land().filter((q) => sheet.test(q.label))) {
    if (has(g, item) >= n) return;
    if (scene.hidden.has(`${p.x},${p.y}`)) continue;
    g.walk(p.x + 1, p.y);
    g.hold(p.x, p.y, 12, () => scene.hidden.has(`${p.x},${p.y}`));
  }
  assert(has(g, item) >= n, `${item}: ${has(g, item)} of ${n}`);
}

/** Takes a building in hand from the list, places it with a click, and holds the click on its site. */
function build(g: Game, id: string, x: number, y: number) {
  g.walk(x + 2, y);
  g.screen.asks!.hud.build(id);
  g.click(x, y);
  assert(g.state.placed.some((p) => p.build === id), `${id} not placed: ${JSON.stringify(g.screen.said.at(-1))}`);
  const site = g.state.placed.find((p) => p.build === id)!;
  g.hold(site.x, site.y, 20, () => !!built(g, id));
  assert(built(g, id), `${id} not built`);
}

Deno.test("a whole beginning of game, played by the controller with no picture", async () => {
  const store = memory(), scene = fakeScene(land()), g = fakePlay(rules, scene, store);
  scene.player.spawn(28, 24);
  await g.enter();
  assertEquals(g.state.player, { x: 28, y: 24 });

  gather(g, scene, /oak/, "wood", 25);
  gather(g, scene, /stone/, "stone", 10);
  gather(g, scene, /bush/, "fiber", 14);
  assert(g.screen.said.some((s) => s.kind === "gain" && s.item === "wood"), "the gains are told");

  g.screen.asks!.hud.craft("rope", 2);
  g.wait(10, () => has(g, "rope") >= 2);
  assertEquals(has(g, "rope"), 2);

  // the hut takes 2 x 2 tiles centred on the mouse; the hand is empty once it is placed
  build(g, "hut", 28, 24);
  assertEquals(built(g, "hut")!.cells.length, 4);
  assertEquals(g.play.hasTool, false);
  build(g, "campfire", 31, 24);
  gather(g, scene, /oak/, "wood", 5);
  build(g, "gatherer", 16, 24);

  // a path from the post to the hut, drawn with the path key and a drag
  g.walk(20, 24);
  g.press("KeyC");
  g.click(17, 24, { x: 27, y: 24 });
  assertEquals(Object.keys(g.state.paths).length, 11);
  g.press("Escape");
  assertEquals(g.play.hasTool, false);

  // a fire burns: somebody comes to live in the hut, and is sent to the post
  g.wait(200, () => g.state.citizens.length > 0 && g.state.citizens[0].phase !== "arriving");
  const [z] = g.state.citizens, post = built(g, "gatherer")!;
  assert(z, "nobody came");
  g.screen.asks!.hud.act({ type: "assign", citizen: z.id, post: post.id });
  assertEquals(g.state.citizens[0].job, post.id);

  // out to the title: the game is saved, another page finds it as it was
  const kept = structuredClone(g.state);
  scene.mode = "free";
  g.play.onMode("free");
  const scene2 = fakeScene(land()), again = fakePlay(rules, scene2, store);
  scene2.player.spawn(3, 3);
  await again.enter();
  assertEquals(again.state.placed.map((p) => [p.id, p.build, p.built]), kept.placed.map((p) => [p.id, p.build, p.built]));
  assertEquals([again.state.citizens[0].job, again.state.paths, again.state.seed], [post.id, kept.paths, kept.seed]);
  assertEquals(scene2.player.pos, kept.player!);
  // the trees cut, and those under what is built, are not drawn
  for (const k of Object.keys(kept.harvested)) assert(scene2.hidden.has(k), `${k} stands again`);
});

/** A game with a full bag, standing in the bare middle. */
async function rich() {
  const scene = fakeScene(land(), (x) => x >= 60), g = fakePlay(rules, scene, memory());
  await g.enter();
  g.walk(28, 24);
  const { inventory } = g.state;
  inventory.slots = [{ id: "wood", n: 20 }, { id: "wood", n: 20 }, { id: "stone", n: 20 }, { id: "fiber", n: 20 }];
  return { scene, g };
}

Deno.test("hand: a drag places one building and empties the hand, Ctrl+Z takes it back, Ctrl+Y places it again", async () => {
  const { g } = await rich();
  g.screen.asks!.hud.build("woodpile");
  g.click(26, 24, { x: 28, y: 24 });
  assertEquals([g.state.placed.map((p) => p.x), g.play.hand.held()], [[26], null]);
  assertEquals(g.press("KeyW", { key: "z", ctrlKey: true }), true);
  assertEquals(g.state.placed.length, 0);
  g.press("KeyY", { key: "y", ctrlKey: true });
  assertEquals(g.state.placed.length, 1);
});

Deno.test("hand: Shift keeps it full, R turns, the pipette takes the same turned the same way", async () => {
  const { g } = await rich();
  g.screen.asks!.hud.build("hut");
  g.press("KeyR");
  g.aim(28, 26);
  g.play.controls.press(0, true);
  g.play.controls.release();
  assertEquals([g.state.placed[0].r, g.play.hand.held()], [1, "hut"]);
  g.press("Escape");
  g.play.hand.turn = 0;
  g.aim(28, 26);
  g.press("KeyQ");
  assertEquals([g.play.hand.held(), g.play.hand.turn], ["hut", 1]);
});

Deno.test("hand: Copier takes the next one clicked", async () => {
  const { g } = await rich(), { hand } = g.play;
  g.screen.asks!.hud.build("woodpile");
  g.click(26, 24);
  g.screen.asks!.hud.build("hut");
  hand.copying = true;
  g.click(28, 27); // nothing there: still waiting for one
  assertEquals([hand.held(), hand.copying, g.state.placed.length], ["hut", true, 1]);
  g.click(26, 24);
  assertEquals([hand.held(), hand.copying, g.state.placed.length], ["woodpile", false, 1]);
  hand.straight = true;
  hand.set(null);
  assertEquals(hand.straight, false);
});

Deno.test("hand: a refused place shows a red ghost and says why", async () => {
  const { g, scene } = await rich();
  g.screen.asks!.hud.build("woodpile");
  g.aim(60, 60); // too far (lacking materials refuses nothing: they are brought)
  const [, model, , , ok] = scene.log.filter(([name]) => name === "ghost").at(-1)!;
  assertEquals([model, ok], ["tas_de_bois", false]);
  assert(g.play.hand.why);
});

Deno.test("hand: a monument taken to be moved: Escape changes nothing, a click sets it, Ctrl+Z puts it back", async () => {
  const movable = { ...rules, builds: rules.builds.map((b) => b.id === "woodpile" ? { ...b, movable: true, removable: true } : b) };
  const scene = fakeScene([]), g = fakePlay(movable, scene, memory());
  scene.player.spawn(28, 24);
  await g.enter();
  g.state.inventory.slots = [{ id: "wood", n: 20 }];
  build(g, "woodpile", 28, 26);
  const before = structuredClone(g.state.placed), at = () => [g.state.placed[0].x, g.state.placed[0].y];
  g.screen.asks!.hud.move!(before[0].id);
  g.aim(30, 26);
  assertEquals(g.play.hand.held(), "woodpile");
  g.press("Escape");
  assertEquals([g.play.hand.held(), g.state.placed], [null, before]);
  g.screen.asks!.hud.move!(before[0].id);
  g.click(30, 26);
  assertEquals([g.play.hand.held(), at(), g.state.placed.length], [null, [30, 26], 1]);
  g.press("KeyW", { key: "z", ctrlKey: true });
  assertEquals(at(), [28, 26]);
  g.press("KeyY", { key: "y", ctrlKey: true });
  assertEquals(at(), [30, 26]);
  // taken down: the right click asks first
  g.walk(32, 26);
  g.aim(30, 26);
  g.play.controls.press(2, false);
  assertEquals(g.state.placed.length, 1);
  g.play.controls.press(2, false);
  assertEquals(g.state.placed.length, 0);
});

Deno.test("the detail view lasts as long as Alt is held", async () => {
  const { g } = await rich();
  assertEquals(g.press("AltLeft"), true);
  g.wait(0.05);
  assertEquals(g.screen.log.at(-1) !== undefined && g.screen.log.some(([n]) => n === "detail"), true);
  g.play.controls.keyUp({ code: "AltLeft", key: "Alt" });
  g.screen.log.length = 0;
  g.wait(0.2);
  assertEquals(g.screen.log.some(([n]) => n === "detail"), false);
});

Deno.test("Iso game 2: Alt pressed alone goes round the three views of the detail", async () => {
  detailMode.stays = true;
  try {
    const { g } = await rich(), c = g.play.controls, alt = { code: "AltLeft", key: "Alt" };
    const tap = (between = () => {}) => (c.keyDown(alt), between(), c.keyUp(alt));
    tap();
    assertEquals(c.details, true);
    c.release({ x: 0, y: 0 });
    assertEquals(c.details, true);
    assertEquals(detailMode.mode, "stores");
    tap(() => c.keyDown({ ...alt, repeat: true }));
    assertEquals([c.details, detailMode.mode], [true, "recipes"]);
    tap();
    assertEquals([c.details, detailMode.mode], [false, "off"]);
    // used for something else: another key, a click, the page left (Alt+Tab)
    tap(() => c.keyDown({ code: "Tab", key: "Tab" }));
    tap(() => c.altUsed());
    tap(() => c.release());
    assertEquals(c.details, false);
  } finally {
    detailMode.stays = false, detailMode.mode = "off";
  }
});

Deno.test("keys: every action of the settings is done by someone", () => {
  // held, chords, driving, the sky (the page), the windows and the menus have their own readers
  const elsewhere = ["recolter", "annuler", "refaire", "ciel", "casque", "recherche", "commandes", "carte", "perf"];
  const missing = ACTIONS.map((a) => a.id).filter((id) => !(id in COMMANDS) && !(id in PLAYER_CODE) && !elsewhere.includes(id));
  assertEquals(missing, []);
  assertEquals(Object.keys(COMMANDS).filter((id) => !ACTIONS.some((a) => a.id === id)), []);
});

Deno.test("messages: a refusal is bad news, a gesture too fast says nothing", async () => {
  const { g } = await rich();
  assertEquals(saidOf({ type: "refused", action: "place", reason: "far", text: "Trop loin" }, g.state, rules), [{ kind: "message", text: "Trop loin", tone: "bad" }]);
  assertEquals(saidOf({ type: "refused", action: "place", reason: "gesture_busy", text: "x" }, g.state, rules), []);
  assertEquals(saidOf({ type: "gain", item: "wood", n: 3 }, g.state, rules), [{ kind: "gain", item: "wood", n: 3 }]);
});

Deno.test("mouse: a press and a release are on what is under the mouse now, not in the last frame", async () => {
  const { g } = await rich();
  g.press("KeyC");
  g.aim(24, 24);
  // the mouse has moved since, with no frame between
  g.play.mouse = { x: 265, y: 245, inside: true };
  g.play.controls.press(0);
  g.play.controls.release({ x: 295, y: 245 });
  assertEquals(Object.keys(g.state.paths), ["26,24", "27,24", "28,24", "29,24"]);
});

Deno.test("the gestures of the mayor are heard only while the camera follows him, his refusals never", async () => {
  const scene: ReturnType<typeof fakeScene> & { followed?: { x: number; y: number } } = fakeScene(land()), g = fakePlay(rules, scene, memory());
  await g.enter();
  const heard: string[] = [], real = sound.events;
  sound.events = (events) => void heard.push(...events.map((e) => e.type));
  try {
    const wood = { type: "harvest", x: 10, y: 20, sheet: "VoxTree", label: "vox_tree_oak", who: "mayor" } as const;
    g.walk(11, 20);
    heard.length = 0;
    g.play.act(wood);
    assertEquals(heard, []);
    scene.followed = { x: 11, y: 20 };
    g.wait(2);
    heard.length = 0;
    g.play.act(wood);
    assert(heard.includes("gesture"), heard.join());
    heard.length = 0;
    assert(g.play.act({ type: "research", unlock: "nothing", who: "mayor" }).some((e) => e.type === "refused"));
    assertEquals(heard, []);
  } finally {
    sound.events = real;
  }
});

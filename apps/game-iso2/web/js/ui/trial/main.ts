/// <reference lib="dom" />
/**
 * Trial page of the interface (menu-trial.html): a real GameSession on the real rules, a small fake land, and a small
 * controller in the place of the shared one (libs/web/gameUi/play/). `?state=debut|village|ville`, `?title` for the
 * screens before the game. Its saves are in memory: it never touches the games of the player.
 */
import "../../play/saves.ts";
import { clockOf, clockText } from "@iso-engine/game/clock.ts";
import { checkRules, nameOf, say as sayRule, wordOf } from "@iso-engine/game/rules.ts";
import type { Action, GameEvent, PathKind, Point, Rules } from "@iso-engine/game/types.ts";
import { pathBill } from "@iso-engine/game/roads.ts";
import { rowPlaces } from "@iso-engine/game/townLaying.ts";
import { cellsAt, modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { sortBag } from "../../../../../../libs/web/gameUi/bagLogic.ts";
import { bookWindow } from "../../../../../../libs/web/gameUi/book/bookWindow.ts";
import { cityWindow } from "../../../../../../libs/web/gameUi/build/cityWindow.ts";
import { KIND_NAME, openKinds } from "../../../../../../libs/web/gameUi/build/pathKinds.ts";
import { plansWindow } from "../../../../../../libs/web/gameUi/build/plansWindow.ts";
import { trainsWindow } from "../../../../../../libs/web/gameUi/build/trainsWindow.ts";
import { dayInfo } from "../../../../../../libs/web/gameUi/day/dayText.ts";
import type { Tip } from "../../../../../../libs/web/gameUi/hud.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { Hotbar } from "../../../../../../libs/web/gameUi/hotbar.ts";
import { keyText } from "../../../../../../libs/web/gameUi/keyTexts.ts";
import { launchWindow } from "../../../../../../libs/web/gameUi/launch/launchWindow.ts";
import { mapWindow } from "../../../../../../libs/web/gameUi/map/mapWindow.ts";
import { MiniMap } from "../../../../../../libs/web/gameUi/map/miniMap.ts";
import { GameSession, type Store } from "../../../../../../libs/web/gameUi/session.ts";
import { actionOf, keyName, liveKeys } from "../../../../../../libs/web/gameUi/settings.ts";
import { travelWindow } from "../../../../../../libs/web/gameUi/travel/travelWindow.ts";
import { TutorialView } from "../../../../../../libs/web/gameUi/tutorialView.ts";
import { initTooltips } from "../../hud/tooltip.ts";
import { fetchJson } from "../../../../../../libs/web/http.ts";
import { initHeadMenu } from "../../menu/headMenu.ts";
import { assetMenuTab } from "../../menu/sections/assetMenu.ts";
import { buildingMenuTab } from "../../menu/sections/buildingMenu.ts";
import { inspectMenuTab } from "../../menu/sections/inspectMenu.ts";
import { potionMenuTab } from "../../menu/sections/potionMenu.ts";
import type { ScreenMessageHandler } from "../../screen/index.ts";
import { colorMenuTab } from "../../menu/sections/colorMenu.ts";
import { flyMenuTab } from "../../menu/sections/flyMenu.ts";
import { terrainMenuTab } from "../../menu/sections/terrainMenu.ts";
import { viewMenuTab } from "../../menu/sections/viewMenu.ts";
import { CreateMode } from "../createMode.ts";
import { IsoHud } from "../isoHud.ts";
import type { HandButton } from "../types.ts";
import { IsoWindows } from "../windows/isoWindows.ts";
import { FakeLand, treeAt } from "./fakeLand.ts";
import { prepare, type TrialState } from "./states.ts";

const query = new URLSearchParams(location.search);
const memory = (): Store => {
  const kept = new Map<string, string>();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k), get length() { return kept.size; }, key: (i) => [...kept.keys()][i] ?? null };
};

class TrialGame {
  readonly land = new FakeLand(document.getElementById("fakeLand") as HTMLCanvasElement);
  readonly store = memory();
  readonly session: GameSession;
  readonly hud: IsoHud;
  readonly windows: IsoWindows;
  readonly create: CreateMode;
  private mini: MiniMap;
  private tutorial: TutorialView;
  private hotbar: Hotbar;
  private hand: string | null = null;
  private kind: PathKind = "earth";
  private turned = 0;
  private row = false;
  /** "Copier": the next building clicked goes in the hand. */
  private copying = false;
  /** Where the drag began: a path or a row goes from there to the pointer. */
  private from: Point | null = null;
  private mouse: Point = { x: innerWidth / 2, y: innerHeight / 2 };
  private gone: number[] = [];

  constructor(readonly rules: Rules, state: TrialState) {
    const say = (code: string, vars?: Record<string, string | number>) => keyText(code, sayRule(rules, code, vars), vars);
    this.session = new GameSession(rules, "essai-V", this.store, undefined, { start: { x: 0, y: 0 } });
    const missed = prepare(this.session, state);
    if (missed.length) console.warn("trial: not laid", missed.join(", "));
    this.session.onEvents = (events) => this.told(events);
    this.hud = new IsoHud(document.getElementById("game")!, rules, say, {
      act: (a) => this.act(a),
      craft: (id, n) => this.act({ type: "craft", recipe: id, n }),
      sort: () => (this.session.state = { ...this.session.state, inventory: sortBag(this.session.state.inventory, rules) }),
      set: (id, set) => this.act({ type: "configure", id, set }),
      cancel: (i) => this.act({ type: "cancel", index: i }),
      newGame: () => {},
      build: (id) => this.take(id),
      path: () => this.take("path"),
      research: (id) => this.act({ type: "research", unlock: id }),
      take: (id, item, n) => this.act({ type: "take", id, item, n }),
      deposit: (id, item, n) => this.act({ type: "deposit", id, item, n }),
      goTo: (id) => {
        const p = this.session.state.placed.find((q) => q.id === id);
        if (p) this.land.eye = { ...p.cells[0] };
      },
      slot: (i) => this.hotbar.slots[i] && this.take(this.hotbar.slots[i]!),
      clearSlot: (i) => this.hotbar.clear(i),
    });
    this.hotbar = new Hotbar(this.store, "essai");
    if (state !== "debut") ["campfire", "hut", "path", "woodpile", "gatherer", "carpenter"].forEach((id) => this.hotbar.put(id));
    this.hud.setHotbar(this.hotbar);
    this.windows = new IsoWindows([plansWindow, mapWindow, bookWindow, launchWindow, travelWindow, trainsWindow, cityWindow], this.hud.frames);
    this.hud.useWindows(this.windows);
    this.mini = new MiniMap(() => this.windows.toggle("map"));
    this.tutorial = new TutorialView(rules, say, this.store, { go: () => this.hud.message("La caméra y va"), visit: () => {} });
    this.hud.root.append(this.tutorial.root, this.tutorial.arrow, this.mini.root, this.windows.root);
    this.hud.shell = {
      hand: () => this.handButtons(),
      pathKind: () => (this.hand === "path" ? this.kind : null),
      pickPath: (kind) => (this.kind = kind, this.take("path", true)),
      look: (x, y) => (this.land.eye = { x, y }),
      zoom: (step) => (this.land.scale = Math.max(0.5, Math.min(2, this.land.scale * (step > 0 ? 1.25 : 0.8)))),
      menu: () => dispatchEvent(new Event("zeoiso-pause")),
      create: () => this.create.set(true),
    };
    // the real creative menu, on a worker that hears nothing
    const deaf = { postMessage() {}, addEventListener() {}, removeEventListener() {} } as unknown as Worker;
    this.create = new CreateMode(document.getElementById("game")!, { hud: this.hud, tools: () => initHeadMenu({ tabs: [flyMenuTab(deaf), inspectMenuTab(), terrainMenuTab(), colorMenuTab(), assetMenuTab(deaf), buildingMenuTab(deaf, {} as ScreenMessageHandler), potionMenuTab(deaf), viewMenuTab(deaf)], defaultIndex: 2 }), changed: () => this.take(null) });
    this.hud.show(true);
    this.listen();
  }

  private act(a: Action): string {
    const no = this.session.dispatch(a).find((e) => e.type === "refused");
    return no?.type === "refused" ? no.text : "";
  }

  private told(events: GameEvent[]): void {
    for (const e of events) {
      if (e.type === "refused") this.hud.message(e.text, "bad");
      else if (e.type === "gain") this.hud.gain(e.item, e.n);
      else if (e.type === "objectiveDone") this.hud.celebrate(this.rules.objectives.find((o) => o.id === e.id)?.text ?? "");
    }
  }

  take(tool: string | null, keep = false): void {
    this.hand = this.hand === tool && !keep ? null : tool;
    this.turned = 0;
    this.hud.setTool(this.hand);
  }

  private handButtons(): HandButton[] {
    if (!this.hand) return [];
    const path = this.hand === "path", undo = this.gone.length;
    return [
      ...(path ? [] : [{ id: "rotate", icon: "rotate" as const, label: "Tourner", key: "R", press: () => void (this.turned = (this.turned + 1) % 4) }]),
      { id: "row", icon: "line", label: "En ligne", on: this.row, press: () => void (this.row = !this.row) },
      { id: "copy", icon: "copy", label: "Copier", on: this.copying, ...(path ? { off: "un chemin se trace" } : {}), press: () => void (this.copying = !this.copying) },
      { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(undo ? {} : { off: "rien à annuler" }), press: () => this.act({ type: "dismantle", id: this.gone.pop()! }) },
      { id: "drop", icon: "close", label: "Ranger", press: () => this.take(null) },
    ];
  }

  /** The tiles of the path being drawn: straight, then one bend. */
  private drawn(): Point[] {
    const to = this.land.tileAt(this.mouse.x, this.mouse.y), a = this.from ?? to, out: Point[] = [];
    for (let x = a.x; x !== to.x; x += Math.sign(to.x - a.x)) out.push({ x, y: a.y });
    for (let y = a.y; y !== to.y; y += Math.sign(to.y - a.y)) out.push({ x: to.x, y });
    return [...out, to];
  }

  /** The places of a row, side by side along the drag; one place without "En ligne". */
  private rowed(): Point[][] {
    const cells = this.ghostCells(), to = this.land.tileAt(this.mouse.x, this.mouse.y), a = this.from;
    if (!this.row || !a || !cells.length) return [cells];
    const w = Math.max(...cells.map((c) => c.x)) - Math.min(...cells.map((c) => c.x)) + 1, d = Math.max(...cells.map((c) => c.y)) - Math.min(...cells.map((c) => c.y)) + 1;
    return [a, ...rowPlaces(a, to, w, d)].map((p) => cells.map((c) => ({ x: c.x - to.x + p.x, y: c.y - to.y + p.y })));
  }

  private ghostCells(): Point[] {
    const at = this.land.tileAt(this.mouse.x, this.mouse.y);
    if (!this.hand) return [];
    if (this.hand === "path") return this.drawn();
    const def = this.rules.builds.find((b) => b.id === this.hand), model = def && modelOf(def, 0, this.session.state.age);
    return model ? cellsAt(model, { x: at.x + 0.5, z: at.y + 0.5 }) : [at];
  }

  private listen(): void {
    const canvas = document.getElementById("fakeLand")!;
    addEventListener("pointermove", (e) => (this.mouse = { x: e.clientX, y: e.clientY }));
    canvas.addEventListener("pointerdown", (e) => {
      this.mouse = { x: e.clientX, y: e.clientY };
      this.from = this.land.tileAt(e.clientX, e.clientY);
    });
    addEventListener("pointercancel", () => (this.from = null));
    canvas.addEventListener("click", () => {
      const at = this.land.tileAt(this.mouse.x, this.mouse.y), there = this.session.state.placed.find((p) => p.cells.some((c) => c.x === at.x && c.y === at.y));
      if (this.copying && there) {
        this.copying = false;
        return this.take(there.build, true);
      }
      const tiles = this.hand === "path" ? this.drawn() : [], places = this.hand && !tiles.length ? this.rowed() : [];
      this.from = null;
      if (tiles.length) return void this.act({ type: "path", on: true, kind: this.kind, tiles });
      for (const cells of places) {
        const before = this.session.state.placed.length;
        this.act({ type: "place", build: this.hand!, x: cells[0].x, y: cells[0].y, r: this.turned as 0, cells });
        if (this.session.state.placed.length > before) this.gone.push(this.session.state.placed.at(-1)!.id);
      }
      if (this.hand) return;
      if (there) this.hud.openDepot(there.id);
      else if (treeAt(at.x, at.y)) this.act({ type: "harvest", x: at.x, y: at.y, sheet: "VoxTree", label: "vox_tree_oak" });
    });
    addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement).closest?.("input, select, textarea")) return;
      if (e.key === "Escape") return void (this.hud.closeTop() || this.take(null));
      if (this.windows.key(e)) return;
      const action = actionOf(liveKeys(), e), slot = /^case([1-9])$/.exec(action ?? "");
      if (slot) this.hotbar.slots[Number(slot[1]) - 1] && this.take(this.hotbar.slots[Number(slot[1]) - 1]);
      else if (action === "sac") this.hud.togglePanel();
      else if (action === "construire") this.hud.toggleBuilds();
      else if (action === "aide") this.hud.toggleHelp();
    });
  }

  /** The length and the price of the path being drawn, with the words of the game (as play/routeTool.ts does). */
  private pathTip(): Tip {
    const { rules, session } = this, tiles = this.drawn(), say = (code: string, vars: Record<string, string | number>) => sayRule(rules, code, vars);
    const bill = pathBill(session.state, rules, tiles, this.kind);
    const lines = [...(bill.item && bill.need ? [{ item: bill.item, need: bill.need, have: bill.have }] : []), ...(bill.also ?? [])], short = lines.find((l) => l.have < l.need);
    return {
      name: `${KIND_NAME[this.kind]} · ${say("ui_route_cells", { n: tiles.length })}`,
      gives: lines.length ? lines.map((l) => say("ui_path_bill", { n: l.need, item: nameOf(rules, l.item), have: l.have })).join(" · ") : say("ui_path_free", {}),
      hint: short ? say("ui_path_missing", { n: short.need - short.have, item: nameOf(rules, short.item) }) : "",
      far: !!short,
      item: null,
    };
  }

  private aimed(): void {
    const at = this.land.tileAt(this.mouse.x, this.mouse.y), over = document.elementFromPoint(this.mouse.x, this.mouse.y)?.id === "fakeLand", s = this.session.state;
    const there = s.placed.find((p) => p.cells.some((c) => c.x === at.x && c.y === at.y)), def = there && this.rules.builds.find((b) => b.id === there.build);
    if (over && this.hand === "path") return this.hud.tip(this.pathTip(), this.mouse.x, this.mouse.y);
    if (!over || this.hand) return this.hud.tip(null);
    if (def) this.hud.tip({ name: def.name, gives: "", hint: "Clic : ouvrir", far: false, item: null }, this.mouse.x, this.mouse.y);
    else if (treeAt(at.x, at.y)) this.hud.tip({ name: "Arbre", gives: `Donne 3 ${wordOf(this.rules, "wood")}`, hint: "Tenir le clic : couper", far: false, item: "wood" }, this.mouse.x, this.mouse.y);
    else this.hud.tip(null);
  }

  frame(dt: number): void {
    const { session, rules, hud } = this;
    session.update(dt * hud.day.speed);
    const s = session.state, k = clockOf(s.time, rules.settings, s.clockStart);
    const host: WindowHost = { rules, state: s, act: (a) => this.act(a), arm: () => {}, tool: (kind) => (this.kind = kind, this.take("path", true)), ghost: () => {}, look: (x, y) => (this.land.eye = { x, y }) };
    this.windows.update(host);
    this.mini.update(host, dt);
    this.tutorial.update(s, this.hand, () => null);
    hud.setClock(clockText(k, rules.settings), (k as { hour: number }).hour / 24, k.season, "");
    hud.day.render(dayInfo(s, rules));
    this.aimed();
    hud.render(s);
    this.land.draw(s, rules, this.hand ? { cells: this.rowed().flat() } : null);
  }
}

const { game } = await fetchJson<{ game: string }>("/game-rules/api/state", { cache: "no-store" });
const { rules, problems } = checkRules(JSON.parse(game));
if (!rules) throw new Error(`rules: ${problems.join(", ")}`);
const trial = new TrialGame(rules, (query.get("state") as TrialState) ?? "village");
Object.assign(globalThis, { trial, trialNames: { KIND_NAME, openKinds, keyName } });
if (query.has("title")) {
  const { mountTitle } = await import("./title.ts");
  if (query.get("title") === "saved") {
    const { serialize } = await import("@iso-engine/game/save.ts"), id = "bois-vallee-V-1";
    trial.store.setItem(`zeoiso-partie-${id}-1`, serialize({ ...trial.session.state, world: { ...trial.session.state.world, id } }));
  }
  trial.hud.show(false);
  Object.assign(globalThis, { menus: await mountTitle(document.getElementById("game")!, trial.session, trial.store as Required<Store>, (on) => trial.hud.show(on), () => trial.hud.closeTop()) });
}
let last = performance.now();
const loop = (now: number) => {
  trial.frame(Math.min(0.1, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
initTooltips();
document.body.dataset.ready = "1";

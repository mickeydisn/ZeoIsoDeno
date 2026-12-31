/** What the page listens to on the map while a choice, a flag, a station or a ground tool is in hand, and for the monorail. */
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import { monoGround } from "../../../../../../libs/engine/game/mono/look.ts";
import { stationCells } from "../../../../../../libs/engine/game/mono/net.ts";
import { actionOf, liveKeys } from "../../../../../../libs/web/gameUi/games/settings.ts";
import type { GameIso } from "../gameIso.ts";
import { trainAt } from "../network/monoTrains.ts";
import { stationPoint } from "../network/trainLines.ts";
import type { MonoState } from "../network/mono.ts";
import type { SceneIso } from "../scene/sceneIso.ts";
import type { WaysTool } from "./waysTool.ts";

/** While the player chooses what to take down, the building answers to the pointer by its pieces: nothing else hears it. */
export function listenChoice(scene: SceneIso, canvas: HTMLElement): void {
  const { choice } = scene;
  const unitAt = (e: PointerEvent): number | null => {
    const at = choice.id === null ? null : scene.pieceAt(choice.id, e.clientX, e.clientY);
    return at && choice.unitAt(at.x, at.y);
  };
  canvas.addEventListener("pointermove", (e) => choice.picking && e.pointerType !== "touch" && choice.hover(unitAt(e)), { capture: true });
  canvas.addEventListener("pointerleave", () => choice.hover(null));
  canvas.addEventListener("pointerdown", (e) => {
    if (!choice.picking || e.button !== 0) return;
    const unit = unitAt(e);
    // beside the building: the game hears it as always
    if (unit === null) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    choice.hover(unit);
    choice.toggle(unit);
  }, { capture: true });
}

/** While a flag is in hand, the next click on the map puts it there, and Escape puts it back: nothing else hears them. */
export function listenFlag(scene: SceneIso, canvas: HTMLElement): void {
  const { flag } = scene;
  canvas.addEventListener("pointermove", (e) => {
    if (flag.waiting !== null && e.pointerType !== "touch") flag.over = scene.tileAt(e.clientX, e.clientY);
  }, { capture: true });
  canvas.addEventListener("pointerdown", (e) => {
    const at = flag.waiting !== null && e.button === 0 ? scene.tileAt(e.clientX, e.clientY) : null;
    if (!at) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    flag.put(at);
  }, { capture: true });
  addEventListener("keydown", (e) => {
    if (flag.waiting === null || (e as KeyboardEvent).key !== "Escape") return;
    e.stopImmediatePropagation();
    e.preventDefault();
    flag.drop();
  }, { capture: true });
}

/** While a station is in hand: the pointer carries it, R turns it, a click builds it, Escape or right click puts it away. */
export function listenStation(game: GameIso, scene: SceneIso, canvas: HTMLElement): void {
  const { station } = scene;
  station.taken = () => game.hand.set(null);
  station.told = (text) => game.screen.hud.message(text, "info");
  station.send = (a) => {
    const no = game.act(a).find((e) => e.type === "refused");
    return no?.type === "refused" ? no.text : "";
  };
  const stop = (e: Event) => (e.stopImmediatePropagation(), e.preventDefault());
  canvas.addEventListener("pointermove", (e) => {
    if (station.waiting && e.pointerType !== "touch") station.over = scene.tileAt(e.clientX, e.clientY);
  }, { capture: true });
  canvas.addEventListener("pointerdown", (e) => {
    if (!station.waiting || e.button === 1) return;
    stop(e);
    const at = scene.tileAt(e.clientX, e.clientY), s = game.session?.state;
    if (e.button !== 0) station.drop();
    else if (at && s && game.rules) station.over = at, station.put(s, game.rules, scene.gradedLand.view, at);
  }, { capture: true });
  addEventListener("keydown", (event) => {
    const e = event as KeyboardEvent;
    if (!station.waiting || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement) return;
    if (e.key === "Escape") stop(e), station.drop();
    else if (actionOf(liveKeys(), e) === "tourner") stop(e), station.rotate();
  }, { capture: true });
}

/**
 * A click with empty hands on a train or a depot opens the trains; on a station, the window of its quarter, or the
 * station in the window of the trains while that one is open.
 */
export function listenMono(game: GameIso, scene: SceneIso, canvas: HTMLElement): void {
  scene.trainsShown = () => game.isoHud?.trainsShown() ?? null;
  let down: { x: number; y: number } | null = null;
  // after listenStation: the click that builds a station never comes here
  canvas.addEventListener("pointerdown", (e) => down = e.button === 0 && !game.hand.tool ? { x: e.clientX, y: e.clientY } : null);
  canvas.addEventListener("pointerup", (e) => {
    const from = down, s = game.session?.state as MonoState | undefined, hud = game.isoHud;
    down = null;
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8 || game.hand.tool || scene.mode !== "player" || !s?.mono || !hud) return;
    const box = canvas.getBoundingClientRect(), level = monoGround(s, game.view);
    const mx = e.clientX - box.left, my = e.clientY - box.top, shown = !!hud.trainsShown(), mono = s.mono;
    const tile = game.aim.tile;
    let st = tile && mono.stations.find((q) => stationCells(q.kind, q.x, q.y, q.turn).some((c) => c.x === tile.x && c.y === tile.y));
    // its badge over the map, at the height of the rails: what one sees from far
    if (shown) {
      st = mono.stations.find((q) => {
        if (q.kind === "depot" || q.with !== undefined) return false;
        const p = stationPoint(mono, q.id)!, at = game.client.screenOf(p.x, p.y, (p.z - level(Math.floor(p.x), Math.floor(p.y))) * LEVEL_PX);
        return Math.hypot(at.sx - mx, at.sy - my) <= 14;
      }) ?? st;
    }
    const id = st && st.kind !== "depot" ? st.with ?? st.id : undefined;
    if (id !== undefined && hud.pickStation(id)) return;
    const train = trainAt(mono, level, (x, y, up) => game.client.screenOf(x, y, up), mx, my);
    if (train !== null) return hud.openTrains({ train });
    if (!st) return;
    if (st.kind === "depot") hud.openTrains({ depot: st.id });
    else if (shown) hud.openTrains({ station: id! });
    else if (st.village !== undefined) hud.openOutpost(st.village);
    else hud.openDepot(st.of);
  });
}

/** A click anywhere on an outpost with empty hands, or the key at its door, opens its window. */
export function listenOutpost(game: GameIso, scene: SceneIso, canvas: HTMLElement): void {
  let down: { x: number; y: number } | null = null;
  // the clicks a choice, a flag or a station takes never come here
  canvas.addEventListener("pointerdown", (e) => down = e.button === 0 && !game.hand.tool ? { x: e.clientX, y: e.clientY } : null);
  canvas.addEventListener("pointerup", (e) => {
    const from = down, tile = game.aim.tile;
    down = null;
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8 || !tile || game.hand.tool || scene.mode !== "player") return;
    const village = scene.villages.at(tile.x, tile.y);
    if (village) game.isoHud?.openOutpost(village.id);
  });
  document.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || scene.mode !== "player" || e.target instanceof HTMLInputElement || actionOf(liveKeys(), e) !== "recolter" || game.aim.plant) return;
    const village = scene.villages.atDoor(scene.player.pos);
    if (village) game.isoHud?.openOutpost(village.id);
  });
}

/** Shift and the wheel, or + and -, while a ground tool is in hand. */
export function listenBrush(game: GameIso, trail: WaysTool, canvas: HTMLElement | OffscreenCanvas): void {
  const held = () => game.hand.tool?.kind === "path" && !!trail.ground.tool;
  let turned = 0;
  addEventListener("wheel", (e: WheelEvent) => {
    if (!e.shiftKey || e.target !== canvas || !held()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // a mouse sends one big step, a trackpad many small ones; with Shift, some systems turn it sideways
    turned += e.deltaY || e.deltaX;
    if (Math.abs(turned) < 40) return;
    game.resizeBrush(turned < 0 ? 1 : -1);
    turned = 0;
  }, { capture: true, passive: false });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || !held()) return;
    const step = e.key === "+" || e.key === "=" || e.code === "NumpadAdd" ? 1 : e.key === "-" || e.code === "NumpadSubtract" ? -1 : 0;
    if (step) game.resizeBrush(step);
  });
}

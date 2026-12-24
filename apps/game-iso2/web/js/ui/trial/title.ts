/// <reference lib="dom" />
/**
 * The screens before the game on the fake land: gameUi's `mountMenus` with a stage and a host of the trial.
 * The saves are those of the memory store given; `saved`: a game is already there.
 */
import { drawLand, SIDE } from "@iso-engine/generator/map/landPicture.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { games } from "../../../../../../libs/web/gameUi/games.ts";
import { type Menus, mountMenus } from "../../../../../../libs/web/gameUi/menus.ts";
import type { KeyedStore } from "../../../../../../libs/web/gameUi/packedStore.ts";
import type { GameSession } from "../../../../../../libs/web/gameUi/session.ts";
import type { GameHost, GameStage, StageMode } from "../../../../../../libs/web/gameUi/stage.ts";
import type { LandPicture, LandWanted } from "../../../../../../libs/web/gameUi/start/landPicker.ts";
import { fetchJson } from "../../../../../../libs/web/http.ts";

const LOADING = new URLSearchParams(location.search).get("title") === "loading";
const MAP = "bois-vallee", FIRST = "V-1";

class TrialStage implements GameStage {
  mode: StageMode = "free";
  readonly flat = true;
  readonly busy = false;
  spin = false;
  paused = false;
  private since = performance.now();
  constructor(private entered: (on: boolean) => void) {}
  gpuName = () => "";
  loading = () => {
    // ?title=loading: stays half way, to look at the screen
    const ready = Math.min(LOADING ? 9 : 20, Math.floor((performance.now() - this.since) / 60));
    return { ready, total: 20, done: ready === 20 };
  };
  play(): void {
    this.mode = "player";
    this.entered(true);
  }
  leave(): void {
    this.mode = "free";
    this.entered(false);
  }
  release(): void {}
  zoom(): void {}
  apply(): void {}
}

export async function mountTitle(host: HTMLElement, session: GameSession, store: KeyedStore, entered: (on: boolean) => void, closeTop: () => boolean): Promise<Menus> {
  const { configs } = await fetchJson<{ configs: Record<string, Partial<MapFiles>> }>("/generator-map/api/state");
  const base = parseMapFiles(configs[MAP]).conf, lands = games(store, MAP, FIRST);
  let shown = FIRST, free = false;
  const draw = (wanted: LandWanted): Promise<LandPicture> => {
    const land = drawLand(base, wanted, Math.random), canvas = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
    canvas.getContext("2d")!.putImageData(new ImageData(land.pixels as Uint8ClampedArray<ArrayBuffer>, SIDE, SIDE), 0, 0);
    return Promise.resolve({ code: land.code, rough: land.rough, picture: canvas.toDataURL() });
  };
  const jeu: GameHost = {
    rules: session.rules,
    get session() {
      return stage.mode === "free" ? null : session;
    },
    tutorial: null,
    get free() {
      return free;
    },
    hasTool: false,
    worldId: () => `${MAP}-${shown}`,
    lands: { draw, taken: lands.taken, open: (code) => (shown = code, lands.choose(code)), shown: () => shown, freeCurrent: lands.freeCurrent, list: lands.list, current: lands.current, erase: lands.erase },
    bodies: [{ id: "Astronaute", name: "Astronaute" }, { id: "Explorateur", name: "Explorateur" }],
    prepare: () => {},
    portrait: () => null,
    setFree: (on) => void (free = on),
    forget: () => {},
    closeTop,
  };
  const stage = new TrialStage(entered), menus = mountMenus(stage, jeu, host, () => {}, store);
  menus.start();
  return menus;
}

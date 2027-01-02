/// <reference lib="dom" />
/** What the mayor advises or is at, with what the player may do about it: the same in the left column and in his tab. */
import type { MayorSays } from "@iso-engine/game/cityMayor/say.ts";
import type { MayorAction, MayorMode } from "@iso-engine/game/cityMayor/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { button, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export const MODES: [mode: MayorMode, label: string, about: string][] = [
  ["off", "Sans maire", "Tu décides et tu fais tout"],
  ["advice", "Conseil", "Il te dit quoi faire ensuite"],
  ["auto", "Automatique", "Il fait tout, à côté de toi"],
];

export interface MayorAsks {
  act(a: MayorAction): void;
  look(x: number, y: number): void;
  /** Is he on a long way? Where to, when it has a name. */
  goes?(): boolean | string;
}

/** Is the camera on him? (play/main.ts marks the page) */
export const isFollowing = (): boolean => !!globalThis.document?.body?.classList?.contains("following");

/** The camera stays on him, the panels stay; pressed again, it comes back, or is free (`sky`: in "Vue du ciel"). */
export const followButton = (sky = false): HTMLElement => {
  const on = isFollowing();
  return button({ text: on ? "Ne plus suivre" : "Suivre", icon: "view", mini: !sky, wide: sky, title: on ? sky ? "La caméra est libre : flèches, souris, molette" : "La caméra revient sur toi" : "La caméra suit le maire", data: { do: "follow" }, press: () => emit("zeoiso-mayor-follow", !isFollowing()) });
};

/** The advice can be given to him to do, and taken back. */
export function taskButtons(v: MayorSays, asks: MayorAsks): HTMLElement {
  const { task, doing, mode } = v, at = task?.at;
  return row(
    mode === "advice" && task && !v.orders.length &&
      (doing
        ? button({ text: "Laisse, je le fais", mini: true, data: { do: "leave" }, press: () => asks.act({ type: "mayor", doing: false }) })
        : button({ text: "Fais-le", kind: "go", mini: true, title: "Le maire fait ce conseil lui-même", data: { do: "do-it" }, press: () => asks.act({ type: "mayor", doing: true }) })),
    at && button({ text: "Voir", mini: true, title: "Montrer l'endroit", data: { do: "see" }, press: () => asks.look(at.x, at.y) }),
    followButton(),
  );
}

/** The last ones done, whoever did them. */
export const toldLines = (v: MayorSays, n: number): HTMLElement | null => v.told.length ? h("ul", { class: "mayor-told" }, ...v.told.slice(0, n).map((text) => h("li", { class: "ok" }, `✓ ${text}`))) : null;

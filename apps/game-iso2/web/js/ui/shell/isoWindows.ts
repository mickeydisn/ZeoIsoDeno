/// <reference lib="dom" />
/**
 * The windows of the later systems (map, journal, town, trains, launch...) in the dialogs of the iso game. Each
 * is a `WindowDef` of gameUi; the tabs open them.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { WindowDef, WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import type { WindowsFace } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { actionOf, liveKeys } from "../../../../../../libs/web/gameUi/games/settings.ts";
import type { IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { busy } from "./steady.ts";
import { markOf } from "../parts/tabs.ts";
import type { Frames, FrameSize } from "./frames.ts";

const LOOK: Record<string, { icon: IconName; size: FrameSize }> = {
  map: { icon: "map", size: "whole" },
  journal: { icon: "quest", size: "m" },
  city: { icon: "town", size: "l" },
  launch: { icon: "rocket", size: "m" },
  travel: { icon: "rocket", size: "l" },
};
const LOOK_ELSE = { icon: "book" as IconName, size: "m" as FrameSize };

interface Shown {
  def: WindowDef;
  stamp: string;
  dirty: boolean;
}

export class IsoWindows implements WindowsFace {
  /** The controller puts it in the page; the dialogs themselves are in `frames`. */
  readonly root = h("div", { hidden: true });
  private open_ = new Map<string, Shown>();
  private host: WindowHost | null = null;

  constructor(private defs: WindowDef[], private frames: Frames) {}

  get isOpen(): boolean {
    return this.open_.size > 0;
  }
  /** The windows the game has opened, for the tabs. */
  available(): WindowDef[] {
    const host = this.host;
    return host ? this.defs.filter((d) => d.visible(host)) : [];
  }
  isShown(id: string): boolean {
    return this.open_.has(id);
  }

  /** The words of a refusal (or of a success), at the top of the window in front. */
  say(text: string): void {
    const id = [...this.open_.keys()].at(-1), frame = id && this.frames.get(id);
    if (frame) frame.note.textContent = text;
  }

  toggle(id: string): void {
    if (this.open_.has(id)) return void this.frames.close(id);
    const def = this.defs.find((d) => d.id === id), look = LOOK[id] ?? LOOK_ELSE;
    if (!def || !this.host || !def.visible(this.host)) return;
    const frame = this.frames.open(id, { title: def.label, icon: look.icon, size: look.size, onClose: () => this.open_.delete(id) });
    frame.body.dataset.window = id;
    this.open_.set(id, { def, stamp: "", dirty: true });
    this.draw();
  }

  /** True when a window was open. */
  close(): boolean {
    const open = [...this.open_.keys()];
    for (const id of open) this.frames.close(id);
    return open.length > 0;
  }

  key(e: KeyboardEvent): boolean {
    const action = actionOf(liveKeys(), e) ?? (e.key.toLowerCase() === "m" && liveKeys().carte === "KeyM" ? "carte" : undefined);
    const def = action ? this.defs.find((d) => d.action === action) : undefined;
    if (!def || !this.host || !def.visible(this.host)) return false;
    this.toggle(def.id);
    return true;
  }

  update(host: WindowHost): void {
    this.host = host;
    this.draw();
  }

  private draw(): void {
    const host = this.host;
    if (!host) return;
    for (const [id, w] of this.open_) {
      const body = this.frames.get(id)?.body, stamp = JSON.stringify(w.def.stamp(host));
      // not while the player types, holds or scrolls in it
      const held = !!body && busy(body);
      if (!body || (!w.dirty && (held || stamp === w.stamp || body.querySelector(w.def.live ? "button:active" : "input:focus, button:active")))) continue;
      w.stamp = stamp;
      w.dirty = false;
      const again = () => {
        w.dirty = true;
        this.draw();
      };
      const top = body.scrollTop, focus = globalThis.document?.activeElement as HTMLElement | null | undefined;
      const mark = focus && body.contains?.(focus) ? markOf(focus) : null;
      const next = w.def.body(host, again).filter((e): e is HTMLElement => !!e);
      // a body that keeps its elements is left where it is: its focus and its scroll with it
      if (!w.def.live || next.some((e, i) => body.children[i] !== e)) body.replaceChildren(...next);
      body.scrollTop = top;
      // the button that had the keyboard was made again: it takes it back
      if (mark && !body.contains(focus!)) [...body.querySelectorAll<HTMLElement>("button")].find((b) => markOf(b) === mark)?.focus();
    }
  }
}

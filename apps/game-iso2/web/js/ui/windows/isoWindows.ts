/// <reference lib="dom" />
/**
 * The windows of the later systems (map, book, town, trains, launch...) in the dialogs of the iso game. Same public
 * face as `Windows` of libs/web/gameUi/dock: the play controller takes one or the other. Each window is a `WindowDef`
 * of gameUi, mounted as it is under the iso skin (styles/skin.css); there is no dock, the tabs open them.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { WindowDef, WindowHost, Windows } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { actionOf, liveKeys } from "../../../../../../libs/web/gameUi/settings.ts";
import type { IconName } from "../icons.ts";
import { busy } from "../shell/steady.ts";
import type { Frames } from "./frames.ts";

/** What the controller calls. */
export type WindowsFace = Pick<Windows, keyof Windows>;

const LOOK: Record<string, { icon: IconName; w: number; h: number }> = {
  map: { icon: "map", w: 1000, h: 640 },
  book: { icon: "book", w: 760, h: 500 },
  city: { icon: "town", w: 960, h: 640 },
  trains: { icon: "train", w: 470, h: 460 },
  plans: { icon: "plan", w: 700, h: 460 },
  launch: { icon: "rocket", w: 700, h: 480 },
  travel: { icon: "rocket", w: 760, h: 480 },
};
const LOOK_ELSE = { icon: "book" as IconName, w: 700, h: 460 };

interface Shown {
  def: WindowDef;
  stamp: string;
  dirty: boolean;
}

/** The shared windows still say some words with an emoji: here the words alone (the 3D page keeps its own). */
function withoutEmoji(body: HTMLElement): void {
  const words = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const node = words.currentNode;
    if (/\p{Emoji_Presentation}/u.test(node.textContent!)) node.textContent = node.textContent!.replace(/\s*\p{Emoji_Presentation}\uFE0F?\s*/gu, " ").trim();
  }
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
    const frame = this.frames.open(id, { title: def.label, icon: look.icon, width: look.w, height: look.h, onClose: () => this.open_.delete(id) });
    // the classes the styles of gameUi hang on
    frame.body.classList.add("iso-skin", "dk-panel");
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
      const top = body.scrollTop;
      const next = w.def.body(host, again).filter((e): e is HTMLElement => !!e);
      // a body that keeps its elements is left where it is: its focus and its scroll with it
      if (!w.def.live || next.some((e, i) => body.children[i] !== e)) body.replaceChildren(...next);
      withoutEmoji(body);
      body.scrollTop = top;
    }
  }
}

/**
 * What is open on the screen of a game, one thing at a time: a tab (tabs.ts) is a bar at the bottom or a window, and only
 * one is open. Opening one closes the others and puts away the tool of another bar; a click on the open one closes it.
 * Escape closes the window in front, else the bar. The panel of the trains only stays beside the bar of the trains.
 */
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import type { ShellHost } from "../types.ts";
import type { Frames } from "./frames.ts";
import { TAB_DEFS } from "./tabs.ts";

export interface NavState {
  /** The bar shown at the bottom. */
  bar: string | null;
  /** The tool in hand, as the hand says it. */
  tool: string | null;
  /** The bar that tool belongs to. */
  held: string | null;
  /** The research window is open (it is not one of the frames). */
  research: boolean;
}

export interface NavHost {
  frames: Frames;
  /** The hooks of the page: take a tool in hand, put it away, the kind of path held. */
  shell(): ShellHost;
  /** Draws the bar at the bottom (null: none). */
  drawBar(id: string | null): void;
  /** Lights the tab, and the buttons that go with a window. */
  light(id: string | null): void;
  /** Shuts the panel of the trains. */
  foldTrains(): void;
  /** The tabs that do more than show their bar. */
  open: Record<string, () => unknown>;
}

export class Nav {
  readonly state: NavState = { bar: null, tool: null, held: null, research: false };

  constructor(private host: NavHost) {}

  /** The tab whose bar or window is open. */
  openNow(): string | null {
    const { frames } = this.host;
    return TAB_DEFS.find((d) => d.window && (d.window === "research" ? this.state.research : frames.has(d.window)))?.id ?? this.state.bar;
  }

  /** A click on a tab, or its key. */
  toggleTab(id: string): void {
    if (this.openNow() === id) return this.closeTab();
    const open = this.host.open[id];
    if (open) return void open();
    this.only(id);
    this.showBar(id);
    if (id === "path" || id === "ground") this.host.shell().take?.(id);
  }

  /** Closes what the lit tab opened (also the cross of the bar). */
  closeTab(): void {
    const open = this.openNow(), window = TAB_DEFS.find((d) => d.id === open)?.window;
    if (window === "research") return emit("zeoiso-research-close");
    if (window) return void this.host.frames.close(window);
    this.showBar(null);
    if (open && this.state.held === open) this.host.shell().drop?.();
  }

  /** Closes what another tab than `id` had opened, and puts its tool away. */
  private only(id: string): void {
    const { bar, held } = this.state;
    if (bar && bar !== id) this.showBar(null);
    for (const d of TAB_DEFS) {
      if (!d.window || d.id === id) continue;
      if (d.window !== "research") this.host.frames.close(d.window);
      else if (this.state.research) emit("zeoiso-research-close");
    }
    if (held && held !== id) this.host.shell().drop?.();
  }

  /** A dialog or the researches came or went: by a tab, a key, its cross, Escape, the tutorial... */
  shown(window: string, open: boolean): void {
    if (open && window !== "trains") this.host.foldTrains();
    if (window === "research") this.state.research = open;
    if (window === "research" && open) this.host.frames.close("choice");
    const tab = TAB_DEFS.find((d) => d.window === window);
    if (tab && open) this.only(tab.id);
    this.light();
  }

  private light(): void {
    this.host.light(this.openNow());
  }

  private showBar(id: string | null): void {
    this.state.bar = id;
    if (id !== "mono") this.host.foldTrains();
    this.host.drawBar(id);
    this.light();
  }

  /** The bar of the trains, without a tool: none is in hand until one is taken. */
  showTrains(): void {
    this.only("mono");
    if (this.state.bar !== "mono") this.showBar("mono");
    if (this.state.held === "mono") this.host.shell().drop?.();
  }

  hold(tool: string | null): void {
    this.state.tool = tool;
    this.follow();
  }

  /** The path and ground bars go with their tool: taken another way (pipette...) they open, put away they close. */
  follow(): void {
    const { tool, bar } = this.state;
    const kind = tool === "path" ? this.host.shell().pathKind?.() : null;
    const held = tool === "path" ? (kind === "ground" || kind === "mono" ? kind : "path") : tool ? "build" : null;
    if (held === this.state.held) return;
    if (this.state.held === "mono") this.host.foldTrains();
    this.state.held = held;
    if (held === "path" || held === "ground" || held === "mono") {
      if (bar === held) return;
      this.only(held);
      this.showBar(held);
    // the bar of the trains stays without a tool: its panel is opened from it
    } else if (bar === "path" || bar === "ground" || (bar === "mono" && held)) this.showBar(null);
  }

  /** Escape: the window in front, else the bar. False when nothing was open. */
  closeTop(): boolean {
    if (this.host.frames.closeTop()) return true;
    if (!this.state.bar) return false;
    this.closeTab();
    return true;
  }
}

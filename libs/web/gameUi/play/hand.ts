/**
 * The tool in hand: a building about to be placed (ghost, turn, row, "the same one next to it") or the path tool; the
 * quick bar and the pipette that fill the hand; copied settings; undo and redo.
 * The rules decide what can be placed; here only what is asked, where, and what is shown meanwhile.
 */
import { rocksUnder } from "@iso-engine/game/clearing.ts";
import { removalWarning } from "@iso-engine/game/move.ts";
import { plotEarth } from "@iso-engine/game/plot.ts";
import { freeSpot, GROUND_REFUSALS, type PlaceAction } from "@iso-engine/game/freeSpot.ts";
import { isTownTotem, totemLook, totemSquare } from "@iso-engine/game/totem.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { quarterAt, type QuarterId, QUARTERS, shoreTiles } from "@iso-engine/game/quarters.ts";
import { say } from "@iso-engine/game/rules.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { Action, BuildConf, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import { isViaduct, viaductPlace, viaductTurn } from "../build/viaductText.ts";
import { hasSettings, pasteSet } from "../build/copyConf.ts";
import { afterPlace, type Help } from "../build/extend.ts";
import { type Hotbar, PATH } from "../hotbar.ts";
import type { GameSession } from "../session.ts";
import { lineTiles } from "../trails.ts";
import { earthBack, History, type LaidLine, type Piece } from "../undo.ts";
import { hovered, type HudView, type PlayContext } from "./context.ts";
import { tilesAround, tilesOf } from "./tiles.ts";
import type { Tips } from "./tips.ts";

const GOLD = 0xffd36b;
/** The second click that takes a monument down comes within this. */
const CONFIRM_MS = 8000;

/** What the mouse does, when it does not harvest: place a building, or draw paths. */
/** `move`: the id of the monument in hand, to be set elsewhere instead of built. */
export type Tool = { kind: "build"; id: string; model: string; move?: number } | { kind: "path" };

/** A held click that places several buildings: they count as one gesture to undo. */
interface Series {
  pieces: Piece[];
  last: Point;
  /** One tile each: the drag draws a line. */
  one: boolean;
  /** Shift held: the hand stays full. */
  keep: boolean;
  moved: boolean;
}

export class Hand {
  tool: Tool | null = null;
  /** Quarter turns of the building in hand. */
  turn = 0;
  /** Why the ghost is refused now ("" when it is not). */
  why = "";
  /** The quick bar of the world being played. */
  hotbar: Hotbar | null = null;
  /** "En ligne" pressed: the hand stays full, and a drag lays any building side by side, a path straight. */
  row = false;
  /** "Copier" pressed: the next building or path clicked goes in the hand. */
  copying = false;
  readonly history = new History((a) => this.play.session?.dispatch(a) ?? []);
  /** "The same one next to it" (extend.ts). */
  readonly extending: Help = { from: null };
  /** The paths that joined the pieces of the gesture to the village, undone after it (extend.ts). */
  private joined: LaidLine[] = [];
  /** The free place shown when the one under the mouse is taken. */
  private beside: PlaceAction | null = null;
  private note = "";
  private series: Series | null = null;
  private ghostKey = "";
  private quarter: QuarterId | null = null;
  /** The monument clicked once to be taken down. */
  private armed: { id: number; at: number } | null = null;
  /** The settings copied from a building, to be pasted on others. */
  private copied: BuildConf | null = null;

  constructor(private play: PlayContext, private tips: Tips) {}

  private get hud(): HudView {
    return this.play.screen.hud;
  }

  // ---------- what the hand holds ----------

  set(t: Tool | null): void {
    const { scene, route, rules } = this.play;
    this.tool = t;
    this.copying = false;
    if (!t) this.row = false;
    this.extending.from = null;
    route.cancel();
    this.ghostKey = "";
    this.beside = null;
    scene.draw.ghost(null);
    scene.draw.squares([], GOLD);
    scene.draw.quarter(null);
    if (rules) this.hud.setTool(this.held());
  }

  /** The id of the building in hand, "path", or null. */
  held(): string | null {
    return this.tool ? (this.tool.kind === "path" ? PATH : this.tool.id) : null;
  }

  pickBuild(id: string, model?: string | null): void {
    const { rules, session, scene } = this.play, def = rules?.builds.find((b) => b.id === id);
    model ??= def && isTownTotem(def) && session ? totemSquare(totemLook(session.state, rules!).stage) : null;
    model ??= def && scene.models.modelOf(def, session?.state.nextId, session?.state.age);
    if (!model) return;
    this.set({ kind: "build", id, model });
    this.hotbar?.put(id); // a building picked goes by itself in the first free slot
    this.hud.setHotbar(this.hotbar);
  }

  /** Takes a built monument in hand, to set it elsewhere (`model`: what it looks like now, at its full size). */
  pickMove(id: number, model: string): void {
    const p = this.play.session?.state.placed.find((q) => q.id === id);
    if (!p) return;
    this.turn = p.r;
    this.set({ kind: "build", id: p.build, model, move: id });
  }

  /** The path button: pressed again with the path in hand, the next kind. */
  pickPath(): void {
    const { rules, session, route } = this.play;
    if (this.tool?.kind === "path") route.nextKind(rules!, session?.state.age ?? 1, session?.state.unlocks ?? []);
    else this.set({ kind: "path" });
  }

  /** Keys 1 to 9 or a click on a slot: takes what it holds (again: lets it go). An empty slot, or `store`: keeps what is in hand. */
  useSlot(i: number, store = false): void {
    const bar = this.hotbar, hand = this.held(), { rules } = this.play;
    if (!bar || !rules) return;
    const v = bar.slots[i];
    if (store || !v) {
      if (!hand) return this.hud.message(say(rules, "ui_slot_empty", { n: i + 1 }), "info");
      bar.set(i, hand);
      this.hud.setHotbar(bar);
      return this.hud.message(say(rules, "ui_slot_stored", { n: i + 1 }), "good");
    }
    if (v === hand) return this.set(null);
    if (v === PATH) this.set({ kind: "path" });
    else this.pickBuild(v);
  }

  /** Pipette: on a building, the same one in hand, turned the same way; on a path, the path tool; on nothing, lets go. */
  pipette(): void {
    const { session: s, rules, route, scene, aim } = this.play, p = hovered(this.play), tile = aim.tile;
    if (!s || !rules) return;
    const def = p && rules.builds.find((b) => b.id === p.build);
    if (p && def) {
      this.turn = p.r;
      this.pickBuild(def.id, scene.models.modelOf(def, p.id, s.state.age));
    } else if (tile && s.state.paths[tileKey(tile.x, tile.y)]) {
      route.pick(s.state.paths[tileKey(tile.x, tile.y)]);
      this.set({ kind: "path" });
    } else this.set(null);
  }

  /** The turn key: the bend of the trail, or a quarter turn of the building (`back`: the other way). */
  rotate(back: boolean): void {
    if (this.tool?.kind === "path") this.play.route.turn();
    else if (this.tool) this.turn = (this.turn + (back ? 3 : 1)) % 4;
  }

  /** Copies the settings of the building under the mouse, or pastes them on it. */
  copyConf(paste: boolean): void {
    const { rules, session, screen } = this.play, p = hovered(this.play), def = p && rules?.builds.find((b) => b.id === p.build);
    if (!rules) return;
    if (!p || !def || !hasSettings(def)) return this.hud.message("Vise un bâtiment avec des réglages.", "info");
    if (!paste) {
      this.copied = structuredClone(p.conf ?? {});
      return this.hud.message(`Réglages copiés : ${def.name}`, "info");
    }
    const set = this.copied && pasteSet(this.copied, def);
    if (!set) return this.hud.message("Rien à coller : copie d'abord.", "info");
    session?.dispatch({ type: "configure", id: p.id, set });
    screen.blink(p.id);
  }

  /** "The same one next to it": takes the building under the mouse in hand; the path to it is drawn once placed. */
  extend(): void {
    const p = hovered(this.play), { rules } = this.play;
    if (!rules) return;
    if (!p) return this.hud.message(say(rules, "ui_extend_none"), "info");
    this.pipette();
    if (this.tool?.kind !== "build") return;
    this.extending.from = p.id;
    this.hud.message(say(rules, "ui_extend"), "info");
  }

  /** Undoes the last gesture, or does it again. */
  undo(redo: boolean): void {
    const { rules } = this.play;
    if (!rules) return;
    const o = redo ? this.history.redo() : this.history.undo();
    if (o.refused) this.hud.message(o.refused, "bad");
    else if (!o.done) this.hud.message(say(rules, redo ? "ui_nothing_redo" : "ui_nothing_undo"), "info");
    else this.hud.message(say(rules, redo ? "ui_redone" : "ui_undone"), "good");
  }

  // ---------- placing ----------

  /** The button goes down with a tool in hand. `keep`: Shift, the hand stays full. */
  press(button: number, keep: boolean): void {
    const { route, aim, scene } = this.play;
    if (this.copying && button === 0) {
      const at = aim.tile, there = hovered(this.play) || (at && this.play.session?.state.paths[tileKey(at.x, at.y)]);
      if (there) this.pipette();
      return;
    }
    if (this.tool?.kind === "path") return route.start(button, aim.tile);
    if (!this.tool) return;
    if (button === 2) return this.set(null);
    if (this.tool.kind === "build" && this.tool.move !== undefined) return this.move(this.tool.move);
    const beside = this.beside, a = beside ?? this.placing(), piece = a?.type === "place" ? this.place(a) : null;
    // set beside the mouse: no row starts from there
    if (!a || !piece || beside || this.tool?.kind !== "build") return;
    const { w, h } = scene.models.size(this.tool.model);
    this.series = { pieces: [piece], last: a.cells![0], one: w === 1 && h === 1, keep: keep || this.row, moved: false };
  }

  /** Sets the monument in hand down here: one gesture to undo. Refused, it stays in hand. */
  private move(id: number): void {
    const { session } = this.play, a = this.placing(), p = session?.state.placed.find((q) => q.id === id);
    if (a?.type !== "moveMonument" || !p) return;
    const from: Piece = { id, build: p.build, x: p.x, y: p.y, r: p.r, cells: p.cells.map((c) => ({ ...c })) };
    const before = session!.state.earth;
    if (!session!.dispatch(a).some((e) => e.type === "moved")) return;
    const earth = earthBack(before, session!.state.earth);
    this.history.record({ kind: "made", pieces: [], move: { from, to: { ...from, x: a.x, y: a.y, r: a.r, cells: a.cells, ...(earth ? { earth } : {}) } } });
    this.set(null);
  }

  /** The button is let go: all that was placed is one gesture to undo; the hand empties unless Shift was held or a row was drawn. */
  release(): void {
    const s = this.series;
    if (!s) return;
    this.series = null;
    this.history.record({ kind: "made", pieces: s.pieces });
    for (const line of this.joined.splice(0)) this.history.record({ kind: "made", pieces: [], line });
    if (!s.keep && !s.moved) this.set(null);
  }

  /** Takes a building back (right click). */
  takeBack(p: Placed): void {
    const { rules, session } = this.play, def = rules?.builds.find((b) => b.id === p.build);
    // a monument of an age is not taken down by one click
    if (p.built && def?.removable && !(this.armed?.id === p.id && Date.now() - this.armed.at < CONFIRM_MS)) {
      this.armed = { id: p.id, at: Date.now() };
      return this.hud.message(`${removalWarning(session!.state, rules!, p)} Clique droit encore pour confirmer.`, "bad");
    }
    this.takeDown(p);
  }

  /**
   * Takes a building back, the player sure of it, as one gesture to undo. A removable monument: what fits nowhere is
   * lost (the player was told), and from the town window (`remote`) the player may be anywhere.
   */
  takeDown(p: Placed, remote = false): void {
    this.armed = null;
    const piece: Piece = { id: p.id, build: p.build, x: p.x, y: p.y, r: p.r, cells: p.cells.map((c) => ({ ...c })) };
    if (this.play.session?.dispatch({ type: "dismantle", id: p.id, ...(remote ? { remote } : {}), lose: true }).some((e) => e.type === "dismantled")) this.history.record({ kind: "taken", pieces: [piece] });
  }

  /** The player places: the rules answer, and the piece placed is given back (null: refused). */
  private place(a: PlaceAction): Piece | null {
    const { session, rules, view } = this.play, before = session?.state.earth, e = session?.dispatch(a).find((x) => x.type === "placed");
    if (e?.type !== "placed") return null;
    const earth = earthBack(before, session!.state.earth);
    const line = afterPlace(this.extending, session!, rules!, view, e.id, (text) => this.hud.message(text, "info"));
    if (line) this.joined.push(line);
    return { id: e.id, build: a.build, x: a.x, y: a.y, r: a.r ?? this.turn, cells: a.cells ?? [], ...(earth ? { earth } : {}) };
  }

  /** The action that places the building in hand where the mouse is. */
  private placing(): PlaceAction | Extract<Action, { type: "moveMonument" }> | null {
    const t = this.tool, { aim, scene, session, rules, laying } = this.play;
    if (t?.kind !== "build" || !aim.point) return null;
    let cells = tilesAround(scene.models, t.model, aim.point);
    // a home or a block of the town slides against the path beside it
    const paths = session?.state.paths, home = this.livedIn(rules, t);
    if (home && paths) {
      const [dx, dy] = laying.snap(cells, (x, y) => !!paths[tileKey(x, y)]);
      cells = cells.map((c) => ({ x: c.x + dx, y: c.y + dy }));
    }
    if (t.move !== undefined) return { type: "moveMonument", id: t.move, x: cells[0].x, y: cells[0].y, r: this.turn, cells };
    return { type: "place", build: t.id, x: cells[0].x, y: cells[0].y, r: this.turnFor(t.model, cells, home), cells };
  }

  private livedIn(rules: Rules | null, t: { id: string; model: string }): boolean {
    return rules?.builds.find((b) => b.id === t.id)?.role === "house" || t.model.startsWith("immeuble");
  }

  /** A home turns its front to the path beside it by itself, as long as the player has not turned it. */
  private turnFor(model: string, cells: Point[], home: boolean): number {
    const { rules, view } = this.play;
    if (!this.turn && rules && this.tool?.kind === "build" && isViaduct(rules, this.tool.id)) return viaductTurn(cells, view);
    const paths = this.play.session?.state.paths;
    if (this.turn || !home || !paths) return this.turn;
    return this.play.laying.facing(cells, (x, y) => !!paths[tileKey(x, y)], model === "immeuble_coin") ?? this.turn;
  }

  /** Homes and street things: a held click dragged along sets them side by side. */
  private layRow(rules: Rules, sr: Series, t: { id: string; model: string }): void {
    const role = rules.builds.find((b) => b.id === t.id)?.role, here = this.placing();
    if (here?.type !== "place" || (role !== "house" && role !== "decor" && !this.row)) return;
    const { models } = this.play.scene, { w, h } = models.size(t.model), from = sr.pieces[sr.pieces.length - 1];
    for (const c of this.play.laying.rowPlaces(from, here, w, h)) {
      const cells = tilesOf(models, t.model, c);
      const piece = this.place({ type: "place", build: t.id, x: c.x, y: c.y, r: this.turnFor(t.model, cells, this.livedIn(rules, t)), cells });
      if (!piece) return; // taken, or nothing left to pay with: the refusal says which
      sr.pieces.push(piece);
      sr.moved = true;
    }
  }

  /** Small things of one tile: each tile between the last one and the mouse gets one. */
  private layLine(sr: Series, t: { id: string }, tile: Point): void {
    if (tile.x === sr.last.x && tile.y === sr.last.y) return;
    for (const c of lineTiles(sr.last, tile).slice(1)) {
      const piece = this.place({ type: "place", build: t.id, x: c.x, y: c.y, r: this.turn, cells: [c] });
      if (piece) sr.pieces.push(piece);
    }
    sr.last = tile;
    sr.moved = true;
  }

  // ---------- each frame ----------

  /** Each frame with a tool in hand: the ghost and why it is refused, or the path being drawn. */
  update(rules: Rules, s: GameSession): void {
    const t = this.tool!, { aim, route, scene } = this.play, { x: mx, y: my } = this.play.pointer, hud = this.hud;
    if (t.kind === "path") return route.update(rules, s, hud, aim.tile, mx, my);
    const sr = this.series;
    if (sr && aim.tile) {
      if (sr.one) this.layLine(sr, t, aim.tile);
      else this.layRow(rules, sr, t);
    }
    const a = this.placing();
    if (!a) {
      scene.draw.ghost(null);
      return hud.tip(null);
    }
    // the rules are asked again when the ghost moves, or the bag or the player's place changes
    const key = JSON.stringify([a, !!sr, s.state.inventory, s.state.placed.length, Math.round((s.state.player?.x ?? 0) * 2), Math.round((s.state.player?.y ?? 0) * 2)]);
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      this.ask(rules, s, a, t);
    }
    const def = rules.builds.find((b) => b.id === t.id)!, q = this.quarter && QUARTERS[this.quarter];
    hud.tip({ name: def.name, gives: this.why || this.note || say(rules, this.beside ? "ui_place_near" : "ui_place_ok"), hint: q ? `${q.name} : ${q.gives}` : "", far: !!this.why, item: null, more: this.tips.showReach(s.state, rules, def, a.cells ?? []) }, mx, my);
  }

  /** Asks the rules whether `a` would be accepted, and shows the ghost with the answer. */
  private ask(rules: Rules, s: GameSession, a: PlaceAction | Extract<Action, { type: "moveMonument" }>, t: { id: string; model: string }): void {
    const { view, scene } = this.play;
    const no = reduce(s.state, a, rules, view).events.find((e) => e.type === "refused");
    // the ground says no: the ghost goes to the nearest free place, and a click builds there (not while a row is dragged)
    this.beside = a.type === "place" && !this.series && no?.type === "refused" && GROUND_REFUSALS.includes(no.reason) ? freeSpot(s.state, rules, a, view) : null;
    // the relief said no and there is a good place beside: say why, and how far it is
    const far = this.beside && no?.type === "refused" && no.reason.startsWith("grade_") ? Math.max(Math.abs(this.beside.x - a.x), Math.abs(this.beside.y - a.y)) : 0;
    this.why = no?.type === "refused" && !this.beside ? no.text : "";
    this.note = far && no?.type === "refused" ? `${no.text} Bonne place à ${far} case${far > 1 ? "s" : ""}.` : "";
    const rocks = this.why ? 0 : rocksUnder(s.state, view, this.beside?.cells ?? a.cells ?? []);
    if (rocks) this.note = `${this.note} ${rocks > 1 ? "Les rochers seront enlevés." : "Le rocher sera enlevé."}`.trim();
    // a page that grades its land: the earth to move under the ghost
    const cells = this.beside?.cells ?? a.cells, plot = !this.why && cells ? view?.plot?.(cells, s.state, a.r) : undefined;
    scene.draw.ghost(t.model, cells, a.r, !this.why, plot && { ...plotEarth(plot), bridges: [], walls: plot.walls });
    // a home shows the quarter it would be in
    const at = rules.builds.find((b) => b.id === t.id)?.houses ? a.cells?.[0] : undefined;
    if (isViaduct(rules, t.id) && cells) {
      const { ends, text } = viaductPlace(s.state, rules, view, cells, a.r);
      this.note = `${this.note} ${text}`.trim();
      scene.draw.squares(ends, GOLD);
    }
    const shore = !!at && !!view.water?.(shoreTiles(at)).length;
    this.quarter = at ? quarterAt(s.state, a.cells!, undefined, shore) : null;
    scene.draw.quarter(this.quarter, at);
  }
}

/// <reference lib="dom" />
/** The building in the middle: in 2D as the 2D game draws it, in 3D, or both side by side, at one of its sizes. */
import { assembleBuilding, assembleLook, layerOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { type LayoutTile, villageLayout } from "@iso-engine/generator/building/villageLayout.ts";
import type { GrowsDef } from "@iso-engine/game/growTypes.ts";
import { exampleOrder, orderSizes, randomOrder } from "@iso-engine/registry/saveBuildings.ts";
import type { SaveList, Standing } from "./saves.ts";
import { buildingSizes } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingView3d } from "../../../../libs/3d/buildingView.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, check, number, segmented, select } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";
import { GrowPlayer, groundOf } from "./growPlay.ts";
import { back, between, type Change, construction, growSteps, type GrowStep, lastUnits, overOf, stepAt, takeOut, withCount } from "./growSteps.ts";

type Mode = "config" | "save" | "try";
type Made = { tiles: LayoutTile[]; text: string; id?: string };

/** Seconds of marks, piles and scaffolding before a growth. */
const WAIT = 0.8;

const pane = (label: string, msg: HTMLElement) => h("div", { class: "st-pane" }, h("span", { class: "st-tag" }, label), msg);

const unitsText = (n: number) => `${n} unit${n > 1 ? "s" : ""}`;

export class StageView {
  private readonly bar = h("div", { class: "st-bar" });
  private readonly msg2d = h("p", { class: "st-msg" });
  private readonly msg3d = h("p", { class: "st-msg" });
  private readonly flat = pane("2D", this.msg2d);
  private readonly solid = pane("3D", this.msg3d);
  private readonly views = h("div", { class: "st-views" }, this.flat, this.solid);
  private readonly view2d: BuildingView2d;
  private view3d: BuildingView3d | null = null;
  private loading = false;
  /** The view chosen by hand (null: the default), while on the config `modeFor`. */
  private mode: Mode | null = null;
  private modeFor = "";
  /** The order tried: the one `drawn`, else a few of each kind as the tiers allow. */
  private drawn: string[] | null = null;
  /** The order tried as it grew, unit by unit. */
  private tried: { key: string; cfg: BuildingConfig; steps: GrowStep[] | null } | null = null;
  /** How many units were just added by hand: their effect plays once drawn. */
  private changed: number | null = null;
  /** Units taken down by hand, as the game does it: their change, played once drawn. */
  private down: Change | null = null;
  /** What the building shown may grow, while an order is tried. */
  private grows: GrowsDef | null = null;
  /** Changes when the view must fit the building again. */
  private fits = 0;
  private readonly player: GrowPlayer;
  private readonly stopBtn = button("Stop", () => this.player.stop(), { title: "Back to the normal picture", disabled: true });
  /** The size of a random order (0: any). */
  private cap = 0;
  private made: Made | null = null;

  constructor(private readonly studio: Studio<BuildingRecipe>, private readonly saves: SaveList) {
    // a click on a cell: its layer's card on the right
    this.view2d = new BuildingView2d(() => studio.images, (tile, at) => {
      if (this.grows) return this.takeAt(at);
      const g = studio.lib.parts.graphs[studio.conf.graph];
      const t = [...g.startTileOptions, ...g.listFaceKey].find((x) => x.name === tile);
      if (t) studio.pick(layerOf(t));
    });
    this.flat.prepend(this.view2d.el);
    this.player = new GrowPlayer(this.view2d, () => studio.images, (now) => {
      this.stopBtn.disabled = !now;
      if (!now) return void (this.msg2d.textContent = this.made?.text ?? "");
      const { units, done } = now.change, all = (this.tried?.steps ?? []).slice(1).filter((s) => s.added.length).length;
      this.msg2d.textContent = now.plan.removal ? `Removing ${unitsText(units)}` : units ? `Building: ${done} of ${all}` : "Building: the start";
    });
  }

  /** The building picked in the save is shown from now on. */
  showStanding(): void {
    this.mode = "save";
  }

  private layout(cfg: BuildingConfig, key: string, make: () => Made): Made {
    const id = `${key}|${JSON.stringify(cfg).length}`;
    if (this.made?.id !== id) this.made = { id, ...make() };
    return this.made;
  }

  /** The building of the save, as it stands. */
  private standing(cfg: BuildingConfig, b: Standing): Made {
    return this.layout(cfg, b.key, () => {
      const normal = normalizeConfig(structuredClone(cfg));
      if ("village" in b) return { tiles: villageLayout(normal, b.village), text: `${b.title}: seed ${b.village.seed}, size ${b.village.size ?? "own"}` };
      const g = b.grown.placed.grow;
      if (!g?.grown.length) return { tiles: [], text: `${b.title}: not grown yet` };
      return { tiles: layoutOf(normal, g.names, g.grown, g.closed), text: `${b.title} as saved: ${b.grown.units} units, ${b.grown.w}×${b.grown.h}` };
    });
  }

  /** A growing building tried with an order of units, each grown on what stands, as in the game. */
  private variant(cfg: BuildingConfig, grows: GrowsDef, seed: number): Made {
    const units = this.order(grows), key = JSON.stringify([this.studio.current, seed, cfg, grows]);
    if (this.tried?.key !== key) this.tried = { key, cfg: normalizeConfig(structuredClone(cfg)), steps: [] };
    const steps = this.tried.steps = growSteps(this.tried.cfg, grows, seed, units, this.tried.steps ?? []);
    if (!steps) return this.made = { tiles: [], text: "This config cannot grow" };
    const placed = steps.slice(1).filter((s) => s.added.length).length, { tiles, answer } = steps.at(-1)!, over = overOf(grows, units);
    return this.made = { tiles, text: `${placed}/${units.length} units found room${over ? `; ${over} beyond what the tiers allow` : ""}${answer.unresolved ? `; ${answer.unresolved} open ends` : ""}` };
  }

  private order(grows: GrowsDef): string[] {
    return this.drawn ??= exampleOrder(grows, 8).units;
  }

  /** Takes units down as the game does: their tiles go, the others stay where they are. False: the building does not hold without them. */
  private takeDown(out: number[], same = false): boolean {
    const t = this.tried, seed = Number(this.studio.prefs.seed ?? 1);
    if (!t?.steps || !this.grows) return false;
    const left = takeOut(t.cfg, this.grows, seed, t.steps, out, same);
    if (!left) return false;
    this.drawn = left.units, t.steps = left.steps, this.down = left.change;
    return true;
  }

  /** A click on a piece of the building tried takes its unit down. */
  private takeAt(at: { x: number; y: number }): void {
    const unit = stepAt(this.tried?.steps ?? [], at);
    if (unit === null) return;
    if (this.takeDown([unit])) this.studio.renderStage();
    else this.msg2d.textContent = "The building does not hold without this unit";
  }

  /** The effect of the units just added, or taken down. */
  private playChanged(): void {
    const { changed: by, down, tried: t } = this;
    this.changed = this.down = null;
    if (!t?.steps || this.studio.prefs.autoGrow === false) return;
    const c = down ?? (by ? between(t.steps, t.steps.length - 1 - by, t.steps.length - 1) : null);
    if (c?.units) this.play([c]);
  }

  private play(changes: Change[], o: { hold?: number } = {}): void {
    this.player.speed = Number(this.studio.prefs.growSpeed ?? 1);
    this.player.play(changes, { seed: Number(this.studio.prefs.seed ?? 1), wait: WAIT, ...o });
  }

  /** The growth effect of the game: the last units at once, their removal, or the whole construction. */
  private playBar(decor: string[]): HTMLElement[] {
    const { studio } = this, steps = this.tried?.steps ?? [], once = String(studio.prefs.growOnce ?? 5), n = Number(once) || Infinity;
    const last = lastUnits(steps, n, decor), count = last ? ` (${unitsText(last.units)})` : "";
    return [
      button(`▶ Play the animation${count}`, () => last && this.play([last]), { class: "primary", title: "The last units grow together, as in the game; more of them when they are too small to see", disabled: !last }),
      button(`Play the removal${count}`, () => last && this.play([back(last)], { hold: 1 }), { title: "The last units are taken down together, then the normal picture comes back", disabled: !last }),
      button("Whole construction", () => this.play(construction(steps, n)), { title: "From the start to the last unit, so many at once", disabled: !steps.length }),
      this.stopBtn,
      h("label", null, "Units at once", segmented([...["1", "3", "5", "10"].map((v) => ({ value: v, label: v })), { value: "0", label: "All" }], once, (v) => (studio.setPrefs({ growOnce: Number(v) }), studio.renderStage()), "Units at once")),
      h("label", null, "Speed", select([{ value: "1", label: "x1" }, { value: "0.5", label: "x0.5" }, { value: "0.25", label: "x0.25" }], String(studio.prefs.growSpeed ?? 1), (v) => (studio.setPrefs({ growSpeed: Number(v) }), this.player.speed = Number(v)))),
      check("Animate each change", studio.prefs.autoGrow !== false, (on) => studio.setPrefs({ autoGrow: on }), "More or fewer units in the counts, or a click on a piece of the building to take it down: the effect plays"),
    ];
  }

  /** A new order, as a player could make it, on a new seed. */
  private random(grows: GrowsDef, decor: string[]): void {
    const seed = Math.floor(Math.random() * 1e6);
    this.drawn = randomOrder(grows, seed, this.cap || undefined, decor), this.fits++;
    this.studio.setPrefs({ seed });
    this.studio.renderStage();
  }

  /** The size of a random order, and how many units of each kind the variant has. */
  private orderBar(grows: GrowsDef, decor: string[]): HTMLElement[] {
    const counts = new Map<string, number>();
    for (const id of this.order(grows)) counts.set(id, (counts.get(id) ?? 0) + 1);
    const sizes = [...orderSizes(grows).map((n) => ({ value: String(n), label: String(n) })), { value: "0", label: "Any" }];
    const edit = (id: string, v: number) => {
      const by = v - (counts.get(id) ?? 0);
      const last = (this.tried?.steps ?? []).flatMap((s, i) => s.kind === id && s.added.length ? [i] : []).slice(by);
      // fewer: the last ones of the kind go, as in the game; the order is grown anew when that cannot be
      if (by < 0 && last.length === -by && this.takeDown(last, by === -1)) this.changed = null;
      else {
        this.drawn = withCount(this.order(grows), id, v);
        this.changed = by > 0 ? by : null;
      }
      // one unit: the view stays where it is
      if (Math.abs(by) > 1) this.fits++;
      this.studio.renderStage();
    };
    return [
      h("label", null, "Max size", segmented(sizes, String(this.cap), (v) => (this.cap = Number(v), this.random(grows, decor)))),
      button("Random", () => this.random(grows, decor), { title: "Draw another order, of this size at most" }),
      ...grows.kinds.map((k) => h("label", null, k.name, number(counts.get(k.id) ?? 0, (v) => edit(k.id, v), { min: 0, max: grows.max }))),
    ];
  }

  render(host: HTMLElement): void {
    const { studio } = this, { prefs, conf, current, lib } = studio;
    this.player.stop();
    if (this.bar.parentElement !== host) host.replaceChildren(this.bar, this.views);
    studio.onImages(() => this.view2d.redraw());
    const show = String(prefs.show ?? "both"), seed = Number(prefs.seed ?? 1);
    const flat = assembleBuilding(current, conf, lib.parts), solid = assembleLook(current, conf, lib.parts);
    const sizes = flat.config ? buildingSizes(flat.config) : [];
    const size = sizes.find((s) => s.name === prefs.size) ?? sizes[Math.floor(sizes.length / 2)];
    const set = (p: Record<string, unknown>) => (studio.setPrefs(p), studio.renderStage());
    const use = this.saves.uses.get(current)?.flatMap((u) => u.by === "build" ? [u] : [])[0], grows = use?.grows;
    const standing = this.saves.standing?.config === current ? this.saves.standing : null;
    if (this.modeFor !== current) {
      // another config: its own order and default view ("In the save" stays on the building picked there)
      if (this.modeFor) this.drawn = null, this.cap = 0;
      if (this.modeFor && !(this.mode === "save" && standing)) this.mode = null;
      this.modeFor = current;
    }
    const modes = [...(grows ? [{ value: "try", label: "Try growth" }] : []), { value: "config", label: "Config" }, ...(standing ? [{ value: "save", label: "In the save" }] : [])];
    const mode = modes.find((m) => m.value === this.mode)?.value ?? modes[0].value;
    const pick = modes.length > 1 ? segmented(modes, mode, (v) => (this.mode = v as Mode, studio.renderStage()), "What is shown") : null;
    const seedField = h("label", { title: "The same seed always gives the same building" }, "Seed", number(seed, (v) => set({ seed: v }), { min: 0 }));
    const another = () => button("Another one", () => set({ seed: Math.floor(Math.random() * 1e6) }), { title: "Grow it again with another seed" });
    this.grows = mode === "try" ? grows ?? null : null;
    if (mode !== "config") {
      const cfg = flat.config;
      const made = !cfg ? { tiles: [], text: flat.problems[0] ?? "nothing to draw" } : mode === "save" ? this.standing(cfg, standing!) : this.variant(cfg, grows!, seed);
      this.made = made;
      if (!cfg) this.tried = null;
      this.bar.replaceChildren(pick!, ...(mode === "try" ? [seedField, another(), ...this.orderBar(grows!, use!.decor), ...this.playBar(use!.decor)] : []));
      this.flat.hidden = false, this.solid.hidden = true;
      this.view2d.showTiles(made.tiles, mode === "try" ? `try|${current}|${seed}|${this.fits}` : "id" in made ? String(made.id).split("|").slice(0, 2).join("|") + made.tiles.length : "", groundOf(made.tiles));
      this.msg2d.textContent = made.text;
      if (mode === "try" && cfg) this.playChanged();
      this.changed = this.down = null;
      return;
    }
    this.bar.replaceChildren(
      ...(pick ? [pick] : []),
      segmented([{ value: "2d", label: "2D" }, { value: "both", label: "Both" }, { value: "3d", label: "3D" }], show, (v) => set({ show: v }), "View"),
      h("label", null, "Size", select(sizes.map((s) => ({ value: s.name, label: `${s.name} (${s.grow} steps)` })), size?.name ?? "", (v) => set({ size: v }))),
      seedField,
      another(),
    );
    this.flat.hidden = show === "3d", this.solid.hidden = show === "2d";
    const at = { seed, grow: size?.grow, key: `${current}|${conf.graph}|${size?.grow}|${seed}` };
    if (show !== "3d") {
      const error = flat.problems[0] ?? this.view2d.show(flat.config, at);
      this.msg2d.textContent = error;
    }
    if (show === "2d") return;
    if (!this.view3d) {
      this.msg3d.textContent = "Loading 3D…";
      if (this.loading) return;
      this.loading = true;
      studio.run(async () => {
        const { BuildingView3d } = await import("../../../../libs/3d/buildingView.ts");
        this.view3d = new BuildingView3d();
        this.solid.prepend(this.view3d.el);
        studio.renderStage();
      });
      return;
    }
    this.msg3d.textContent = solid.problems[0] ?? this.view3d.show(solid.look, flat.config, lib.parts.kits3d, { ...at, envModels: studio.envModels });
  }
}

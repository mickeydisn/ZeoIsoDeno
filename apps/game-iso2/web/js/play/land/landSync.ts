/** The land brought to the state: what paths, canals, paint and buildings make of the ground, and its waterside. */
import type { SceneLight } from "../../../../../../iso-game/protocol/scene.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { GameLand } from "../../../../../../libs/engine/generator/map/land.ts";
import { levelsOf } from "../../../../../../libs/engine/game/growing/growing.ts";
import type { DrawList } from "../../../../../../iso-game/page/drawList.ts";
import { Banks } from "./banks.ts";
import { townSizes } from "./earthThings.ts";
import type { LandEdits } from "./landEdits.ts";
import { canalThings } from "../network/canals.ts";
import { xy } from "../network/geo.ts";
import type { SceneIsoParts } from "../scene/sceneIso.ts";
import { buildingThings } from "../things/stateThings.ts";
import type { Towns } from "../things/townThings.ts";
import type { Villages } from "../things/villages.ts";

export class LandSync {
  villageLights: SceneLight[] = [];
  /** The paint of the ground as last sent. */
  private coats: Record<string, number> = {};
  private paintSeen: GameState["paint"];
  private sitesSeen = -1;
  coatChanges: [number, number, number][] = [];
  /** The canals as last sent. */
  private canals: Record<string, number> = {};
  /** The closed tiles of the grown buildings when their levels were given: another list, another shape. */
  private levelled = new Map<string, unknown>();
  /** Reeds and foam, and what they were last sent for. */
  private banks = new Banks((x, y) => this.parts.land.wetTile(x, y));
  private banksFor = "";

  constructor(private parts: SceneIsoParts, private edits: LandEdits, private list: DrawList, private villages: Villages, private towns: Towns) {}

  private get gradedLand(): GameLand {
    return this.parts.land.land;
  }

  /** Another land is drawn. */
  reset(): void {
    this.villageLights = [];
    this.levelled.clear();
    this.canals = {};
    this.coats = {};
    this.sitesSeen = -1;
    this.coatChanges = [];
    this.banks = new Banks((x, y) => this.parts.land.wetTile(x, y));
    this.banksFor = "";
  }

  sync(s: GameState, rules: Rules, busy: Set<number>): void {
    const { edits } = this;
    // the earth moved under the paths, first: a building stands on the land as it is now
    this.gradedLand.townSize = townSizes(rules);
    const moved = this.gradedLand.sync(s);
    let banks = moved.length > 0;
    const first = !edits.flats.has("earth");
    if (first) {
      const works = [...this.gradedLand.works()].map(([key, w]) => ({ x: xy(key)[0], y: xy(key)[1], level: w.to }));
      edits.firstEarth(works);
      if (works.length) edits.setLevels("earth", works), banks = true;
    } else if (moved.length) edits.moveEarth(moved);
    if (banks) {
      this.list.set("banks", edits.sides.things(this.parts.land, { ...s.banks, ...s.canals }, first ? null : edits.touched));
      edits.touched.clear();
    }
    this.drawVillages(s);
    const sites = this.villages.sites, paint = s.paint;
    if (paint !== this.paintSeen || sites.length !== this.sitesSeen) {
      this.paintSeen = paint, this.sitesSeen = sites.length;
      // the ground of the outposts, under what the player painted: not saved
      const coats: Record<string, number> = Object.assign({}, ...sites.map((v) => v.coats), paint);
      for (const k of new Set([...Object.keys(this.coats), ...Object.keys(coats)])) if (coats[k] !== this.coats[k]) this.coatChanges.push([...xy(k), coats[k] ?? 0]);
      this.coats = coats;
    }
    const canals = s.canals ?? {};
    if (canals !== this.canals) {
      for (const k of Object.keys(this.canals)) if (!(k in canals)) edits.changed.wet.push([...xy(k), false]);
      for (const k of Object.keys(canals)) if (!(k in this.canals)) edits.changed.wet.push([...xy(k), true]);
      this.canals = canals;
      this.list.set("canals", canalThings(canals, (x, y) => this.parts.land.wetTile(x, y)));
    }
    const gone = new Set([...edits.flats.keys()].filter((k) => k.startsWith("bld-")));
    for (const p of s.placed) {
      if (p.part) continue; // on its building's ground
      const owner = `bld-${p.id}`;
      const drawn = gone.delete(owner) && edits.flats.get(owner);
      if (!p.cells.length) continue;
      // the water under a viaduct keeps its own level
      const dry = p.cells.filter((c) => canals[tileKey(c.x, c.y)] === undefined);
      // drawn already, unless it is a monument that was moved
      if (drawn && !(rules.builds.find((b) => b.id === p.build)?.movable && (drawn.length !== dry.length || drawn[0].x !== dry[0]?.x || drawn[0].y !== dry[0]?.y))) continue;
      const grown = p.grow?.grown.length ? p.grow : null;
      if (grown) {
        // a quarter follows the land: each tile its level
        if (drawn && this.levelled.get(owner) === grown.closed) continue;
        this.levelled.set(owner, grown.closed);
        const levels = levelsOf(p);
        edits.setLevels(owner, dry.map(({ x, y }) => ({ x, y, level: levels.get(tileKey(x, y)) ?? grown.level })));
        continue;
      }
      const level = dry.length < p.cells.length ? this.parts.land.groundAt(dry[0].x, dry[0].y) : this.parts.land.middle(p.cells);
      edits.setLevels(owner, dry.map(({ x, y }) => ({ x, y, level })));
    }
    for (const owner of gone) edits.setLevels(owner, []), this.levelled.delete(owner);
    this.list.set("buildings", buildingThings(s, rules, busy));
  }

  /** The villages' buildings, and no plant on their ground. */
  private drawVillages(s: GameState): void {
    const things = this.villages.things(s);
    if (!things) return;
    for (const v of this.villages.sites) for (const k of v.plot) if (!this.edits.hidden.has(k)) this.edits.hide(...xy(k));
    this.parts.view.changeLand({ things });
    this.villageLights = this.villages.lights();
  }

  /** The reeds and foam, again when the view went far or something was built. */
  waterside(s: GameState, middle: Point): void {
    const canals = s.canals ?? {}, cells = new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
    const sizes = [s.paths, s.bridges ?? {}, canals].map((o) => Object.keys(o).length);
    const at = `${Math.round(middle.x / 16)},${Math.round(middle.y / 16)}:${sizes}:${cells.size}:${s.towns?.length ?? 0}`;
    if (at === this.banksFor) return;
    this.banksFor = at;
    const built = (x: number, y: number) => {
      const k = tileKey(x, y);
      return k in s.paths || !!s.bridges?.[k] || cells.has(k) || this.towns.at(x, y) !== null;
    };
    this.list.set("waterside", this.banks.things(middle, canals, built));
  }
}

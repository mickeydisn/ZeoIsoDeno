/** The growing buildings drawn: their tiles, zones, sites to come, the cover of a quarter, the ghost of one in hand. */
import type { SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import type { DrawList } from "../../../../../../iso-game/page/drawList.ts";
import { startGhost } from "../../../../../../iso-game/page/startGhost.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import type { Growings, growOffPage } from "../../../../../../iso-game/page/growings.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { LayoutTile } from "../../../../../../libs/engine/generator/building/villageLayout.ts";
import type { BuildDef, GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import { freeSpot } from "../../../../../../libs/engine/game/people/inside.ts";
import { pathLevels } from "../../../../../../libs/engine/game/people/courts.ts";
import { nextAsk, startAsk } from "../../../../../../libs/engine/game/growing/land.ts";
import { growZones, zoneTiles } from "../../../../../../libs/web/gameUi/pictures/growZones.ts";
import { CHOICE_COLORS, type GrowChoice } from "./growChoice.ts";
import { Covers, type Earth, ghostThings } from "../hand/marks.ts";
import type { QuarterIndex } from "./quarterUnder.ts";
import type { SceneIsoParts } from "../scene/sceneIso.ts";
import type { StationPlace } from "../things/stationPlace.ts";
import type { Walk } from "../people/walk.ts";
import { crystalLamps } from "./crystalLamps.ts";

/** Tiles from the player or the middle of the view where the grounds of the units to come are marked. */
const SITES = 45;

export interface GrowDrawFrom {
  parts: SceneIsoParts;
  list: DrawList;
  growings: Growings;
  growOff: ReturnType<typeof growOffPage>;
  choice: GrowChoice;
  flag: GrowFlag;
  station: StationPlace;
  walk: Walk;
  quarters: QuarterIndex;
  state(): GameState | null;
  rules(): Rules | null;
  zoneOf(): { id: number; kind: string | null } | null;
  /** The quarter, else the building, under the mouse. */
  coverOf(quarters: QuarterIndex): number | null;
  inHand(): BuildDef | undefined;
}

export class GrowDraw {
  /** The starts asked for the ghost, and how to draw the one in hand again. */
  private starts = new Map<string, LayoutTile[] | null>();
  private startWanted: (() => void) | null = null;
  private covers = new Covers();
  private zonesKey = "";
  private siteWait = 0;

  constructor(private from: GrowDrawFrom) {}

  /** The tiles of the growing buildings, frame by frame while new ones come. */
  draw(s: GameState, rules: Rules, dt: number, middle: Point): void {
    const { parts, list, growings, choice } = this.from;
    this.drawZones(s, rules);
    this.drawCover(s, rules, dt);
    growings.levels = (now) => pathLevels(now, parts.land.land.view);
    growings.update(s, dt);
    choice.update();
    const { id } = choice;
    // only what is about to be taken down is coloured, never a block because it is pointed at
    if (id !== null) growings.lit(id, choice.colors());
    else growings.lit(-1, null);
    const freed = choice.freed();
    list.set("freed", freed.length ? [{ kind: "mark", id: "grow-freed", shape: "tiles", tiles: freed, color: CHOICE_COLORS.gone, alpha: 0.3, edge: true, dashed: true }] : []);
    list.set("growflags", this.from.flag.marks(s));
    list.set("monostation", this.from.station.marks(s, rules, parts.land.land.view));
    const things = growings.things();
    if (things) parts.view.changeLand({ things }), this.freePlayer(s);
    list.set("growth", [...growings.sprites(), ...crystalLamps(s, rules, growings.rising())]);
    // each frame: in a scene the new ground comes under the smoke
    const town = growings.town();
    if (town) parts.view.changeLand({ town });
    if ((this.siteWait -= dt) > 0) return;
    // the bars and the marked grounds a few times a second: each change is a picture to draw
    this.siteWait = 0.25;
    list.set("growing", growings.marks(s, rules));
    const near = (p: Point) => [this.from.walk.pos, middle].some((c) => Math.hypot(c.x - p.x, c.y - p.y) < SITES);
    list.set("sites", growings.sites(s, rules, near, (p, done) => {
      const ask = nextAsk(s, rules, parts.land.land.view.growLand?.(s), p);
      if (ask) this.from.growOff(ask, async (a) => a.ok && done(await growings.layout(ask.config, a)));
    }));
  }

  /** A growth closed the player in, or built where they stand: to the nearest free tile. */
  private freePlayer(s: GameState): void {
    const at = { x: Math.floor(this.from.walk.pos.x), y: Math.floor(this.from.walk.pos.y) };
    for (const p of s.placed) {
      const solid = p.grow?.grown.length ? this.from.growings.blocked(p.id) : null;
      if (!solid || !p.cells.some((c) => c.x === at.x && c.y === at.y)) continue;
      const free = freeSpot(at, solid, new Set(p.cells.map((c) => tileKey(c.x, c.y))));
      if (free) this.from.walk.place(free.x + 0.5, free.y + 0.5);
    }
  }

  /** The ground of the building under the mouse, a whole quarter or a single one. */
  private drawCover(s: GameState, rules: Rules, dt: number): void {
    const index = this.from.quarters.update(s, rules), id = this.from.coverOf(index);
    const cells = () => index.cells(id!).length ? index.cells(id!) : s.placed.find((p) => p.id === id)?.cells ?? [];
    const things = this.covers.update(id, index.version, cells, dt, this.from.growings.calm());
    if (things) this.from.list.set("quarter-cover", things);
  }

  /** The harvest zones of the growing building shown (pointed at, or in its window). */
  private drawZones(s: GameState, rules: Rules): void {
    const at = this.from.zoneOf(), zones = at ? growZones(s, rules, at.id, at.kind) : [];
    const key = JSON.stringify(zones);
    if (key === this.zonesKey) return;
    this.zonesKey = key;
    this.from.list.set("growzone", zones.map((z, i): SceneThing => ({ kind: "mark", id: `growzone-${i}`, shape: "tiles", tiles: zoneTiles(z), color: z.color, rim: true, dashed: z.dashed })));
  }

  /** The building in hand, where it would stand. */
  ghost(model: string | null, cells: Point[], r: number, ok: boolean, earth?: Earth): void {
    const { list } = this.from, def = model ? this.from.inHand() : undefined;
    // a growing building: what it will start as there (its court turned to the road), on the tiles it will take
    this.startWanted = def?.grows ? () => {
      const s = this.from.state(), rules = this.from.rules(), start = s && rules && this.startAt(s, rules, def, r, cells);
      const things = start ? startGhost(start, cells, ok) : [];
      list.set("ghost", [...ghostThings(`bld_${model}`, cells, r, ok, earth).filter((t) => t.id !== "ghost"), ...things]);
    } : null;
    if (this.startWanted) return this.startWanted();
    list.set("ghost", model ? ghostThings(`bld_${model}`, cells, r, ok, earth) : []);
  }

  /** The start of a growing building at a place, as the generator makes it; null until its answer is there. */
  private startAt(s: GameState, rules: Rules, def: BuildDef, r: number, cells: Point[]): LayoutTile[] | null {
    const ask = startAsk(s, rules, this.from.parts.land.land.view.growLand?.(s), def.id, r, cells);
    if (!ask) return null;
    const key = JSON.stringify(ask);
    if (this.starts.has(key)) return this.starts.get(key)!;
    this.starts.set(key, null);
    if (this.starts.size > 64) this.starts.delete(this.starts.keys().next().value!);
    this.from.growOff(ask, async (a) => {
      this.starts.set(key, a.ok ? await this.from.growings.layout(ask.config, a) : []);
      // the ghost in hand, if it has not left
      this.startWanted?.();
    });
    return null;
  }
}

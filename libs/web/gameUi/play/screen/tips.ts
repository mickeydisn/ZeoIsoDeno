/// <reference lib="dom" />
/** What the pointer says of the thing under it: a plant, a building, and on the ground what a building reaches. */
import { tilesWithin, zoneAt } from "@iso-engine/game/work/zones.ts";
import { outCapOf } from "@iso-engine/game/goods/workshopStock.ts";
import { bedsOf } from "@iso-engine/game/research/effects.ts";
import { flowsNow } from "../../messages/flowsNow.ts";
import { placesOf, reachOf } from "@iso-engine/game/goods/flows.ts";
import { extractorOf } from "@iso-engine/game/sites/levels.ts";
import { centerOf, newGraphIndex, routeSpan, tileKey } from "@iso-engine/game/roads/graph.ts";
import { gesture } from "@iso-engine/game/work/tools.ts";
import { takesHands } from "@iso-engine/game/work/handHelp.ts";
import { say } from "@iso-engine/game/rules.ts";
import { feteAsked, feteMinutes } from "@iso-engine/game/roads/street.ts";
import { missingInput } from "@iso-engine/game/work/workshops.ts";
import { amount, lacking, peopleLine, siteMemo, stateLine } from "../../build/siteWords.ts";
import type { SiteStatus } from "@iso-engine/game/sites/siteStatus.ts";
import type { BuildDef, GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import type { Tip } from "./hudFace.ts";
import { keyText } from "../../messages/keyTexts.ts";
import { plantName } from "../../messages/names.ts";
import { touches } from "../../paths/routing.ts";
import type { GameSession } from "../../games/session.ts";
import type { HudView, PlayContext } from "../context.ts";
import { isOre } from "../world/plants.ts";
import { harvestRuleFor, nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";

/** What to do on a site not built yet: build it, or search it (a wreck). */
export function siteText(rules: Rules, p: Placed, s?: GameState): string {
  const fete = s && feteAsked(s, rules);
  if (s && fete?.p.id === p.id && fete.have < fete.need) return `Il attend la fête de la ville : ${feteMinutes(s, rules)} min (menu Ville)`;
  const code = rules.builds.find((b) => b.id === p.build)?.salvage ? "ui_wreck" : "ui_site", n = Math.round(p.progress * 100);
  return keyText(code, say(rules, code, { n }), { n });
}

/** The tooltip comes after the pointer rested this long on a thing (seconds). */
const DELAY = 0.4;

export class Tips {
  private dwell = 0;
  private dwellKey = "";
  /** What `showReach` shows now. */
  private reach: { key: string; lines: string[] } = { key: "", lines: [] };

  /** The count of linked buildings kept, and what it was counted on. */
  private kept: { key: string; paths: GameSession["state"]["paths"] | null; ids: number[] } = { key: "", paths: null, ids: [] };
  /** How many times the links were searched (tests). */
  linkRuns = 0;

  /** What is said of the site pointed at, asked again only when it changes. */
  private site = siteMemo();

  constructor(private play: PlayContext) {}

  /** The buildings linked to `p` by the paths: searched again only when a building or a path changed. */
  private linkedTo(s: GameSession["state"], rules: Rules, p: Placed): number[] {
    let built = 0, grown = 0, where = 0;
    for (const q of s.placed) built += q.built ? 1 : 0, grown += q.grow?.grown.length ?? 0, where += q.x * 31 + q.y;
    const key = `${p.id}|${s.placed.length}|${built}|${grown}|${where}|${Object.keys(s.paths).length}`;
    if (key !== this.kept.key || s.paths !== this.kept.paths) {
      // one grid and one search for all of them
      const index = newGraphIndex();
      const ids = s.placed.filter((q) => q.id !== p.id && q.built && (rules.builds.find((b) => b.id === q.build)?.role ?? "other") !== "totem" && routeSpan(s, p.id, q.id, undefined, undefined, index) !== null).map((q) => q.id);
      this.kept = { key, paths: s.paths, ids };
      this.linkRuns++;
    }
    return this.kept.ids;
  }

  /**
   * Shows on the ground what a building reaches (`p`: it stands; else it is in hand over `cells`), and says it: the
   * width of its area, what there is to take in it, the places to work. Looked at again when it moves, or each second.
   */
  showReach(s: GameSession["state"], rules: Rules, def: BuildDef | null, cells: Point[], p: Placed | null = null): string[] {
    if (!def || !cells.length) {
      if (this.reach.key) this.play.scene.draw.zone(null);
      this.reach = { key: "", lines: [] };
      return [];
    }
    const key = `${def.id}|${p?.id ?? ""}|${cells[0].x},${cells[0].y}|${cells.length}|${Math.floor(s.time)}`;
    if (key === this.reach.key) return this.reach.lines;
    const ex = extractorOf(def, p ?? undefined), lines: string[] = [], area: Point[] = [], links: Point[][] = [];
    let marks: Point[] = [];
    if (ex) {
      const mid = centerOf({ x: cells[0].x, y: cells[0].y, cells } as Placed), found = reachOf(s, rules, mid, ex, this.play.view), r = ex.radius;
      area.push(...tilesWithin(mid, r));
      // what is there to take is marked while one looks for a place, not each time a building is pointed at
      if (!p) marks = found.tiles;
      // a part of a growing building: its zone is drawn in its kind's colour (growZones.ts)
      if (p?.part && this.play.scene.draw.kindZones) area.length = 0;
      lines.push(say(rules, "ui_reach", { n: r }), say(rules, "ui_reach_has", { n: found.tiles.length, pieces: found.pieces.toLocaleString("fr-FR"), item: nameOf(rules, ex.item) }));
    } else if (def.planter || def.haul) {
      // the same ground the rules work (zones.ts); a part of a growing building is drawn by growZones.ts
      const at = p ?? { build: def.id, x: cells[0].x, y: cells[0].y, cells } as Placed, zone = zoneAt(s, rules, at);
      if (!(p?.part && this.play.scene.draw.kindZones)) area.push(...tilesWithin(zone!.mid, zone!.radius));
    } else if (p && (def.role === "relay" || def.role === "depot" || def.workshop)) {
      const near = this.linkedTo(s, rules, p);
      // the scene covers the building pointed at by itself
      if (!this.play.scene.draw.lightLinks) links.push(...near.map((id) => s.placed.find((q) => q.id === id)!.cells));
      lines.push(say(rules, "ui_linked", { n: near.length }));
    }
    const places = placesOf(def, p ?? undefined);
    if (places) lines.push(say(rules, "ui_places", { n: p ? s.citizens.filter((z) => z.job === p.id).length : 0, max: places }));
    this.play.scene.draw.zone(area.length || links.length ? { area, marks, links } : null);
    this.reach = { key, lines };
    return lines;
  }

  /** The building under the mouse: its name, what it makes per minute, and why it is stopped. */
  building(p: Placed, rules: Rules, s: GameSession, hud: HudView, dt: number): void {
    const key = `b${p.id}`;
    if (key !== this.dwellKey) {
      this.dwellKey = key;
      this.dwell = 0;
    } else this.dwell += dt;
    const def = rules.builds.find((b) => b.id === p.build)!, more = this.showReach(s.state, rules, def, p.cells, p);
    if (this.dwell < DELAY) return hud.tip(null);
    const site = this.site(s.state, rules, p);
    if (site) return this.siteTip(p, def, rules, s.state, site, hud);
    const f = flowsNow(s.state, rules).buildings.find((b) => b.id === p.id);
    const roadRole = def.role === "home" || def.role === "depot" || def.role === "post" || !!def.workshop;
    const noRoad = p.built && roadRole && !touches(p.cells, (c) => !!s.state.paths[tileKey(c.x, c.y)]);
    const cause = f?.why && p.built ? say(rules, f.why.code, f.why.vars) : noRoad ? say(rules, "ui_no_road") : "";
    let line = "", hint = say(rules, "ui_take_back");
    if (!p.built) {
      line = siteText(rules, p, s.state);
      hint = ""; // a wreck: it is not taken back
    }
    else if (def.role === "post" || def.workshop) {
      const item = def.extractor ? nameOf(rules, def.extractor.item) : def.workshop ? nameOf(rules, def.workshop.out[0]?.id ?? "") : "";
      line = say(rules, "ui_rate", { n: f?.producedPerMin ?? 0, item });
      hint = cause || `${say(rules, "ui_open")} · ${hint}`;
      // nothing to do for it while it lacks its materials or its output is full; with nobody at work the hands alone make it go
      if (takesHands(rules, def, p) && p.store.reduce((n, x) => n + x.n, 0) < outCapOf(s.state, rules, p, def.workshop!) && (p.cycle !== undefined || !missingInput(p, def.workshop!))) hint = cause ? `${cause} Garde appuyé : tu le fais tourner.` : `Garde appuyé : tu aides, ${rules.settings.handHelp!.times} fois plus vite · ${hint}`;
    } else if (def.role === "depot") {
      line = say(rules, "ui_store", { n: p.store.reduce((n, x) => n + x.n, 0), need: def.capacity ?? 0 });
      hint = cause || `${say(rules, "ui_open")} · ${hint}`;
    } else if (def.houses) line = say(rules, "ui_home", { n: s.state.citizens.filter((z) => z.home === p.id).length, need: bedsOf(s.state, rules, p) || def.houses });
    const { x, y } = this.play.pointer;
    hud.tip({ name: def.name, gives: line, hint, far: !!cause, item: null, more }, x, y);
  }

  /** A building site: its name, its state, who comes, and the gesture. */
  private siteTip(p: Placed, def: BuildDef, rules: Rules, s: GameState, st: SiteStatus, hud: HudView): void {
    const fete = st.state === "fete", lack = fete ? [] : lacking(st), people = peopleLine(rules, st);
    const { x, y } = this.play.pointer;
    hud.tip({
      name: def.name,
      gives: fete ? siteText(rules, p, s) : stateLine(rules, st),
      ...(p.first ? { mark: "★ Prioritaire" } : {}),
      ...(lack.length ? { goods: { label: "Il manque :", list: lack.map((g) => ({ id: g.id, text: amount(rules, g) })) } } : {}),
      more: people ? [people] : [],
      hint: "Clic : ouvrir · tiens le clic : bâtir",
      far: false,
      blocked: ["empty", "nobody", "busy", "far", "missing"].includes(st.state),
      item: null,
    }, x, y);
  }

  /** The tooltip of the aimed plant, after the pointer rested on it. */
  plant(dt: number, rules: Rules, s: GameSession, hud: HudView, top: boolean): void {
    const p = this.play.aim.plant;
    const key = p ? `${p.x},${p.y}` : "";
    if (key !== this.dwellKey) {
      this.dwellKey = key;
      this.dwell = 0;
    } else this.dwell += dt;
    if (!p || this.dwell < DELAY || !top) return hud.tip(null);
    const rule = harvestRuleFor(rules, p.sheet, p.label);
    const gives = rule?.gives;
    const tip: Tip = {
      name: plantName(rules, p.sheet, p.label),
      gives: gives
        ? isOre(p.label)
          ? say(rules, "ui_left", { n: Math.max(0, (this.play.scene.land.oreAt(p.x, p.y) ?? gives.n) - (s.state.hits[key] ?? 0)).toLocaleString("fr-FR") })
          : say(rules, "ui_gives", { n: gives.n, item: nameOf(rules, gives.id) }) : say(rules, "ui_nothing"),
      hint: this.play.aim.far ? say(rules, "ui_too_far") : gives ? say(rules, `act_${gives.id}`) : "",
      far: this.play.aim.far,
      item: gives?.id ?? null,
    };
    if (rule?.also && gives) tip.gives += `, ${rule.also.n} ${wordOf(rules, rule.also.id)}`;
    const held = rule && gesture(rule, s.state, rules).item;
    if (held) tip.gives += ` · ${say(rules, "ui_with_tool", { name: nameOf(rules, held) })}`;
    if (tip.hint.startsWith("act_")) tip.hint = say(rules, "act_default");
    const { x, y } = this.play.pointer;
    hud.tip(tip, x, y);
  }
}

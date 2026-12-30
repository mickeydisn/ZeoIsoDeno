/**
 * Setting a built monument elsewhere (`movable` in the rules: the town totem). It is the same building: only its place
 * changes, nothing is paid, given back or counted again. It takes the whole footprint of its model, so a small totem of
 * an older game gets its large square that way.
 */
import { clearGround, siteRefused } from "../land/clearing.ts";
import { firesOf, isFire } from "../people/arrivals.ts";
import { dist, finite, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { footprintOf } from "./footprints.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { giveBack, keepGrade } from "../land/gradeEarth.ts";
import { revealed } from "../land/fog.ts";
import { small } from "../french.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { stow } from "./takeDown.ts";
import type { Action, BuildDef, Citizen, GameState, Placed, Point, Rules } from "../types.ts";
import { spanned, standing } from "../water/viaduct.ts";
import { release } from "../people/leaving.ts";
import { monoTaken } from "../mono/look.ts";

/**
 * What `def` may go near (`def.near`), built, and the name said of it. When that is a fire of the camp, any fire will
 * do; so it is when it was the monument of an age already reached and it was taken down: the town goes on.
 */
export function nearsOf(s: GameState, rules: Rules, def: BuildDef): { name: string; list: Placed[] } {
  const of = def.near?.of, target = of === undefined ? undefined : buildOf(rules, of);
  const lost = !!target?.removable && (target.ageUp ?? Infinity) <= s.age && !s.placed.some((q) => q.built && q.build === of);
  const fire = lost || isFire(target);
  return { name: lost ? "un feu" : target?.name ?? of ?? "", list: s.placed.filter((q) => q.built && (q.build === of || (fire && isFire(buildOf(rules, q.build))))) };
}

export function nearOk(s: GameState, rules: Rules, def: BuildDef, spot: Point): boolean {
  return !def.near || nearsOf(s, rules, def).list.some((q) => Math.hypot(centerOf(q).x - spot.x, centerOf(q).y - spot.y) <= def.near!.radius);
}

/** What the player is told before taking a removable monument down. */
export function removalWarning(s: GameState, rules: Rules, p: Placed): string {
  const lastFire = isFire(buildOf(rules, p.build)) && !firesOf(s, rules).some((q) => q.id !== p.id);
  const lost = stow(s, rules, p).lost.map((x) => `${x.n} × ${small(nameOf(rules, x.id))}`);
  const loss = lost.length ? ` Pas de place pour ${lost.join(", ")} : ce sera perdu.` : "";
  return `Supprimer : ${buildOf(rules, p.build)?.name} ? L'âge et les recherches restent. Ses effets (aura, rite) s'arrêtent tant qu'un nouveau n'est pas debout ; il peut être rebâti.${lastFire ? " Plus aucun feu : personne n'arrivera." : ""}${loss}`;
}

/** Whoever stands on the old place, or is walking to it, goes home and looks for something else. */
function sendOn(c: Ctx, id: number, old: Point[]) {
  const xs = old.map((p) => p.x), ys = old.map((p) => p.y);
  const on = (p: Point) => p.x >= Math.min(...xs) - 0.5 && p.x <= Math.max(...xs) + 0.5 && p.y >= Math.min(...ys) - 0.5 && p.y <= Math.max(...ys) + 0.5;
  const there = (z: Citizen) => z.job === id || z.at === id || on(z.route[z.route.length - 1] ?? z) || ((z.phase === "idle" || z.phase === "home") && on(z));
  for (const z of c.s.citizens) if (z.phase !== "arriving" && there(z)) release(c, z);
}

/**
 * `back`: a move being undone. The old place is given back as it was (its size too, and the earth the move dug), so it
 * need not be near a fire again.
 */
export function moveMonument(c: Ctx, a: Extract<Action, { type: "moveMonument" }>): void {
  const { s, rules } = c;
  const p = s.placed.find((q) => q.id === a.id), def = p && buildOf(rules, p.build);
  if (!p || !def?.movable || !finite(a.x, a.y, a.r) || !a.cells?.length || !a.cells.every((k) => finite(k.x, k.y))) throw new Refusal("unknown");
  if (!p.built) throw new Refusal("under_construction", { n: Math.floor(p.progress * 100) });
  const cells = a.cells.map((k) => ({ x: k.x, y: k.y }));
  const size = footprintOf(def.building);
  if (!a.back && size && (new Set(cells.map((k) => tileKey(k.x, k.y))).size !== size.w * size.h || cells.length !== size.w * size.h)) throw new Refusal("unknown");
  if (s.player && dist(s.player, a) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  const others = s.placed.filter((q) => q !== p);
  if (!cells.every((k) => revealed(s, rules, k.x, k.y))) throw new Refusal("in_fog");
  const taken = new Set(others.flatMap((q) => q.cells.map((k) => tileKey(k.x, k.y))));
  if (cells.some((k) => taken.has(tileKey(k.x, k.y)) || s.paths[tileKey(k.x, k.y)] || monoTaken(s).has(tileKey(k.x, k.y)))) throw new Refusal("ground_taken");
  const blocked = siteRefused(c.view, c.view ? standing(rules, def.id, cells, c.view) : cells);
  if (blocked) throw new Refusal(blocked);
  const plot = c.view?.plot?.(cells, { ...s, placed: others }, a.r);
  if (plot?.refused) throw new Refusal(plot.refused, { gap: plot.gap, allowed: plot.allowed });
  if (!a.back && !nearOk({ ...s, placed: others }, rules, def, centerOf({ ...p, x: a.x, y: a.y, cells }))) {
    throw new Refusal("near_camp", { build: def.name, of: nearsOf({ ...s, placed: others }, rules, def).name, n: def.near!.radius });
  }
  const old = p.cells;
  Object.assign(p, { x: a.x, y: a.y, r: ((Math.round(a.r) % 4) + 4) % 4, cells });
  const over = c.view && spanned(rules, def.id, cells, s, c.view);
  if (over) p.over = over;
  else delete p.over;
  clearGround(s, c.view, cells);
  if (plot) keepGrade(s, plot);
  if (a.back && a.earth?.every(([x, y]) => finite(x, y))) giveBack(s, a.earth);
  sendOn(c, p.id, old);
  c.events.push({ type: "moved", id: p.id, build: p.build });
}

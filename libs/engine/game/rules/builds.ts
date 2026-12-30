/**
 * The builds of a rules file, checked one by one (rules.ts calls checkBuilds before the recipes).
 */
import { BUILD_TAGS, type BuildTag } from "../types/rules.ts";
import type { RulesCtx } from "./context.ts";
import { dwellerDef, seatsDef } from "./context.ts";
import { checkGrows } from "./grows.ts";
import { choiceRule, stageRule } from "./quarters.ts";
import { isObject } from "../../core/json.ts";
import { checkMachines } from "../rulesMachines.ts";
import { type BuildDef, type BuildRole, DECO_KINDS, type DecoKind, type ExtractorDef, type WorkshopDef } from "../types.ts";

const ROLES: readonly BuildRole[] = ["table", "fire", "home", "depot", "post", "totem", "house", "workshop", "relay", "school", "nursery", "decor", "launchpad", "trade", "other"];

/** The builds: their costs, roles and what each one does; a growing build is checked in grows.ts. */
export function checkBuilds(ctx: RulesCtx): void {
  const { r, src, rules, itemIds, buildIds } = ctx;
  // builds (before recipes: a recipe may be made at a build)
  r.list(src.builds, "builds").forEach((e, i) => {
    if (isObject(e) && e.tableOf !== undefined) return; // made by addTableWork
    const w = `builds[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || buildIds.has(id)) return r.bad(w, `build id "${id}" empty or twice`);
    buildIds.add(id);
    const role = (ROLES as readonly string[]).includes(e.role as string) ? e.role as BuildRole : "other";
    if (role !== e.role) r.bad(`${w}.role`, `unknown role ${JSON.stringify(e.role)}`);
    const b: BuildDef = {
      id,
      name: r.str(e.name, `${w}.name`, id),
      building: r.str(e.building, `${w}.building`, id),
      look: r.str(e.look, `${w}.look`, id),
      cost: r.stacks(e.cost ?? [], `${w}.cost`, itemIds),
      role,
      age: Math.floor(r.num(e.age ?? 1, `${w}.age`, 1, 1, 99)),
      seconds: r.num(e.seconds, `${w}.seconds`, 3, 0.1, 600),
    };
    if (e.houses !== undefined) b.houses = Math.floor(r.num(e.houses, `${w}.houses`, 1, 1, 100));
    Object.assign(b, dwellerDef(r, e, w));
    if (e.grows !== undefined) checkGrows(ctx, e, w, b);
    if (e.choice !== undefined) b.choice = choiceRule(r, e.choice, `${w}.choice`);
    if (e.porters !== undefined) b.porters = Math.floor(r.num(e.porters, `${w}.porters`, 1, 1, 100));
    if (e.places !== undefined) b.places = Math.floor(r.num(e.places, `${w}.places`, 1, 1, 20));
    if (e.tags !== undefined) {
      b.tags = r.list(e.tags, `${w}.tags`).filter((t): t is BuildTag => (BUILD_TAGS as readonly unknown[]).includes(t) || (r.bad(`${w}.tags`, `unknown tag ${JSON.stringify(t)}`), false));
    }
    if (e.capacity !== undefined) b.capacity = Math.floor(r.num(e.capacity, `${w}.capacity`, 50, 1, 100000));
    if (e.hidden === true) b.hidden = true;
    if (e.countsAs !== undefined) b.countsAs = r.str(e.countsAs, `${w}.countsAs`);
    if (e.archive !== undefined) b.archive = r.list(e.archive, `${w}.archive`).filter((x): x is string => typeof x === "string" && (itemIds.has(x) || (r.bad(`${w}.archive`, `unknown item ${JSON.stringify(x)}`), false)));
    if (e.storeAge !== undefined) b.storeAge = Math.floor(r.num(e.storeAge, `${w}.storeAge`, 1, 1, 10));
    if (e.max !== undefined) b.max = Math.floor(r.num(e.max, `${w}.max`, 1, 1, 1000));
    if (e.ageUp !== undefined) b.ageUp = Math.floor(r.num(e.ageUp, `${w}.ageUp`, 2, 1, 99));
    if (e.extractor !== undefined) {
      const x = isObject(e.extractor) ? e.extractor : {};
      if (!isObject(e.extractor)) r.bad(`${w}.extractor`, "expected an object");
      const item = r.str(x.item, `${w}.extractor.item`);
      if (!itemIds.has(item)) r.bad(`${w}.extractor.item`, `unknown item "${item}"`);
      const ex: ExtractorDef = {
        item,
        perMin: r.num(x.perMin, `${w}.extractor.perMin`, 6, 0.1, 10000),
        ...(x.regrowPerMin !== undefined ? { regrowPerMin: r.num(x.regrowPerMin, `${w}.extractor.regrowPerMin`, 4, 0.1, 10000) } : {}),
        ...(x.restPerMin !== undefined ? { restPerMin: r.num(x.restPerMin, `${w}.extractor.restPerMin`, 10, 0.1, 10000) } : {}),
        need: Math.floor(r.num(x.need, `${w}.extractor.need`, 1, 0, 1000)),
        radius: r.num(x.radius, `${w}.extractor.radius`, 5, 1, 100),
        ...(x.vein !== undefined ? { vein: r.str(x.vein, `${w}.extractor.vein`) } : {}),
        ...(x.fewCode !== undefined ? { fewCode: r.str(x.fewCode, `${w}.extractor.fewCode`) } : {}),
      };
      b.extractor = ex;
    }
    if (e.planter !== undefined) {
      const x = isObject(e.planter) ? e.planter : {};
      if (!isObject(e.planter)) r.bad(`${w}.planter`, "expected an object");
      const item = r.str(x.item, `${w}.planter.item`);
      if (!itemIds.has(item)) r.bad(`${w}.planter.item`, `unknown item "${item}"`);
      b.planter = {
        item,
        sheet: r.str(x.sheet, `${w}.planter.sheet`),
        label: r.str(x.label, `${w}.planter.label`),
        perMin: r.num(x.perMin, `${w}.planter.perMin`, 3, 0.1, 600),
        radius: r.num(x.radius, `${w}.planter.radius`, 5, 1, 100),
        ...(x.winterStop === true ? { winterStop: true } : {}),
        ...(isObject(x.more) ? { more: { needs: r.str(x.more.needs, `${w}.planter.more.needs`), radius: r.num(x.more.radius, `${w}.planter.more.radius`, 4, 1, 100) } } : {}),
        grow: r.num(x.grow, `${w}.planter.grow`, 180, 1, 1e7),
      };
    }
    if (e.workshop !== undefined) {
      const x = isObject(e.workshop) ? e.workshop : {};
      if (!isObject(e.workshop)) r.bad(`${w}.workshop`, "expected an object");
      const ws: WorkshopDef = {
        in: r.stacks(x.in, `${w}.workshop.in`, itemIds),
        out: r.stacks(x.out, `${w}.workshop.out`, itemIds),
        seconds: r.num(x.seconds, `${w}.workshop.seconds`, 10, 0.1, 3600),
        inCap: Math.floor(r.num(x.inCap, `${w}.workshop.inCap`, 20, 1, 10000)),
        outCap: Math.floor(r.num(x.outCap, `${w}.workshop.outCap`, 20, 1, 10000)),
        ...(x.byCap !== undefined ? { byCap: Math.floor(r.num(x.byCap, `${w}.workshop.byCap`, 8, 1, 10000)) } : {}),
      };
      if (x.aux !== undefined) {
        const a = isObject(x.aux) ? x.aux : {};
        const item = r.str(a.item, `${w}.workshop.aux.item`);
        const saves = r.str(a.saves, `${w}.workshop.aux.saves`);
        if (!itemIds.has(item)) r.bad(`${w}.workshop.aux.item`, `unknown item "${item}"`);
        if (!ws.in.some((i) => i.id === saves)) r.bad(`${w}.workshop.aux.saves`, `"${saves}" is not an input`);
        ws.aux = { item, saves, n: Math.floor(r.num(a.n, `${w}.workshop.aux.n`, 1, 1, 100)) };
      }
      b.workshop = ws;
    }
    if (e.school !== undefined) {
      const x = isObject(e.school) ? e.school : {};
      if (!isObject(e.school)) r.bad(`${w}.school`, "expected an object");
      b.school = {
        seconds: r.num(x.seconds, `${w}.school.seconds`, 3, 0.1, 3600),
        inCap: Math.floor(r.num(x.inCap, `${w}.school.inCap`, 10, 1, 10000)),
      };
    }
    if (e.herd !== undefined) {
      const x = isObject(e.herd) ? e.herd : {};
      if (!isObject(e.herd)) r.bad(`${w}.herd`, "expected an object");
      b.herd = {
        kind: r.str(x.kind, `${w}.herd.kind`),
        name: r.str(x.name, `${w}.herd.name`),
        max: Math.floor(r.num(x.max, `${w}.herd.max`, 6, 2, 40)),
        every: Math.floor(r.num(x.every, `${w}.herd.every`, 0, 0, 1000)),
        buy: r.stacks(x.buy, `${w}.herd.buy`, itemIds),
        radius: r.num(x.radius, `${w}.herd.radius`, 30, 1, 200),
      };
    }
    if (e.haul !== undefined) {
      const x = isObject(e.haul) ? e.haul : {};
      if (!isObject(e.haul)) r.bad(`${w}.haul`, "expected an object");
      b.haul = {
        radius: r.num(x.radius, `${w}.haul.radius`, 12, 1, 100),
        load: r.num(x.load, `${w}.haul.load`, 0.5, 0, 10),
        speed: r.num(x.speed, `${w}.haul.speed`, 0.25, 0, 10),
      };
    }
    if (e.carry !== undefined) {
      const x = isObject(e.carry) ? e.carry : {};
      if (!isObject(e.carry) || role !== "relay") r.bad(`${w}.carry`, "`carry` is an object, of the role \"relay\"");
      b.carry = { speed: r.num(x.speed, `${w}.carry.speed`, 1, 0.1, 20), load: r.num(x.load, `${w}.carry.load`, 1, 0.1, 20) };
    }
    if (e.boost !== undefined) {
      const x = isObject(e.boost) ? e.boost : {};
      if (!isObject(e.boost)) r.bad(`${w}.boost`, "expected an object");
      b.boost = {
        radius: r.num(x.radius, `${w}.boost.radius`, 5, 1, 100),
        bonus: r.num(x.bonus, `${w}.boost.bonus`, 0.5, 0.01, 10),
        ...(Array.isArray(x.only) ? { only: x.only.map(String) } : {}),
      };
    }
    if (Array.isArray(e.stages)) {
      b.stages = e.stages.map((st, i) => {
        const x = isObject(st) ? st : {};
        return { name: r.str(x.name, `${w}.stages[${i}].name`, `${i + 1}`), cost: r.stacks(x.cost ?? [], `${w}.stages[${i}].cost`, itemIds), ...stageRule(r, x, `${w}.stages[${i}]`) };
      });
    }
    if (e.near !== undefined) {
      const x = isObject(e.near) ? e.near : {};
      b.near = { of: r.str(x.of, `${w}.near.of`), radius: r.num(x.radius, `${w}.near.radius`, 12, 1, 200) };
    }
    if (e.signs !== undefined) {
      b.signs = r.list(e.signs, `${w}.signs`).map((n, i) => {
        const x = isObject(n) ? n : {}, at = `${w}.signs[${i}]`;
        return { id: r.str(x.id, `${at}.id`), banner: r.str(x.banner, `${at}.banner`), builds: r.list(x.builds, `${at}.builds`).map((v, k) => r.str(v, `${at}.builds[${k}]`)) };
      });
    }
    if (e.aura !== undefined) {
      const x = isObject(e.aura) ? e.aura : {};
      b.aura = { radius: r.num(x.radius, `${w}.aura.radius`, 12, 1, 200), bonus: r.num(x.bonus, `${w}.aura.bonus`, 0.15, 0.01, 10) };
    }
    if (e.rite !== undefined) {
      const x = isObject(e.rite) ? e.rite : {};
      b.rite = { every: r.num(x.every, `${w}.rite.every`, 120, 5, 3600) };
    }
    if (e.appeal !== undefined) b.appeal = r.num(e.appeal, `${w}.appeal`, 1, 1, 100);
    if (e.light !== undefined) b.light = { radius: r.num(isObject(e.light) ? e.light.radius : undefined, `${w}.light.radius`, 10, 1, 200) };
    if (b.light && isObject(e.light) && e.light.color !== undefined) {
      const color = r.str(e.light.color, `${w}.light.color`);
      if (/^#[0-9a-f]{6}$/i.test(color)) b.light.color = color;
      else r.bad(`${w}.light.color`, "expected #rrggbb");
    }
    if (e.deco !== undefined) {
      if (DECO_KINDS.includes(e.deco as DecoKind)) b.deco = e.deco as DecoKind;
      else r.bad(`${w}.deco`, `one of ${DECO_KINDS.join(", ")}`);
    }
    if (e.needWater !== undefined) b.needWater = e.needWater === true;
    if (e.townHall === true) b.townHall = true;
    if (e.fire === true) b.fire = true;
    if (e.seats !== undefined) b.seats = seatsDef(r, e.seats, `${w}.seats`);
    if (e.movable === true) b.movable = true;
    if (e.removable === true) b.removable = true;
    if (e.salvage !== undefined) b.salvage = r.stacks(e.salvage, `${w}.salvage`, itemIds);
    checkMachines(r, e, w, b, itemIds);
    if (role === "school" && !b.school) r.bad(w, "a school needs `school`");
    if (b.school && role !== "school") r.bad(w, "`school` belongs to the role \"school\"");
    if (role === "home" || role === "house") {
      if (!b.houses) r.bad(w, "a home needs `houses`");
    }
    if (role === "relay" && !b.porters) r.bad(w, "a relay needs `porters`");
    if (role === "workshop" && !b.workshop) r.bad(w, "a workshop needs `workshop`");
    if (b.workshop && role !== "workshop") r.bad(w, "`workshop` belongs to the role \"workshop\"");
    if (role === "depot" && !b.capacity) r.bad(w, "a depot needs `capacity`");
    if (role === "nursery" && !b.planter) r.bad(w, "a nursery needs `planter`");
    if (b.planter && role !== "nursery") r.bad(w, "`planter` belongs to the role \"nursery\"");
    if (role === "post" && !b.extractor) r.bad(w, "a post needs `extractor`");
    rules.builds.push(b);
  });
}

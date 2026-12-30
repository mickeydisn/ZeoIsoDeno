/**
 * `settings.isoGame`: what the ISO game adds to the rules of the land (apps/game-iso2/web/js/play/isoRules.ts puts it in
 * play; the other games and tools never read it). Read after the objectives, so that their conditions can be checked.
 */
import type { RulesCtx } from "./context.ts";
import { isObject } from "../../core/json.ts";
import { checkCondition } from "../rulesChecks.ts";
import { type IsoGameSettings, type IsoQuest, OBJECTIVE_LINES, type ObjectiveLine } from "../types.ts";

export function checkIsoGame(ctx: RulesCtx): void {
  const { r, src, rules, itemIds, recipeIds, buildIds, unlockIds } = ctx;
  const raw = isObject(src.settings) ? src.settings.isoGame : undefined;
  if (raw === undefined) return;
  const where = "settings.isoGame";
  const obj = (v: unknown, w: string): Record<string, unknown> => isObject(v) ? v : (r.bad(w, "expected an object"), {});
  const whole = (v: unknown, w: string, def: number, min: number, max: number) => Math.floor(r.num(v, w, def, min, max));
  const s = obj(raw, where), high = obj(s.highBridge, `${where}.highBridge`), canal = obj(s.canal, `${where}.canal`), viaduct = obj(s.viaduct, `${where}.viaduct`);
  const price = (v: unknown, w: string) => r.stacks(v, w, itemIds);
  const condCtx = { itemIds, recipeIds, buildIds, unlockIds };
  const ids = new Set<string>();
  const quests: IsoQuest[] = [];
  r.list(s.quests, `${where}.quests`).forEach((e, i) => {
    const w = `${where}.quests[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || ids.has(id)) return r.bad(w, `quest id "${id}" empty or twice`);
    const line = e.line as ObjectiveLine;
    if (!OBJECTIVE_LINES.includes(line)) return r.bad(`${w}.line`, `expected ${OBJECTIVE_LINES.join(", ")}`);
    const when = checkCondition(r, e.when, `${w}.when`, condCtx);
    if (!when) return;
    ids.add(id);
    quests.push({
      // the objective it comes after may be absent (rules of fewer ages): the quest is then left out
      after: r.str(e.after, `${w}.after`),
      ...(e.transport === undefined ? {} : { transport: e.transport === true }),
      id, line, text: r.str(e.text, `${w}.text`, id), when,
      ...(e.planet === undefined ? {} : { planet: r.str(e.planet, `${w}.planet`) }),
    });
  });
  rules.settings.isoGame = {
    highBridge: { ...(high.needs === undefined ? {} : { needs: r.str(high.needs, `${where}.highBridge.needs`) }), cost: price(high.cost, `${where}.highBridge.cost`) },
    canal: {
      age: whole(canal.age, `${where}.canal.age`, 1, 1, 99),
      wideAge: whole(canal.wideAge, `${where}.canal.wideAge`, 1, 1, 99),
      cost: price(canal.cost, `${where}.canal.cost`),
      deep: price(canal.deep, `${where}.canal.deep`),
    },
    viaduct: { build: r.str(viaduct.build, `${where}.viaduct.build`), deck: whole(viaduct.deck, `${where}.viaduct.deck`, 1, 1, 100) },
    quests,
  } satisfies IsoGameSettings;
}

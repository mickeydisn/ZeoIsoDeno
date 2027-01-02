/**
 * When a carrier goes (`settings.haul.half`): an output waits for half his load, an input is filled from half empty
 * until full. Without the setting, a load or the whole output, and any room for a batch.
 */
import type { Ctx } from "../ctx.ts";
import { isOff } from "../conf.ts";
import { buildOf } from "../rules/lookup.ts";
import { amountOf } from "../goods/piles.ts";
import { loadOf } from "../goods/carried.ts";
import { outCapOf } from "../goods/workshopStock.ts";
import { tickedBuilds } from "../work/tableWork.ts";
import { missingInput } from "../work/workshops.ts";
import type { Citizen, Placed } from "../types.ts";

/** Makes nothing now (off, limit reached, short of inputs or of people): what it made would wait for ever. */
function idle(c: Ctx, p: Placed): boolean {
  if (isOff(p)) return true;
  if (p.cycle !== undefined) return false;
  if (p.enough || !c.s.citizens.some((z) => z.job === p.id)) return true;
  const def = buildOf(c.rules, p.build)!;
  return (def.tableOf ? tickedBuilds(c.rules, p) : [def]).every((b) => missingInput(p, b.workshop!) !== null);
}

/** The pieces the output of `p` must hold for `cit` to come and take them. `carry`: his load without the setting. */
export function collectFrom(c: Ctx, cit: Citizen, p: Placed, carry: number): number {
  const w = buildOf(c.rules, p.build)!.workshop!;
  if (!c.rules.settings.haul?.half) return isOff(p) ? 1 : Math.min(carry, w.outCap);
  return idle(c, p) ? 1 : Math.min(Math.ceil(loadOf(c, cit) / 2), outCapOf(c.s, c.rules, p, w));
}

/**
 * Is `item` to be brought to `p` now? `batch`: what one batch takes; `cap`: what its input holds; `coming`: what it
 * has plus what is on its way. Under a batch, and for sites, schools and small inputs: always. Else it starts when
 * half empty and goes on until no batch fits (`Placed.filling`, the list is replaced, never changed).
 */
export function wantsFeed(c: Ctx, p: Placed, item: string, batch: number, cap: number, coming: number): boolean {
  if (!c.rules.settings.haul?.half) return true;
  const def = buildOf(c.rules, p.build), half = Math.floor(cap / 2);
  if (def?.grows || def?.school || half <= batch) return true;
  if (cap - amountOf(p.input, item) < batch) return filled(p, item), false;
  const filling = !!p.filling?.includes(item);
  if (coming > half && coming >= batch) return filling;
  if (!filling) p.filling = [...p.filling ?? [], item];
  return true;
}

/** No batch fits any more: the filling of `item` is over. */
export function filled(p: Placed, item: string) {
  if (!p.filling?.includes(item)) return;
  p.filling = p.filling.filter((x) => x !== item);
  if (!p.filling.length) delete p.filling;
}

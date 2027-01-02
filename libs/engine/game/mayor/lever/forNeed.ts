/** What its people lack (know/daily.ts), and the lever that answers each sort of need. */
import type { Need } from "../know/daily.ts";
import { carter, serve } from "./carriers.ts";
import type { Lever } from "./lever.ts";
import { sown } from "./nurseries.ts";

const more: Lever = function* (k, { item, food, bring }) {
  // game that comes back too slowly is not brought faster by more hunters: whatever feeds the city best
  if (k.p.rules.settings.foods?.includes(item!)) yield food!.best().now ?? "la nourriture ne manque pas";
  else yield bring!(item!);
};

const carriers: Lever = function* (k, { trade, fresh }) {
  yield serve(k, trade!, fresh!) ?? "ses porteurs ne suffisent pas";
};

const comfort: Lever = function* (k, { quarter }) {
  yield k.p.quarters.comfort(quarter) ?? "aucun décor ni banc ne trouve de place dans ce quartier";
};

const carted: Lever = function* (k, { quarter, fresh }) {
  yield carter(k, quarter!, fresh!);
};

const shortCut: Lever = function* (_, { cuts }) {
  yield cuts!.next().length ? null : "aucun raccourci assez net";
};

const planted: Lever = function* (k, { item, fresh }) {
  yield (item ? fresh!(sown(k, item)) : null) ?? "aucun terrain ne convient, et rien ne peut l'y faire pousser";
};

/** Settings of the crews (act/crews.ts) and of the next homes (wish/beds.ts). */
const elsewhere: Lever = function* () {
  yield null;
};

export const FOR_NEED: Record<Need["kind"], Lever> = {
  site: more,
  study: more,
  input: more,
  plants: more,
  full: carriers,
  comfort,
  haul: carted,
  detour: shortCut,
  place: planted,
  glut: elsewhere,
  stuffed: elsewhere,
  carriers: elsewhere,
  hunger: elsewhere,
  far: elsewhere,
  move: elsewhere,
  useless: elsewhere,
  idle: elsewhere,
};

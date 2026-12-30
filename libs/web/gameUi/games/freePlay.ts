/**
 * The "Tout débloqué" mode, to try the whole game: the same rules reducer, fed with rules where
 * everything is free and instant, and with its own saves. Pure: no page, so it is tested without a browser.
 * A normal game never goes through this file.
 */
import { add } from "@iso-engine/game/goods/inventory.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import type { GameSession, Store } from "./session.ts";

/** Every key of a free game starts with this: it can never write over a normal one. */
export const FREE_PREFIX = "libre-";

export const freeStore = (store: Store): Store => ({
  getItem: (key) => store.getItem(FREE_PREFIX + key),
  setItem: (key, value) => store.setItem(FREE_PREFIX + key, value),
  removeItem: (key) => store.removeItem(FREE_PREFIX + key),
});

/** A copy of the rules where nothing costs, waits or is locked. */
export function freeRules(base: Rules): Rules {
  const rules = structuredClone(base);
  rules.age = Math.max(rules.age, ...rules.builds.map((b) => b.age));
  rules.objectives = [];
  rules.start = {};
  for (const a of rules.ages) delete a.reveal; // free play: no fog
  rules.settings.placeReach = rules.settings.workReach = 5000;
  for (const b of rules.builds) {
    b.cost = [];
    b.seconds = 0.001;
    delete b.fete; // no feast to wait for
    delete b.max;
    delete b.near;
    for (const stage of b.stages ?? []) stage.cost = [];
  }
  for (const r of rules.recipes) {
    r.in = [];
    r.seconds = 0.001;
  }
  for (const u of rules.unlocks) {
    u.cost = [];
    delete u.effects.fed; // no hunger
    delete u.needsBuilds;
    delete u.needsAny;
    delete u.auto; // milestones are researched like the others
  }
  return rules;
}

/** Every research, by the normal actions (`research` then a tick), in the order the rules allow. */
export function unlockAll(session: GameSession): void {
  for (let pass = 0; pass < session.rules.unlocks.length; pass++) {
    for (const u of session.rules.unlocks) {
      if (session.state.unlocks.includes(u.id)) continue;
      session.dispatch({ type: "research", unlock: u.id });
      session.dispatch({ type: "tick", dt: 0.001 });
    }
    if (session.rules.unlocks.every((u) => session.state.unlocks.includes(u.id))) return;
  }
}

/** Finishes the building sites at once. */
export function finishSites(session: GameSession): void {
  for (const { id } of session.state.placed.filter((p) => !p.built)) {
    const p = session.state.placed.find((x) => x.id === id);
    if (p && !p.built) session.dispatch({ type: "work", id, dt: 1 });
  }
}

/** Puts a full stack of `item` in the bag (a tool is simply owned). False: the bag is full. */
export function giveItem(session: GameSession, item: string): boolean {
  const def = session.rules.items.find((i) => i.id === item);
  if (!def) return false;
  const s = session.state;
  if (def.tool) {
    if (!s.tools.includes(item)) s.tools.push(item);
  } else {
    const r = add(s.inventory, session.rules.items, item, def.stack);
    if (r.left >= def.stack) return false;
    s.inventory = r.inv;
  }
  session.save();
  return true;
}

/** `n` more citizens, living in the first hut (else the first building). False: nothing is built yet. */
export function welcome(session: GameSession, n: number): boolean {
  const s = session.state, built = s.placed.filter((p) => p.built);
  const home = built.find((p) => ["home", "house"].includes(session.rules.builds.find((b) => b.id === p.build)?.role ?? "")) ?? built[0];
  if (!home) return false;
  const names = session.rules.settings.names;
  for (let i = 0; i < n; i++) {
    const at = { x: home.x + (i % 3) - 1, y: home.y + 2 + Math.floor(i / 3) };
    const id = s.nextId++;
    s.citizens.push({ id, name: names[id % names.length], home: home.id, job: null, depot: null, phase: "idle", ...at, carry: null, route: [], leg: 0, timer: 0, why: null });
  }
  session.save();
  return true;
}

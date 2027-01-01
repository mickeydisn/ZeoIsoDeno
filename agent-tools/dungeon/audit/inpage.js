/**
 * In the page of the dungeon games: lays a pickup or a foe beside the player of the running game, then brings it to him.
 * Command: loaded by game.ts after look.js. Output: `window.S`, called by scenes.ts.
 */
// deno-lint-ignore-file
window.S = (() => {
  const view = () => trial.view, at = () => view().at;
  /** A place near the player, lower on the screen so that both are seen. */
  const near = (d = 1.8) => ({ x: at().x + d, y: at().y + d, z: at().z });
  let laid = null;
  const need = (what, of) => { if (!of) throw new Error(`pas de ${what} ici`); return of; };

  const PICKUP = {
    dungeon: (id, p) => { const a = view().herd.arena; const g = { boost: id, ...p, away: -9 }; a.gifts = [g]; if (id === "life") a.hero.life = a.hero.whole / 3; return g; },
    fire: (id, p) => { const b = view().brigade.blaze; const g = { id, ...p, away: 0 }; b.gifts = [g]; return g; },
    feast: (id, p) => { const a = view().carnival.parade; const g = { id, ...p, got: false, since: 0 }; a.gifts = [g]; return g; },
    haul: (id, p) => { const r = view().freight.round; const g = { id, ...p, wait: 0 }; r.finds = [g]; return g; },
    mission: (id, p) => { const w = view().patrol.watch; const g = { id, ...p, got: false }; w.finds = [g]; return g; },
  };
  /** The pickup lies beside him (not yet taken). */
  function lay(game, id) { laid = PICKUP[game](id, near(2.2)); view().dirty = true; return true; }
  /** It is put under his feet: the game takes it by itself. */
  function take() { need("objet posé", laid); const p = at(); laid.x = p.x, laid.y = p.y, laid.z = p.z; view().dirty = true; return true; }

  /** The beast (dungeon) or the keeper (mission) of that name comes beside him. */
  function foe(game, name) {
    const p = near(1.3);
    if (game === "dungeon") {
      const b = need(name, view().herd.arena.beasts.find((b) => b.kind.species === name && !b.shut));
      Object.assign(b, { x: p.x, y: p.y, z: p.z, home: { x: p.x, y: p.y }, wave: false });
    } else {
      const k = need(name, view().patrol.watch.keepers.find((k) => k.guard && k.guard.name === name));
      // (its round is left as it is: the drawn lines are made from it)
      Object.assign(k, { x: p.x, y: p.y, z: p.z, pause: 99 });
    }
    view().dirty = true;
    return true;
  }
  /** The weapon in hand, with a beast before him; `strike`: the blow. */
  function weapon(id) {
    const a = view().herd.arena, b = a.beasts.find((b) => b.role !== "boss" && !b.shut), p = near(1.3);
    a.hero.give(id);
    if (b) Object.assign(b, { x: p.x, y: p.y, z: p.z, home: { x: p.x, y: p.y }, wave: false });
    view().dirty = true;
    return true;
  }
  function strike() { view().herd.arena.swing(Math.PI / 4); view().dirty = true; return true; }
  /** « Les Mauvais Coups »: the card of one power is offered, then taken. */
  function offer(id, name) { const h = view().city.heist; h.choice = [{ id, icon: "star", name, says: "", have: 0 }]; h.events.push("step"); return true; }
  function pick(id) { return view().city.heist.pick(id); }
  /** « Sept âges, une nuit »: a bonus of a building, beside him then under his feet. */
  function night(kind) { const n = horde.night, h = n.hero; laid = { kind, from: -1, level: 2, x: h.x + 2.5, y: h.y + 2.5 }; n.powers.pickups.push(laid); return true; }
  function nightTake() { const h = horde.night.hero; laid.x = h.x, laid.y = h.y; return true; }
  /** « Dernier métro »: a bonus is taken while running. */
  function ride(kind) { metro.run.take({ kind, taken: false }); return true; }

  /** The wind is about to turn (fire), the leaves to fly (mission). */
  function wind(game) {
    if (game === "fire") view().brigade.blaze.wind.next = 4.05;
    else view().patrol.watch.twisting.clock = 0.05;
    return true;
  }

  /** The boss of the dungeon comes near: its bar of life shows. */
  function boss() {
    const b = view().herd.arena.beasts.find((b) => b.role === "boss"), p = near(4);
    if (b) Object.assign(b, { shut: false, x: p.x, y: p.y, z: p.z, home: { x: p.x, y: p.y } });
    view().dirty = true;
    return true;
  }

  return { boss, wind, lay, take, foe, weapon, strike, offer, pick, night, nightTake, ride };
})();

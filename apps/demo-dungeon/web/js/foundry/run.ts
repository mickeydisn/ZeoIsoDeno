/**
 * The life of « La Fonderie »: parcels ride the tracks, win pep on the tricks, are changed by the stations; shops work and
 * orders are served. Nothing waits on a track: what is refused, too fast or run into bursts, what comes to an open end
 * falls, and a way out sends nothing that could not be taken. Pure; `step` is called ten times a second.
 */
import { unmet } from "./needs.ts";
import { MADE, MORE, priceOf, SERVED } from "./money.ts";
import { openOrder } from "./plant.ts";
import { rated } from "./ride.ts";
import { BASE, dropOf, KMH, moved, rolled, SAFE, speedAt } from "./speed.ts";
import { dirAt, isStation, trackOf, uses } from "./track.ts";
import {
  CALM, DROP, FALL, isLoose, MAKE_NAMES, type Parcel, PAINT_NAMES, type Plant, type Rider, STOCK, type Supply, SUPPLY_NAMES, THRILL,
  type Track, type Trick, type Want, type Wrap,
} from "./types.ts";

/** Pep of a bend: by the square of the speed, from `QUICK` on. */
const QUICK = 2.2, PRESS = 0.22;
/** At least so many tiles between two that leave, and tiles of track for each rider. */
const APART = 3, EACH = 5;
/** Room between two riders; seconds a station takes; between two handed out by a way out; most riders on a track. */
const GAP = 0.7, WORK = 0.5, EVERY = 7, MOST = 8, TURN = 0.075;
/** Ways in hold so many; a shop stops when so many of its things wait. */
const HELD = 3, READY = 2;
/** Seconds a wagon that did not get up rolls back and forth before it is taken away; how fast one held up gains its speed again, each second. */
const ROLLS = 4.5, AGAIN = 9;
/** Caught up faster than this, tiles a second, two parcels burst; seconds the last loss is still said. */
const SMASH = 1.5, SAID = 9;
const IN: Record<Wrap, string> = { crate: "en caisse", barrel: "en tonneau", sack: "en sac" };

/** What a door asks, in words; `named`: the French name of a thing. */
export function wants(want: Want, named: (id: string) => string = (id) => id): string {
  const said: string[] = [];
  if (want.clean) said.push("lavé");
  if (want.with) said.push(`assemblé avec ${named(want.with)}`);
  if (want.wrap === null) said.push("déballé");
  else if (want.wrap) said.push(`emballé ${IN[want.wrap]}`);
  if (want.paint !== undefined) said.push(want.paint ? `peint en ${PAINT_NAMES[want.paint]}` : "sans peinture");
  if (want.stamp) said.push("tamponné");
  if (want.ribbon) said.push("avec ruban");
  if (want.pep) said.push(`pep ${want.pep} au moins`);
  return said.join(", ") || "tel quel";
}
/** The first thing wrong with a parcel at a door; "": it goes in. */
export function wrong(parcel: Parcel, want: Want): string {
  if (parcel.item !== want.item) return "Ce n’est pas la bonne chose";
  if (want.clean && parcel.dirty) return "Trop sale : il faut une Laveuse";
  if (want.with && parcel.with !== want.with) return "Il manque la chose à assembler";
  if (parcel.with && !want.with) return "Une chose de trop dessus";
  if (want.wrap === null && parcel.wrap) return "Il faut : déballé";
  if (want.wrap && parcel.wrap !== want.wrap) return `Il faut : emballé ${IN[want.wrap]}`;
  if (want.paint !== undefined && parcel.paint !== want.paint) {
    // (paint only adds: too much of it is taken off by unwrapping)
    const much = (parcel.paint & ~want.paint) !== 0;
    return much ? `Trop de couleur : déballe, puis ${want.paint ? PAINT_NAMES[want.paint] : "sans peinture"}` : `Il faut : peint en ${PAINT_NAMES[want.paint]}`;
  }
  if (want.stamp !== undefined && parcel.stamp !== want.stamp) return want.stamp ? "Il faut un tampon" : "Il ne faut pas de tampon";
  if (want.ribbon !== undefined && parcel.ribbon !== want.ribbon) return want.ribbon ? "Il faut un ruban" : "Il ne faut pas de ruban";
  if (want.pep && parcel.pep < want.pep) return `Trop mou : ${Math.floor(parcel.pep)}/${want.pep}`;
  return "";
}
/** What a rider feels going from piece `k` to the next at this speed: a bend to a side, a slope that changes. */
function feltAt(p: Plant, t: Track, k: number, v: number): number {
  if (v < QUICK || !t.path[k + 1]) return 0;
  const bend = dirAt(p, t, k) === dirAt(p, t, k + 1) ? 0 : t.path[k].arc ? 0.6 : 1;
  return Math.min(9, v * v * PRESS * (bend + 0.3 * Math.abs(dropOf(p, t, k + 1) - dropOf(p, t, k))));
}
/** Seconds a rider has spent in its station; seconds before a waste track takes one again. */
const worked = new WeakMap<Rider, number>();
/** The wrap the door at the end of the track asks of its last pack station. */
function packs(p: Plant, t: Track, k: number): Wrap | undefined {
  if (!t.to || !("port" in t.to) || t.path.some((q, i) => i > k && q.make === "pack")) return undefined;
  const want = p.ports[t.to.port].wants;
  return want && want !== "any" ? want.wrap ?? undefined : undefined;
}
/** The station changes the parcel; "": done. */
function treat(p: Plant, t: Track, k: number, parcel: Parcel): string {
  const q = t.path[k], stock = q.stock ??= [];
  if (q.make === "unwrap") {
    if (!parcel.wrap) return "Déjà déballé";
    const waste = q.waste ??= [];
    if (waste.length >= STOCK) return "Évacue les emballages vides";
    waste.push(parcel.wrap);
    parcel.wrap = undefined, parcel.paint = 0, parcel.stamp = false, parcel.ribbon = false;
    return "";
  }
  if (q.make === "pack") {
    if (parcel.wrap) return "Déballe-le d’abord";
    const need = packs(p, t, k), i = need ? stock.indexOf(need) : 0;
    if (i < 0 || !stock.length) return `Manque : ${need ? SUPPLY_NAMES[need].toLowerCase() : "emballages"}`;
    parcel.wrap = stock.splice(i, 1)[0] as Wrap;
    return "";
  }
  if (q.make === "wash") {
    // (a clean thing goes through, and no water is spent)
    if (!parcel.dirty) return "";
    if (!stock.length) return "Manque : eau";
    stock.shift(), delete parcel.dirty;
    return "";
  }
  if (q.make === "join") {
    const extras = q.extras ??= [];
    if (!extras.length) return "Manque : la chose à assembler";
    if (parcel.with) return "Déjà assemblé";
    if (parcel.dirty) return "Lave-le d’abord";
    parcel.with = extras.shift();
    return "";
  }
  if (parcel.dirty) return "Lave-le d’abord";
  if (!parcel.wrap) return "Emballe-le d’abord";
  if (q.make === "paint") {
    if (!stock.length) return "Manque : peinture";
    const bit = (s: Supply) => s === "red" ? 1 : s === "blue" ? 2 : 4;
    const i = stock.findIndex((s) => !(parcel.paint & bit(s)));
    if (i < 0) return `Déjà peint en ${PAINT_NAMES[parcel.paint]}`;
    parcel.paint = (parcel.paint | bit(stock.splice(i, 1)[0])) as Parcel["paint"], parcel.stamp = false, parcel.ribbon = false;
    return "";
  }
  const key = q.make === "stamp" ? "stamp" : "ribbon";
  if (parcel[key]) return key === "stamp" ? "Déjà tamponné" : "Déjà enrubanné";
  if (!stock.length) return key === "stamp" ? "Manque : encre" : "Manque : ruban";
  stock.shift(), parcel[key] = true;
  return "";
}

const held = new WeakMap<object, number[]>();
/** A thing reaches the great work. */
function deliver(p: Plant, port: number, pep: number): void {
  p.delivered++, p.last.push(p.time);
  const want = p.ports[port].wants;
  if (want && want !== "any") p.earned += priceOf(want, pep);
  p.events.push({ what: "delivered", port });
  const o = p.orders.find((o) => o.goal === port);
  if (!o) return;
  o.got++;
  const last = held.get(o) ?? held.set(o, []).get(o)!;
  last.push(pep);
  if (last.length > 10) last.shift();
  o.pep = last.reduce((a, b) => a + b, 0) / last.length;
  if (o.state === "open" && o.got >= o.wanted) {
    o.state = "done", p.earned += SERVED + MORE * (p.rank + o.n - 1);
    p.events.push({ what: "order", port });
    openOrder(p);
  }
  if (o.state === "done" && o.pep >= o.star) o.wild = true;
}
/** The first of the track is at its end: "" if it went in; else why it is lost. */
function arrive(p: Plant, t: Track, r: Rider): string {
  const to = t.to!;
  if ("track" in to) {
    const s = trackOf(p, to.track), q = s?.path[to.piece], supply = r.parcel.item.slice(1) as Supply;
    // (the side of a `join`: the thing to be tied on waits there)
    if (q?.make === "join" && !r.parcel.item.startsWith("@")) {
      if (r.parcel.dirty) return "Lave-le d’abord";
      const extras = q.extras ??= [];
      if (extras.length >= STOCK) return "La réserve est pleine";
      extras.push(r.parcel.item), t.riders.shift();
      return "";
    }
    if (!s || !q || !uses(q.make, r.parcel.item)) return "Cet atelier n’en veut pas";
    const need = q.make === "pack" ? packs(p, s, to.piece) : undefined;
    if (need && supply !== need) return `Ici il faut : ${SUPPLY_NAMES[need].toLowerCase()}`;
    const stock = q.stock ??= [];
    if (stock.length >= STOCK) return "La réserve est pleine";
    stock.push(supply), t.riders.shift();
    return "";
  }
  const port = p.ports[to.port], m = p.machines[port.m];
  // (a box takes all that comes: what it does with it is the business of its game)
  if (m.kind === "box") {
    (port.queue ??= []).push(t.riders.shift()!.parcel), p.events.push({ what: "enter", port: to.port });
    return "";
  }
  if (port.wants === "any") {
    if (!r.parcel.item.startsWith("@")) return "Ici on ne brûle que les fournitures";
  } else {
    t.lastPep = r.parcel.pep;
    const no = wrong(r.parcel, port.wants!);
    if (no) return no;
    if (m.kind === "shop") {
      if (port.held >= HELD) return "L’atelier est plein";
      port.held++;
    } else deliver(p, to.port, r.parcel.pep);
  }
  // (the thrill of its way is paid too)
  if (port.wants !== "any") p.earned += rated(p, t).pays;
  t.riders.shift();
  p.events.push({ what: "enter", port: to.port });
  return "";
}

/** Whether a way in or out is that of a box: its lines carry more, and nothing is lost at its door. */
const boxed = (p: Plant, port: number): boolean => p.machines[p.ports[port].m].kind === "box";
/** Most riders on a track, and the tiles between two that leave. */
const load = (p: Plant, t: Track): [most: number, apart: number] =>
  "port" in t.from && boxed(p, t.from.port) ? [Math.ceil(t.path.length / 1.5), Math.min(1.5, t.path.length - 1)] : [Math.min(MOST, Math.ceil(t.path.length / EACH)), Math.min(APART, t.path.length - 1)];
/** A thing is lost where it is: it bursts, or it falls; the reason is said for a while. */
function lose(p: Plant, t: Track, i: number, why: string, what: "boom" | "fall" = "boom"): void {
  const [r] = t.riders.splice(i, 1), piece = Math.min(t.path.length - 1, Math.floor(r.at));
  p.events.push({ what, track: t.id, piece, at: r.at });
  if (why) t.lost = { why, piece, until: p.time + SAID };
}
/** The riders of one track move on, the first first. */
function ride(p: Plant, t: Track, dt: number): void {
  const n = t.path.length, supply = t.riders[0]?.parcel.item.startsWith("@");
  const { line, stops } = rated(p, t);
  // (toward a box they queue up, and none bursts)
  const queues = !!t.to && "port" in t.to && boxed(p, t.to.port);
  let stuck = "", at = 0, limit = n;
  const say = (why: string, piece: number) => { if (why && !stuck) stuck = why, at = piece; };
  const fast = (what: string, v: number, most: number) => `Trop vite ${what} : ${Math.round(v * KMH)} km/h, ${Math.round(most * KMH)} au plus. Un Frein avant`;
  for (let i = 0; i < t.riders.length; i++) {
    const r = t.riders[i], k = Math.min(n - 1, Math.floor(r.at)), q = t.path[k];
    if (!stops !== (r.trial === undefined)) { t.riders.splice(i--, 1); continue; }
    if (r.trial) {
      // (it did not get up: it rolls back, and comes to rest)
      r.v = rolled(line, r.at, r.v, dt), r.at = moved(line, r.at, r.v * dt), r.trial += dt;
      if (r.trial > ROLLS) lose(p, t, i--, "");
      continue;
    }
    const station = !supply && r.trial === undefined && r.done !== k && isStation(q.make);
    if (!station && r.done !== k && q.make in THRILL) {
      const trick = q.make as Trick;
      r.parcel.pep = Math.min(100, r.parcel.pep + (r.trick === trick ? THRILL[trick] / 2 : THRILL[trick]));
      r.trick = trick, r.on = k, r.done = k;
      p.events.push({ what: "trick", track: t.id, piece: k, make: trick });
    }
    r.v = Math.min(speedAt(line, r.at), Math.max(0.4, r.v) + AGAIN * dt);
    let to = moved(line, r.at, Math.max(0.25, r.v) * dt);
    if (stops && k >= stops.k && to >= stops.k + (stops.i - line.first[stops.k]) / (line.first[stops.k + 1] - line.first[stops.k])) { r.trial = dt, r.v = 0; continue; }
    // (one that runs into the one before: both burst if it comes fast, else it goes no faster)
    const before = t.riders[i - 1];
    if (before && to > limit) {
      if (r.v - before.v > SMASH && !queues) {
        lose(p, t, i, "Deux colis se sont percutés"), lose(p, t, i - 1, "Deux colis se sont percutés");
        i -= 2, limit = i < 0 ? n : t.riders[i].at - GAP;
        continue;
      }
      to = limit, r.v = Math.min(r.v, before.v);
    }
    if (station) {
      r.v = Math.min(r.v, BASE), to = Math.max(r.at, Math.min(to, k + 0.5));
      if (to >= k + 0.5 - 1e-6) {
        const spent = (worked.get(r) ?? 0) + dt;
        worked.set(r, spent);
        if (spent >= WORK) {
          const no = treat(p, t, k, r.parcel);
          worked.delete(r);
          if (no) { lose(p, t, i--, no); continue; }
          r.done = k, p.events.push({ what: "station", track: t.id, piece: k, make: q.make });
        }
      }
    } else {
      const j = Math.floor(to);
      // (a station just reached: not past its middle)
      if (j > k && j < n && !supply && r.trial === undefined && isStation(t.path[j].make)) to = Math.min(to, j + 0.5);
      if (j > k && j < n) {
        const next = t.path[j], lift = next.make === "elevator", most = lift ? SAFE.elevator : isStation(next.make) && !supply ? SAFE.arrive : 0;
        if (most && r.v > most) {
          r.at = j;
          lose(p, t, i--, fast(lift ? "à l’élévateur" : "dans la machine", r.v, most));
          continue;
        }
        if (!supply) r.parcel.pep = Math.min(100, r.parcel.pep + feltAt(p, t, k, r.v));
        if (next.h < q.h && !(q.make in FALL) && q.make !== "jump") r.parcel.pep = Math.min(100, r.parcel.pep + DROP * (q.h - next.h));
        else if (next.h === q.h && next.make === "belt") r.parcel.pep = Math.max(0, r.parcel.pep - CALM);
      }
    }
    r.at = Math.max(r.at, to);
    limit = r.at - GAP;
  }
  const first = t.riders[0];
  if (stops) say(`Pas assez d’élan : ${Math.round(stops.had * KMH)} km/h, il en faut ${Math.round(stops.need * KMH)}`, stops.k);
  else if (first && first.at >= n - 1e-6) {
    // (nothing there: it falls. Else it goes in, or bursts on the door)
    if (!t.to) lose(p, t, 0, "La voie finit dans le vide", "fall");
    else {
      // (a full box: what comes waits at its door)
      if ("port" in t.to && boxed(p, t.to.port) && (p.ports[t.to.port].queue?.length ?? 0) >= HELD) return void (first.v = 0, t.stuck = "Ça attend : la boîte est pleine", t.stuckAt = n - 1);
      const no = first.v > SAFE.arrive && !("port" in t.to && boxed(p, t.to.port)) ? fast("à l’arrivée", first.v, SAFE.arrive) : arrive(p, t, first);
      if (no) lose(p, t, 0, no);
    }
  }
  if (t.lost && p.time < t.lost.until) say(t.lost.why, t.lost.piece);
  else delete t.lost;
  if (!t.riders.length) say(noRoom(p, t), 0);
  if (stuck && stuck.split(" :")[0] !== t.stuck.split(" :")[0]) p.events.push({ what: "refused", track: t.id, piece: at });
  t.stuck = stuck, t.stuckAt = at;
}

/** Shops: one of each way in, some work, and the thing waits for the way out. */
function work(p: Plant, dt: number): void {
  for (const o of p.orders) {
    if (o.state === "shut") continue;
    for (const m of o.then === undefined ? [o.shop] : [o.shop, o.then]) {
      const shop = p.machines[m];
      if (shop.left > 0) {
        if ((shop.left -= dt) <= 0) {
          shop.left = 0, shop.ready++, shop.made++, p.earned += MADE;
          p.events.push({ what: "made", port: o.ports.find((i) => p.ports[i].m === m && p.ports[i].out) });
        }
        continue;
      }
      if (shop.ready >= READY) continue;
      let all = true, any = false;
      for (const i of o.ports) {
        const q = p.ports[i];
        if (q.m === m && !q.out) any = true, all &&= q.held > 0;
      }
      if (!any || !all) continue;
      for (const i of o.ports) if (p.ports[i].m === m && !p.ports[i].out) p.ports[i].held--;
      shop.left = shop.seconds ?? 3;
    }
  }
}
/** Why nothing may leave on this track now, for it would not be taken; "": it may go. */
function noRoom(p: Plant, t: Track): string {
  const here = t.riders.length, supply = !("port" in t.from) || !!p.ports[t.from.port]?.gives?.item.startsWith("@");
  if (t.to && "port" in t.to) {
    const port = p.ports[t.to.port];
    // (a track that does not give what the door asks: nothing is spent on it)
    const short = port.wants && port.wants !== "any" ? unmet(port.wants, rated(p, t)) : "";
    if (short) return `Rien ne part : ${short.charAt(0).toLowerCase()}${short.slice(1)}`;
    if (p.machines[port.m].kind === "shop" && port.wants !== "any" && port.held + here >= HELD) return "Rien ne part : l’atelier est plein";
  } else if (t.to) {
    const q = trackOf(p, t.to.track)?.path[t.to.piece];
    if (q && ((q.make === "join" && !supply ? q.extras : q.stock)?.length ?? 0) + here >= STOCK) return "Rien ne part : la réserve est pleine";
  }
  if (supply) return "";
  for (let k = 0; k < t.path.length; k++) {
    const q = t.path[k];
    if (!isStation(q.make) || (q.make === "wash" && !("port" in t.from && p.ports[t.from.port].gives?.dirty))) continue;
    // (what the riders not yet past it will take)
    const coming = t.riders.filter((r) => (r.done ?? -1) < k && r.at < k + 1).length;
    if (q.make === "unwrap") {
      if ((q.waste?.length ?? 0) + coming >= STOCK) return "Rien ne part : évacue les emballages vides";
      continue;
    }
    const need = q.make === "pack" ? packs(p, t, k) : undefined;
    const has = q.make === "join" ? q.extras?.length ?? 0 : need ? (q.stock ?? []).filter((s) => s === need).length : q.stock?.length ?? 0;
    if (has <= coming) return q.make === "join" ? "Rien ne part : il manque la chose à assembler" : `Rien ne part : ${MAKE_NAMES[q.make]} est à sec`;
  }
  return "";
}
/** Whether a track may send a thing now: its way is whole, there is room on it, and it would be taken. */
function able(p: Plant, t: Track): boolean {
  const back = t.riders.at(-1), n = t.path.length, [most, apart] = load(p, t);
  return (n > 1 || !!t.to) && !rated(p, t).stops && t.riders.length < most && (!back || back.at >= apart) && !noRoom(p, t);
}
/** Two lines out of one shop take turns: the one that has waited the longest is served first. */
const mayTake = (p: Plant, t: Track, port: number): boolean => !p.tracks.some((o) =>
  o !== t && "port" in o.from && o.from.port >= 0 && p.ports[o.from.port].m === p.ports[port].m && p.ports[o.from.port].wait < p.ports[port].wait && able(p, o));
/** The ways out, and the emptied wraps, hand out the next parcel when there is room. */
function hand(p: Plant, t: Track, dt: number): void {
  const n = t.path.length, back = t.riders.at(-1), [most, apart] = load(p, t), room = t.riders.length < most && (!back || back.at >= apart);
  const { stops } = rated(p, t);
  // (no wagon gets to the end: one alone is sent, for all to see where it stops; nothing is used up)
  if (stops) {
    const gives = "port" in t.from ? p.ports[t.from.port].gives : undefined;
    if (!t.riders.length && (n > 1 || t.to)) t.riders.push({ parcel: gives ? { ...gives } : { item: "@crate", paint: 0, stamp: false, ribbon: false, pep: 0 }, at: 0, v: BASE, trial: 0 });
    return;
  }
  if ((n < 2 && !t.to) || noRoom(p, t)) return;
  const put = (parcel: Parcel) => t.riders.push({ parcel, at: 0, v: BASE });
  if ("port" in t.from) {
    const port = p.ports[t.from.port], m = p.machines[port.m];
    // (out of a box: what it was given, as soon as there is room; nothing leaves on a line that leads nowhere)
    if (m.kind === "box") {
      if (room && t.to && port.queue?.length) put(port.queue.shift()!);
      return;
    }
    port.wait -= dt;
    if (port.wait > 0 || !room || (m.kind === "shop" && (m.ready <= 0 || !mayTake(p, t, t.from.port)))) return;
    if (m.kind === "shop") m.ready--;
    port.wait = EVERY;
    put({ ...port.gives! });
  } else {
    const q = trackOf(p, t.from.track)?.path[t.from.piece];
    if (!q?.waste?.length || t.riders.length >= MOST || (back && back.at < Math.min(1.2, n))) return;
    put({ item: `@${q.waste.shift()}`, paint: 0, stamp: false, ribbon: false, pep: 0 });
  }
}
export function step(p: Plant, dt: number): void {
  for (let left = dt; left > 1e-9; left -= TURN) {
    const one = Math.min(TURN, left);
    p.time += one;
    work(p, one);
    // (nothing ever comes on a loose line)
    for (const t of p.tracks) isLoose(t) ? (t.riders.length = 0, t.stuck = "") : (hand(p, t, one), ride(p, t, one));
  }
  while (p.last.length && p.time - p.last[0] > 60) p.last.shift();
  // (a view that does not look must not make them pile up)
  if (p.events.length > 200) p.events.splice(0, p.events.length - 200);
}

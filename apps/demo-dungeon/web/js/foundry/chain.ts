/**
 * « La Fonderie », an order as the lines one has to lay: each goes from one place to one other (a building, or a machine standing
 * on another line), carries one thing, and passes the machines that change it. Numbered in the order they can be laid. Pure.
 */
import { needsOf } from "./deal.ts";
import { shown } from "./ground.ts";
import { neededFor, type Special } from "./picks.ts";
import { rated } from "./ride.ts";
import { unmet } from "./needs.ts";
import { type State, trackState } from "./status.ts";
import { itemOf } from "./track.ts";
import { type From, isLoose, MAKE_NAMES, type Order, type Parcel, type Plant, type Track, type Want } from "./types.ts";

/** An end of a line. machine: on line number `host`; `track` and `piece` are there once it stands. */
export type End = { kind: "building"; port: number } | /** Nothing: the line begins, or ends, in the open. */ { kind: "open" } | { kind: "machine"; make: Special; host: number; track?: number; piece?: number };
/** A machine a line passes; `feeds`: the numbers of the lines plugged into it. */
export interface Step { make: Special; /** Which of the machines of this make on the line: 0 the first. */ nth: number; placed: boolean; feeds: number[] }
/** The piece of a track the machine of a step stands on; -1: not there. */
const placeOf = (t: Track | undefined, { make, nth }: Pick<Step, "make" | "nth">): number => t?.path.flatMap((q, k) => q.make === make ? [k] : [])[nth] ?? -1;
/** ok, error; todo: to lay, to finish, or waiting for another line; locked: one of its ends does not stand yet. */
export type LinkState = State | "locked";
export interface Link {
  n: number;
  hex: number;
  /** What leaves; undefined: emptied wraps. */
  gives?: Parcel;
  /** What the way in asks for, if it ends at one. */
  wants?: Want;
  from: End;
  to: End;
  steps: Step[];
  /** The way in of the order this line works for; -1: laid besides what is asked. */
  door: number;
  track?: Track;
  state: LinkState;
  why: string;
  /** It cannot carry: not laid, not finished, or not fit for its door. Not the passing troubles of a run. */
  cut: boolean;
  /** What leaves is the product of this earlier order. */
  maker?: number;
  /** That order is cut: nothing comes until it is mended. */
  after?: number;
}
/** A served order whose line no longer carries. */
export interface Cut { order: number; line: number; /** The way in it worked for. */ door: number }
/** The colours of the lines, by number; no red: that is for what is wrong. */
export const LINE_HEX: readonly number[] = [0xff9d2e, 0x43c7ff, 0x6ee08a, 0xff7ab6, 0xffe14a, 0xb794ff, 0x4de0d0, 0xd9b98a, 0x9fb4ff, 0xc5e063];
export const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

/** Where a new track of this line begins; undefined: that place does not stand yet. */
export const startOf = ({ from }: Link): From | undefined =>
  from.kind === "building" ? { port: from.port } : from.kind === "machine" && from.track !== undefined && from.piece !== undefined ? { track: from.track, piece: from.piece } : undefined;
/** What a line with an open end says of itself. */
export const openSays = (t: Track): string => isLoose(t) ? t.to ? "Rien n’arrive" : "Ouvert des 2 côtés" : "Finit dans le vide";
/** The tile of an end. */
export function cellOf(p: Plant, end: End): number | undefined {
  return end.kind === "open" ? undefined : end.kind === "building" ? p.ports[end.port]?.cell : p.tracks.find((t) => t.id === end.track)?.path[end.piece ?? -1]?.cell;
}
export const portsOf = (l: Link): number[] => [l.from, l.to].flatMap((e) => e.kind === "building" ? [e.port] : []);

export function linksOf(p: Plant, o: Order): Link[] {
  const links: Link[] = [], used = new Set<Track>(), burners = o.ports.filter((k) => p.ports[k].wants === "any");
  const leaving = (k: number) => p.tracks.find((t) => "port" in t.from && t.from.port === k);
  const outs = (item: string) => o.ports.filter((k) => p.ports[k].out && p.ports[k].gives?.item === item);
  const add = (l: Omit<Link, "n" | "hex" | "state" | "why" | "cut">): Link => {
    const n = links.length + 1, link: Link = { ...l, n, hex: LINE_HEX[(n - 1) % LINE_HEX.length], state: l.track ? trackState(p, l.track) : "todo", why: "", cut: !l.track?.to || !!rated(p, l.track).stops };
    if (l.track) used.add(l.track);
    links.push(link);
    return link;
  };
  /** A thing or a supply brought to a machine of another line. */
  const feed = (host: Link, step: Step, item: string) => {
    const piece = placeOf(host.track, step), mine = outs(item);
    const ends = (t: Track, what: string) => !!t.to && "track" in t.to && t.to.track === host.track?.id && t.to.piece === piece && itemOf(p, t) === what;
    const track = p.tracks.find((t) => !used.has(t) && ends(t, item)) ?? p.tracks.find((t) => !used.has(t) && !t.to && "port" in t.from && mine.includes(t.from.port)) ??
      // (emptied wraps packed again)
      (step.make === "pack" ? p.tracks.find((t) => ends(t, "@")) : undefined);
    const free = mine.find((k) => !leaving(k)) ?? p.ports.findIndex((q, k) => q.out && q.gives?.item === item && shown(p, k) && !leaving(k));
    const from: End = track && "track" in track.from ? { kind: "machine", make: "unwrap", host: 0, ...track.from } : { kind: "building", port: track && "port" in track.from ? track.from.port : free >= 0 ? free : mine[0] };
    const link = add({ gives: from.kind === "building" ? p.ports[from.port]?.gives : undefined, from, to: { kind: "machine", make: step.make, host: host.n, track: piece < 0 ? undefined : host.track!.id, piece: piece < 0 ? undefined : piece }, steps: [], door: host.door, track });
    step.feeds.push(link.n);
    if (!track && !step.placed) link.state = "locked", link.why = `D’abord ${MAKE_NAMES[step.make]} sur la voie ${host.n}`;
    else if (!track && free < 0) link.state = "locked", link.why = "Toutes les sorties sont prises";
  };
  const empties = (host: Link, step: Step) => {
    const piece = placeOf(host.track, step);
    const track = piece < 0 ? undefined : p.tracks.find((t) => "track" in t.from && t.from.track === host.track!.id && t.from.piece === piece);
    const burner = burners.find((k) => !p.tracks.some((t) => t.to && "port" in t.to && t.to.port === k)) ?? burners[0];
    const to: End = track?.to && "track" in track.to ? { kind: "machine", make: "pack", host: 0, ...track.to } : { kind: "building", port: track?.to && "port" in track.to ? track.to.port : burner };
    if (to.kind === "building" && burners.includes(to.port) && burners.length > 1) burners.splice(burners.indexOf(to.port), 1);
    const link = add({ from: { kind: "machine", make: "unwrap", host: host.n, track: piece < 0 ? undefined : host.track!.id, piece: piece < 0 ? undefined : piece }, to, steps: [], door: host.door, track });
    step.feeds.push(link.n);
    if (!track && !step.placed) link.state = "locked", link.why = `D’abord ${MAKE_NAMES.unwrap} sur la voie ${host.n}`;
  };

  for (const door of o.ports) {
    const { out, wants: want, m } = p.ports[door];
    if (out || !want || want === "any") continue;
    // (a workshop's product, or the store of a raw thing: a second workshop may make the same)
    const all = outs(want.item), made = (k: number) => p.machines[p.ports[k].m].kind === "shop";
    const source = all.find((k) => made(k) === (m !== o.shop)) ?? all[0];
    if (source === undefined) continue;
    const track = leaving(source) ?? p.tracks.find((t) => !isLoose(t) && t.to && "port" in t.to && t.to.port === door);
    const port = track && "port" in track.from ? track.from.port : source, gives = p.ports[port].gives!;
    const steps: Step[] = neededFor(want, gives.wrap).map((make, i, all) => {
      const nth = all.slice(0, i).filter((m) => m === make).length;
      return { make, nth, placed: placeOf(track, { make, nth }) >= 0, feeds: [] };
    });
    const link = add({ gives, wants: want, from: { kind: "building", port }, to: { kind: "building", port: door }, steps, door, track });
    const maker = p.orders.find((x) => x.n < o.n && (x.then ?? x.shop) === p.ports[port].m);
    if (maker) {
      link.maker = maker.n;
      if (maker.state === "done" && linksOf(p, maker).some((l) => l.door >= 0 && l.cut)) link.after = maker.n, link.cut = true;
    }
    const { supplies } = needsOf(want);
    for (const step of steps) {
      if (step.make === "unwrap") empties(link, step);
      else if (step.make === "join") feed(link, step, want.with!);
      else {
        const takes: Partial<Record<Special, string[]>> = { wash: ["water"], pack: [want.wrap ?? ""], paint: ["red", "blue", "yellow"], stamp: ["ink"], ribbon: ["ribbon"] };
        const mine = supplies.filter((s) => takes[step.make]?.includes(s));
        for (const s of step.make === "paint" ? [mine[step.nth]] : mine) feed(link, step, `@${s}`);
      }
    }
    if (!track?.to || rated(p, track).stops) continue;
    link.cut ||= ("port" in track.to && track.to.port !== door) || steps.some((s) => !s.placed);
    const short = "port" in track.to && track.to.port === door ? unmet(want, rated(p, track)) : "";
    link.cut ||= !!short;
    const lacks = steps.filter((s) => !s.placed), waits = steps.flatMap((s) => s.feeds).filter((n) => !links[n - 1].track?.to);
    if ("port" in track.to && track.to.port !== door) link.state = "error", link.why = "Arrive à une autre porte";
    else if (lacks.length) link.state = "error", link.why = `Il manque : ${lacks.map((s) => MAKE_NAMES[s.make]).join(", ")}`;
    else if (short) link.state = "error", link.why = short;
    else if (waits.length) link.state = "todo", link.why = `Attend la voie ${waits.join(", ")}`;
  }
  // (what was laid besides: it must not be lost from sight)
  for (const t of p.tracks) {
    const { from, to } = t;
    if (used.has(t) || !(isLoose(t) || ("port" in from ? o.ports.includes(from.port) : [...used].some((u) => u.id === from.track)))) continue;
    const end = (e: From | undefined, make: Special): End => !e || "port" in e && e.port < 0 ? { kind: "open" } : "port" in e ? { kind: "building", port: e.port } : { kind: "machine", make: (p.tracks.find((x) => x.id === e.track)?.path[e.piece]?.make ?? make) as Special, host: 0, ...e };
    const wants = to && "port" in to ? p.ports[to.port].wants : undefined;
    add({ gives: "port" in from ? p.ports[from.port]?.gives : undefined, wants: wants === "any" ? undefined : wants, from: end(from, "unwrap"), to: end(to, "pack"), steps: [], door: -1, track: t });
  }
  for (const l of links) if (l.after) l.state = l.state === "locked" ? "locked" : "error", l.why = `La commande ${l.after} est coupée`;
  for (const l of links) {
    for (const e of [l.from, l.to]) if (e.kind === "machine" && !e.host) e.host = links.find((x) => x.track && x.track.id === e.track)?.n ?? 0;
    if (l.why) continue;
    l.why = !l.track ? "À créer" : isLoose(l.track) || !l.track.to ? openSays(l.track) : l.state === "ok" ? l.track.stuck || "Marche" : l.track.stuck || "Le wagon n’arrive pas au bout";
  }
  return links;
}

/** The served orders that a line no longer carries for, each with its first such line. */
export const cutsOf = (p: Plant): Cut[] => p.orders.filter((o) => o.state === "done").flatMap((o) => {
  const l = linksOf(p, o).find((l) => l.door >= 0 && l.cut);
  return l ? [{ order: o.n, line: l.n, door: l.door }] : [];
});

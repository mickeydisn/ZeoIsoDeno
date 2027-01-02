/// <reference lib="dom" />
/**
 * « Le Rempart », the panel at the left, in the shapes of « La Fonderie » (foundry/orders.ts): the waves, the things to set
 * down, the lines that feed them, and the next wave at the foot; then the card of a turret or of a machine. On a track, and for
 * the card of a line, the panel is the very one of « La Fonderie » (foundry/panel.ts, tracks.ts).
 */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph } from "../ending.ts";
import { Acts, type Deed, type Node, type Own } from "../foundry/acts.ts";
import type { Cut, Link } from "../foundry/chain.ts";
import { parcelGlyph, sketch, TRACK } from "../foundry/glyphs.ts";
import { againOf, cargo, linePath } from "../foundry/orders.ts";
import { button, Panel, type Sheet, toMachines } from "../foundry/panel.ts";
import type { Pick } from "../foundry/drive.ts";
import { kitsButton } from "../foundry/kitBench.ts";
import { COST } from "../foundry/money.ts";
import { lineGlyph } from "../foundry/picks.ts";
import { trackCard } from "../foundry/tracks.ts";
import { type Make, MAKE_NAMES, PAINT_HEX, type Parcel } from "../foundry/types.ts";
import { GOOD_NAMES } from "../linked/core.ts";
import { type Feed, ORE, parcelOf } from "./field.ts";
import { behind, type Box, BOX_IDS, type BoxId, BOXES, eatsOf, isBox, isWeapon, type Kind, KINDS, LOCKS, MINE, SHAPES, type Siege, thing, TURNS, WEAPON_IDS, type WeaponId, WEAPONS } from "./rules.ts";
import { ARM, type Axis, WALL } from "./walls.ts";

export const SIGN_OF: Record<Kind, string> = { wall: "shield", mine: "pick", join: "join", split: "split", trio: "trio", sort: "sort", arrow: "bow", hammer: "hammer", fire: "flame", lance: "sword", chain: "bolt" };
/** A machine, drawn as those of « La Fonderie »: a rail that forks; of a sorter, each way in the colour of what it takes. */
const signOf = (k: BoxId, size = 26) => {
  const { name, color, outs } = BOXES[k], join = k === "join", way = (d: string, hue = "#e8a92c") => TRACK(d).replace("#e8a92c", hue), [up, down] = k === "sort" ? [PAINT_HEX[1], PAINT_HEX[2]] : [];
  if (join) return sketch(way("M10 12h11") + way("M10 12L3 4") + way("M10 12L3 20") + `<circle cx="11" cy="12" r="4.600" fill="${color}" stroke="#2a2038" stroke-width="1.600"/>`, size, name);
  return sketch(way("M3 12h7") + way("M10 12L20 4", up) + (outs === 3 ? way("M10 12h11") : "") + way("M10 12L20 20", down) + `<circle cx="10" cy="12" r="4.600" fill="${color}" stroke="#2a2038" stroke-width="1.600"/>`, size, name);
};
/** A wall seen from above: its tiles in a row, the one the stones come to in the middle. */
const wallSign = (size: number) => sketch(Array.from({ length: 7 }, (_, i) => i === 3 ? "" : `<rect x="${0.6 + i * 3.3}" y="10" width="3" height="4" fill="${WALL.color}" stroke="#2a2038" stroke-width=".8"/>`).join("") + '<rect x="9" y="9" width="6" height="6" rx="1" fill="#ffc94a" stroke="#2a2038" stroke-width="1.200"/>', size, WALL.name);
const FIRST = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What the wave `n`, once held, brings. */
export function brings(n: number): string {
  const list = [...(n === 1 ? ["une 2e ressource"] : n === 3 ? ["une 2e sortie à la Porte"] : []), ...KINDS.filter((k) => thing(k).wave === n).map((k) => thing(k).name), ...Object.entries(LOCKS).filter(([, w]) => w === n + 1).map(([m]) => MAKE_NAMES[m as Make])];
  return FIRST(list.join(", "));
}

/** What may be set at the end of a line. */
export type Placed = Exclude<Kind, "mine">;
/** What may be in hand, to be set on the map; `line`: a bit of line. */
export type Tool = Kind | "line";

/** The acts of « La Fonderie », on the lines of this game. */
export class Lines extends Acts {
  siege!: Siege;
  /** The card of what stands on a tile. */
  look!: (cell: number) => void;
  protected override linesOf(): Link[] {
    return this.siege.links();
  }
  override cuts(): Cut[] {
    return [];
  }
  protected override praise(): string {
    return "Relié ! Les ressources arrivent";
  }

  // ---- the things set down at the end of the line one is on: it is their way in
  declare armed: Placed | undefined;
  /** Where the thing in hand, or another, would stand. */
  endHere(kind = this.armed): { cell: number; axis: Axis } | string {
    const { drive } = this;
    return kind && drive.track ? this.siege.atEnd(kind, drive.track, drive.at, drive.facing!) : "Va d’abord sur une voie";
  }
  override machines(): Own[] {
    return [...BOX_IDS, ...WEAPON_IDS, "wall" as const].map((id) => {
      const of = thing(id), got = this.endHere(id), ways = isBox(id) ? id === "join" ? " · 2 voies en 1" : ` · ${BOXES[id].outs} sorties` : "";
      return { id, name: of.name + ways, sign: isBox(id) ? signOf(id) : h("span", { class: "fglyph", style: { color: of.color } }, glyph(SIGN_OF[id])), cost: of.cost, no: typeof got === "string" ? got : "", ...(of.wave > this.siege.level ? { shut: `vague ${of.wave}` } : {}), press: () => this.arm(id) };
    });
  }
  arm(id: Placed): void {
    this.armed = id, toMachines();
    const got = this.endHere(), { name, says } = thing(id);
    this.page.say(typeof got === "string" ? got : `${name} : ${says}. « Construire » le pose au bout`, 5000);
    this.page.changed("moved");
  }
  override pick(pick: Pick, says: string): void {
    this.armed = undefined, super.pick(pick, says);
  }
  override main(): Deed {
    const { armed, drive } = this;
    if (!armed || !drive.track) return super.main();
    return { label: "Poser", off: typeof this.endHere() === "string", gold: thing(armed).cost, press: () => (this.ends(armed), false) };
  }
  /** It stands, the line goes into it; of a machine, one goes on from its first free way out. */
  private ends(kind: Placed): void {
    const { siege, drive } = this, box = siege.ends(kind, drive.track!, drive.at, drive.facing!);
    if (typeof box === "string") return this.page.say(box);
    this.armed = undefined, drive.leave();
    const out = isBox(kind) ? siege.outs(box).find((k) => !siege.outOf(k)) : undefined;
    if (out === undefined || drive.start({ port: out })) this.look(box.cell);
    else this.turnTo(drive.track!);
    this.page.say(out === undefined ? `${thing(kind).name} : posé au bout de la voie` : `${thing(kind).name} posé ! Continue par cette sortie, ou laisse-la`, 5000);
    this.page.changed("built");
  }
  /** A line is brought to a way in: begun at the nearest way out that is free. */
  reach(door: number): void {
    const from = this.siege.nearest(door);
    if (from === undefined) return this.page.say("Aucune sortie libre. Pose un Partage sur une voie, ou une Mine", 5000);
    this.clear(), this.drive.start({ port: from }), this.turnTo(this.drive.track!);
    this.page.say("Mène cette voie jusqu’à l’entrée, ou ailleurs", 4000), this.page.changed("built");
  }
  protected override open(l: Link): void {
    if (!l.track && l.from.kind === "open") return this.reach(l.door);
    super.open(l);
  }
  override ports(): readonly number[] {
    return this.p.ports.flatMap((q, k) => this.p.portAt.get(q.cell) === k ? [k] : []);
  }
  override goods(port: number): readonly Parcel[] {
    return this.siege.carries(port).map((g) => parcelOf(this.siege.field.goods[g].good, g));
  }
  override nodeOf(port: number, links: readonly Link[]): Node | undefined {
    const box = this.siege.boxes.find((b) => !b.gone && b.ports.includes(port));
    if (!box || box.kind === "mine") return undefined;
    const sign = isBox(box.kind) ? signOf(box.kind, 20) : h("span", { class: "fglyph rnode" }, glyph(SIGN_OF[box.kind]));
    return { sign, name: thing(box.kind).name, line: links.find((l) => l.to.kind === "building" && l.to.port === this.siege.doorOf(box))?.n, open: () => (this.leave(), this.look(box.cell)) };
  }
}

export interface Hands {
  tool: Tool | undefined;
  pickMine(): void;
  /** A wall longer or shorter. */
  resize(box: Box, by: 1 | -1): void;
  /** A mine that fell, built again. */
  rebuild(box: Box): void;
  /** The way of the wall in hand. */
  axis: Axis;
  pickWall(axis: Axis): void;
  /** Which way a wall goes on the screen, radians. */
  slant(axis: Axis): number;
  /** The tile of the thing whose card is open. */
  looked: number | undefined;
  pick(k: WeaponId | BoxId | "line"): void;
  /** The card shut. */
  shut(): void;
  /** Lays, or shows, the line of a way in of it. */
  into(box: Box, i: number): void;
  /** Lays, or shows, the line that feeds it. */
  feed(box: Box): void;
  /** Begins, or shows, the line of a way out of a machine. */
  out(box: Box, i: number): void;
  /** Which way a side of the ground goes on the screen, radians. */
  angle(side: number): number;
  rotate(box: Box): void;
  remove(box: Box): void;
  /** A machine: which of its sides are open. */
  shape(box: Box, open: readonly boolean[]): void;
  /** A sorter: the other resource goes straight on. */
  swap(box: Box): void;
  /** The wave is called: the count begins; called again, it stops. */
  ready(): void;
  /** The count is running. */
  counting: boolean;
  /** The camera goes to the whole of it. */
  see(): void;
  dressed(): void;
}
const sign = (l: Link, here: boolean) => here ? againOf(l) : l.state === "ok" ? "✓" : l.state === "error" ? "!" : l.track ? "…" : "+";
const write = (el: Element, says: string) => el.textContent !== says && (el.textContent = says);

export class Board {
  private readonly own = h("aside", { class: "fpanel rpanel" });
  private readonly rails: Panel;
  private key = "";
  private kind = "";
  private live: (() => void) | undefined;
  private beat = 0;
  constructor(private s: Siege, private acts: Acts, private on: Hands) {
    this.rails = new Panel(acts, () => on.see(), () => on.dressed()), this.rails.el.hidden = true;
  }
  /** Both panels; only one is shown. */
  get parts(): HTMLElement[] { return [this.own, this.rails.el]; }
  get el(): HTMLElement { return this.acts.drive.track ? this.rails.el : this.own; }
  /** True if what is shown was built again. */
  show(version: number): boolean {
    const { acts, s, on } = this, riding = !!acts.drive.track, was = this.own.hidden;
    this.own.hidden = riding, this.rails.el.hidden = !riding;
    if (riding) return this.key = "", this.rails.show(version) || !was;
    const card = acts.card(), box = on.looked === undefined ? undefined : s.boxAt(on.looked);
    const kind = box ? `thing ${box.m}` : card ? `card ${card.track.id}` : "waves";
    const key = [version, kind, s.held, s.running, s.level, on.counting].join();
    if (key === this.key) return ++this.beat % 10 || this.live?.(), false;
    const scrolled = kind === this.kind ? this.own.querySelector(".fbody")?.scrollTop ?? 0 : 0;
    this.key = key, this.kind = kind;
    const sheet = box ? this.thing(box) : card ? trackCard(acts, card.track, card.at, () => on.dressed(), false) : this.waves(), body = h("div", { class: "fbody" }, ...sheet.nodes);
    this.live = sheet.live, this.own.dataset.on = kind.split(" ")[0];
    this.own.replaceChildren(...(sheet.head ?? []), body, ...(sheet.foot ? [h("div", { class: "ffoot" }, ...sheet.foot)] : []));
    body.scrollTop = scrolled;
    return true;
  }
  private good(i: Feed, size: number): HTMLElement {
    const parcel = parcelOf(this.s.field.goods[i].good, i);
    return parcelGlyph(parcel, this.acts.items()[parcel.item]?.icon, size);
  }
  private nameOf(i: Feed): string { const { good } = this.s.field.goods[i]; return GOOD_NAMES[good] ?? good; }

  /** The waves, what one may set down, the lines, and the next wave at the foot. */
  private waves(): Sheet {
    const { acts, s, on } = this;
    const picks = s.waves.map((w, i) => {
      const n = i + 1, now = i === s.held, done = i < s.held, more = brings(n);
      return h("button", { type: "button", class: `fpick${now ? " on" : ""}${!now && !done ? " shut" : ""}`, onclick: () => acts.say(done ? `Vague ${n} gagnée` : `Vague ${n} : ${w.foes.length} monstres, ${w.mines} mine${w.mines > 1 ? "s" : ""} à faire sortir${more ? `. Elle débloque : ${more}` : ". Le gisement est à toi"}`, 6000), attrs: { "aria-label": `Vague ${n}` } }, h("b", {}, String(n)), h("i", {}, done ? "★" : now ? "☆" : "🔒"));
    });
    const tools = WEAPON_IDS.map((k) => {
      const of = thing(k), shut = of.wave > s.level;
      const b = h("button", { type: "button", onclick: () => shut ? acts.say(`${of.name} : gagne la vague ${of.wave}`, 3000) : on.pick(k), title: of.name, attrs: { "aria-label": shut ? `${of.name}, avec la vague ${of.wave}` : `${of.name}, ${of.cost} or`, "aria-pressed": String(on.tool === k) } },
        h("span", { class: "fglyph", style: shut ? {} : { color: of.color } }, glyph(shut ? "lock" : SIGN_OF[k])), h("span", {}, of.name), shut ? h("small", {}, `vague ${of.wave}`) : h("small", { class: "fcoin" }, String(of.cost)));
      return { b, live: () => { b.className = `${on.tool === k ? "on" : ""}${shut || s.gold < of.cost ? " off" : ""}`; } };
    });
    // (the machines of the belts, and a bit of line: set anywhere, joined when one likes)
    const sets = [...BOX_IDS, "line" as const].map((k) => {
      const of = k === "line" ? { name: "Bout de voie", cost: COST.belt, wave: 0 } : BOXES[k], shut = of.wave > s.level;
      const b = h("button", { type: "button", onclick: () => shut ? acts.say(`${of.name} : gagne la vague ${of.wave}`, 3000) : on.pick(k), title: of.name, attrs: { "aria-label": shut ? `${of.name}, avec la vague ${of.wave}` : `${of.name}, ${of.cost} or`, "aria-pressed": String(on.tool === k) } },
        shut ? h("span", { class: "fglyph" }, glyph("lock")) : k === "line" ? lineGlyph("ahead", 24) : signOf(k, 24), h("span", {}, of.name), shut ? h("small", {}, `vague ${of.wave}`) : h("small", { class: "fcoin" }, String(of.cost)));
      return { b, live: () => { b.className = `${on.tool === k ? "on" : ""}${shut || s.gold < of.cost ? " off" : ""}`; } };
    });
    // (the walls are no weapons: a row of their own, each drawn the way it will stand)
    const shutWall = WALL.wave > s.level, walls = ([0, 1, 2, 3] as Axis[]).map((axis) => {
      const mark = h("span", { class: "rwall" }, wallSign(38));
      const b = h("button", { type: "button", onclick: () => on.pickWall(axis), title: WALL.name, attrs: { "aria-label": `Mur, sens ${axis + 1} sur 4, ${WALL.cost} or`, "aria-pressed": String(on.tool === "wall" && on.axis === axis) } }, mark);
      return { b, live: () => { mark.style.transform = `rotate(${on.slant(axis).toFixed(2)}rad)`, b.className = `${on.tool === "wall" && on.axis === axis ? "on" : ""}${s.gold < WALL.cost ? " off" : ""}`; } };
    });
    const dig = h("button", { type: "button", onclick: () => on.pickMine(), title: MINE.name, attrs: { "aria-label": `Mine, ${MINE.cost} or`, "aria-pressed": String(on.tool === "mine") } }, h("span", { class: "fglyph", style: { color: MINE.color } }, glyph(SIGN_OF.mine)), h("span", {}, MINE.name), h("small", { class: "fcoin" }, String(MINE.cost)));
    const goal = h("p", { class: "fstate" }), ores = s.field.goods.slice(ORE).map((_, i) => ORE + i as Feed);
    const links = acts.links(), laid = links.filter((l) => l.track).length, rows = links.map((l) => {
      const says = h("small"), mark = h("i"), box = s.ownerOf(l);
      const el = h("button", { type: "button", class: "fline", onclick: () => { const now = acts.links()[l.n - 1]; if (now) acts.choice(now); } }, linePath(acts, l, links), h("span", { class: "fnote" }, says, mark));
      return { el, says, mark, name: box ? thing(box.kind).name : cargo(acts, l) };
    });
    const call = button([h("span")], () => on.ready(), "fbig go"), two = (s.mixed ? [0, 1] : [0]) as (0 | 1)[];
    const live = () => {
      acts.links().forEach((l, i) => {
        const r = rows[i], here = l.n === acts.focus;
        if (!r) return;
        const look = `fline ${l.state}${here ? " here" : ""}`;
        write(r.says, `${r.name} · ${l.why}`), write(r.mark, sign(l, here));
        if (r.el.className !== look) r.el.className = look;
      });
      for (const t of [...tools, ...sets, ...walls]) t.live();
      dig.className = `${on.tool === "mine" ? "on" : ""}${s.gold < MINE.cost || s.mines.length >= s.field.patches.length ? " off" : ""}`;
      const next = s.wave, short = !!next && s.shipping < next.mines;
      write(goal, !next ? `${s.rate} sacs par minute` : s.running && s.owed ? `Encore ${s.owed} sacs à sortir · ${s.rate} par minute` : `${s.shipping}/${next.mines} mine${next.mines > 1 ? "s" : ""} reliée${next.mines > 1 ? "s" : ""} à la Sortie · ${s.rate} sacs par minute`);
      goal.className = `fstate ${short ? "error" : "ok"}`;
      call.disabled = s.running || !next || on.counting, call.classList.toggle("off", call.disabled);
      write(call.firstElementChild!, on.counting ? `Vague ${s.held + 1} : elle arrive` : s.running ? `Vague ${s.held + 1} : tiens bon` : next ? short ? `Relie ${next.mines} mine${next.mines > 1 ? "s" : ""} à la Sortie` : s.awaits ? "Les munitions arrivent…" : `Prendre la vague ${s.held + 1}` : "Le gisement est à toi");
    };
    live();
    return {
      live,
      head: [h("div", { class: "fpicks" }, ...picks)],
      nodes: [h("h4", { class: "fgoal" }, "Mines : sors leur minerai"), h("div", { class: "rtools" }, dig, h("div", { class: "rores" }, ...ores.map((i) => h("p", { class: "rgood" }, this.good(i, 24), h("span", {}, this.nameOf(i)))))), goal,
        h("h4", { class: "fgoal" }, "Tourelles : elles tirent"), h("div", { class: "rtools" }, ...tools.map((t) => t.b)),
        h("h4", { class: "fgoal rstone" }, "Murs : ils bloquent", shutWall ? null : h("small", { class: "fcoin" }, String(WALL.cost))),
        shutWall ? h("p", { class: "rshut" }, glyph("lock"), `Gagne la vague ${WALL.wave}`) : h("div", { class: "rwalls" }, ...walls.map((w) => w.b)),
        h("h4", { class: "fgoal" }, "Machines et voies"), h("div", { class: "rtools" }, ...sets.map((t) => t.b)),
        ...(laid ? [h("h4", { class: "fgoal" }, `Tes voies · ${laid}`), ...rows.slice(0, laid).map((r) => r.el)] : []),
        ...(rows.length > laid ? [h("h4", { class: "fgoal" }, `Sans voie · ${rows.length - laid}`), ...rows.slice(laid).map((r) => r.el)] : []),
        h("h4", { class: "fgoal" }, "La Porte donne, sans fin"), ...two.map((i) => h("p", { class: "rgood" }, this.good(i, 24), h("span", {}, this.nameOf(i)))),
        ...(shutWall ? [] : [h("h4", { class: "fgoal rstone" }, "La Carrière donne, sans fin"), h("p", { class: "rgood" }, this.good(2, 24), h("span", {}, this.nameOf(2)))])],
      foot: [kitsButton(acts.kits), call],
    };
  }

  /** The sides a machine may have open, one button each, drawn as it lies on the screen: green what comes, red what leaves. */
  private shapes(box: Box): HTMLElement[] {
    const { s, on } = this, all = SHAPES[box.kind as BoxId], join = box.kind === "join", side = ["tout droit", "droite", "gauche"];
    if (!all) return [];
    return [h("h4", {}, join ? "Ses entrées" : "Ses sorties"), h("div", { class: "fsets rshapes" }, ...all.map((open) => {
      const now = open.every((o, i) => o === box.open[i]), back = behind(box.kind, open);
      const way = (turn: number, enters: boolean) => { const a = on.angle((box.toward + turn + 4) % 4), x = 12 + 10 * Math.cos(a), y = 12 + 10 * Math.sin(a); return `<path d="M12 12L${x.toFixed(1)} ${y.toFixed(1)}" stroke="${enters ? "#35d873" : "#ff4b3e"}" stroke-width="3.600" stroke-linecap="round"/>`; };
      const ways = (back ? way(2, true) : "") + TURNS.map((t, i) => open[i] ? way(t, join && i > 0) : "").join("");
      const name = join ? back ? `derrière et ${side[open[1] ? 1 : 2]}` : "gauche et droite" : side.filter((_, i) => open[i]).reverse().sort((a, b) => Number(b === side[0]) - Number(a === side[0])).join(" et ");
      const sign = sketch(`${ways}<circle cx="12" cy="12" r="4" fill="${BOXES[box.kind as BoxId].color}" stroke="#17141a" stroke-width="1.200"/>`, 34, FIRST(name));
      const el = button([sign], () => now || on.shape(box, open), `${now ? "on" : ""}${now || s.mayShape(box, open) ? "" : " off"}`);
      el.title = FIRST(name), el.setAttribute("aria-label", FIRST(name)), el.setAttribute("aria-pressed", String(now));
      return el;
    }))];
  }
  /** The card of a turret or of a machine, made as the card of a line in « La Fonderie ». */
  private thing(box: Box): Sheet {
    const { s, acts, on } = this, of = thing(box.kind), gun = isWeapon(box.kind) ? WEAPONS[box.kind] : undefined, note = h("p", { class: "fstate" });
    const links = acts.links(), line = s.linkOf(box, links), now = () => s.linkOf(box, acts.links()), mine = box.kind === "mine", machine = isBox(box.kind);
    // (its ways are lines, and look so; the arrow says on which side of it each is, and which way it goes)
    const wall = box.kind === "wall", eats = eatsOf(box.kind), body = h("p"), ways = !machine ? [] : s.portsOn(box).map((k) => {
      const n = box.ports.indexOf(k), i = n - 1, enters = !s.p.ports[k].out, leads = (l: Link) => { const e = enters ? l.to : l.from; return e.kind === "building" && e.port === k; }, l = links.find(leads);
      const turn = n ? TURNS[i] : 2, arrow = h("b", { class: "rside", style: { transform: `rotate(${on.angle((box.toward + turn + 4 + (enters ? 2 : 0)) % 4).toFixed(2)}rad)` } }, "➜"), says = h("small"), mark = h("i");
      const good = !enters && box.kind === "sort" ? [this.good(s.outs(box)[0] === k ? box.picks : box.picks ? 0 : 1, 20)] : [];
      const el = button([...(l ? [linePath(acts, l, links)] : []), h("span", { class: "fnote" }, arrow, ...good, says, mark)], () => enters ? on.into(box, n) : on.out(box, i), "fline");
      return { el, enters, live: () => {
        const l = acts.links().find(leads);
        write(says, l ? l.why : "Aucune voie"), write(mark, l ? againOf(l) : "Créer ›");
      } };
    });
    const down = () => mine && box.parts[0] <= 0, go = button([h("span")], () => down() ? on.rebuild(box) : on.feed(box), "fbig go");
    // (how long a wall is: a tile more or less on each side)
    const size = h("b"), less = button("−", () => on.resize(box, -1), "fcopy"), more = button("+", () => on.resize(box, 1), "fcopy");
    const live = () => {
      const l = now();
      for (const o of ways) o.live();
      write(note, !l?.track?.to ? l?.why ?? "Rien n’arrive" : !mine && !isBox(box.kind) && l.state !== "error" ? `${gun ? "Munitions" : "Pierres"} ${box.ammo}/${gun?.holds ?? WALL.holds} · ${l.why}` : l.why);
      if (wall) {
        const up = box.parts.filter((n) => n > 0), { tiles, needs, gets } = s.flux(box), asked = 2 * box.arm + 1, life = up.length ? Math.round(up.reduce((a, b) => a + b, 0) / (up.length * WALL.life) * 100) : 0;
        write(size, `${asked} blocs`), less.disabled = box.arm <= 1, more.disabled = box.arm >= ARM;
        write(body, `${tiles < asked ? `${tiles} possibles : un obstacle arrête le reste. ` : ""}${up.length}/${tiles} debout, solides à ${life} %. Il lui faut ${needs} sacs de pierres par minute, il en reçoit ${gets}`);
      } else if (mine) {
        write(body, down() ? "Détruite : elle ne donne plus rien" : `Vie ${Math.ceil(box.parts[0])}/${MINE.life} · ${60 / MINE.every} sacs par minute`);
      }
      note.className = `fstate ${l?.state ?? "todo"}`;
      write(go.firstElementChild!, down() ? `Reconstruire · ${MINE.again} or` : l?.track ? l.track.to ? "Sa voie" : "Continuer la voie" : "Créer la voie");
    };
    live();
    return {
      live,
      head: [h("div", { class: "fhead" }, line ? linePath(acts, line, links) : h("h3", {}, of.name), button("✕", () => on.shut(), "fshut"))],
      nodes: [note, h("h4", {}, of.name), h("p", {}, of.says),
        ...(gun ? [h("p", { class: "rgood" }, h("span", {}, "Tire : "), this.good(gun.eats, 24), h("span", {}, this.nameOf(gun.eats))), h("p", {}, `Portée ${gun.reach.toFixed(1).replace(".", ",")} cases · dégâts ${gun.harm}`), button("Tourner", () => on.rotate(box), "fcopy")] : []),
        ...(wall ? [h("p", { class: "rgood" }, h("span", {}, "Bâti avec : "), this.good(eats!, 24), h("span", {}, this.nameOf(eats!))), h("h4", {}, "Longueur"), h("div", { class: "rsize" }, less, size, more), body, button("Tourner", () => on.rotate(box), "fcopy")] : []),
        ...(mine ? [h("p", { class: "rgood" }, h("span", {}, "Donne : "), this.good(s.oreOf(box), 24), h("span", {}, this.nameOf(s.oreOf(box)))), body, button("Changer sa sortie de côté", () => on.rotate(box), "fcopy")] : []),
        ...(!machine ? [] : [...this.shapes(box), button("Tourner", () => on.rotate(box), "fcopy"), h("h4", {}, "Arrive"), ...ways.filter((o) => o.enters).map((o) => o.el), h("h4", {}, "Repart"), ...ways.filter((o) => !o.enters).map((o) => o.el)]),
        ...(box.kind === "sort" ? [button("Échanger les 2 ressources", () => on.swap(box), "fcopy")] : [])],
      foot: [h("div", { class: "fpair" }, button([h("span", {}, "Retirer"), h("small", { class: "fcoin" }, `+${down() ? MINE.cost - MINE.again : of.cost}`)], () => on.remove(box), "fbig bad"), go)],
    };
  }
}

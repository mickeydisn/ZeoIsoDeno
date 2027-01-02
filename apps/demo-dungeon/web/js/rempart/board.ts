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
import type { Knot } from "../foundry/marks.ts";
import { cargo, linePath } from "../foundry/orders.ts";
import { button, Panel, type Sheet, toMachines } from "../foundry/panel.ts";
import type { Pick } from "../foundry/drive.ts";
import { begin } from "../foundry/track.ts";
import { trackCard } from "../foundry/tracks.ts";
import { type Make, MAKE_NAMES, PAINT_HEX } from "../foundry/types.ts";
import { GOOD_NAMES } from "../linked/core.ts";
import { type Feed, feedOf, ORE, parcelOf } from "./field.ts";
import { type Box, BOX_IDS, type BoxId, BOXES, type CutAt, eatsOf, isBox, isWeapon, type Kind, KINDS, LOCKS, MINE, type Siege, thing, WEAPON_IDS, type WeaponId, WEAPONS } from "./rules.ts";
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

  // ---- the machines, laid in the line one is on
  declare armed: BoxId | undefined;
  /** Of the line one is on: the way in of what it goes to, or of what still waits for a way out. */
  private get wanted(): number | undefined {
    const { siege } = this, links = this.links(), l = links.find((l) => l.state === "locked") ?? links.find((l) => l.n === this.focus && !l.track?.to);
    const box = l?.state === "locked" ? siege.ownerOf(l) : undefined;
    return l && siege.p.ports[box?.ports[0] ?? l.door].cell;
  }
  /** Where the machine in hand, or another, would stand. */
  cutHere(kind = this.armed): CutAt | string {
    const { drive } = this;
    return kind && drive.track ? this.siege.cutAt(kind, drive.track, drive.at, drive.facing!, this.wanted) : "Va d’abord sur une voie";
  }
  override machines(): Own[] {
    return BOX_IDS.map((id) => {
      const of = BOXES[id], got = this.cutHere(id);
      return { id, name: id === "join" ? `${of.name} · 2 voies en 1` : `${of.name} · ${of.outs} sorties`, sign: signOf(id), cost: of.cost, no: typeof got === "string" ? got : "", ...(of.wave > this.siege.level ? { shut: `vague ${of.wave}` } : {}), press: () => this.arm(id) };
    });
  }
  arm(id: BoxId): void {
    this.armed = id, toMachines();
    const got = this.cutHere();
    this.page.say(typeof got === "string" ? got : `${BOXES[id].name} : ${BOXES[id].says}. « Construire » le pose`, 5000);
    this.page.changed("moved");
  }
  override pick(pick: Pick, says: string): void {
    this.armed = undefined, super.pick(pick, says);
  }
  override main(): Deed {
    const { armed, drive } = this;
    if (!armed || !drive.track) return super.main();
    return { label: "Construire", off: typeof this.cutHere() === "string", gold: BOXES[armed].cost, press: () => (this.lays(armed), false) };
  }
  /** The machine laid; one goes on at once with the line of a turret that waits at one of its ways out. */
  private lays(kind: BoxId): void {
    const { siege, drive } = this, box = siege.cut(kind, drive.track!, drive.at, drive.facing!, this.wanted);
    if (typeof box === "string") return this.page.say(box);
    this.armed = undefined, drive.leave();
    const join = kind === "join", outs = join ? siege.ins(box) : siege.outs(box), next = this.links().find((l) => l.state === "todo" && !l.track && l.from.kind === "building" && outs.includes(join ? l.door : l.from.port));
    const from = next?.from.kind === "building" ? next.from.port : undefined, t = from === undefined ? undefined : begin(this.p, { port: from });
    if (t && typeof t !== "string") drive.enter(t), this.turnTo(t);
    else this.focus = siege.linkOf(box)?.n;
    this.page.say(join ? drive.track ? "Réunion posée ! Mène-lui la voie de l’autre mine" : "Réunion posée ! Son côté libre attend une autre mine" : drive.track ? `${BOXES[kind].name} posé ! Mène cette sortie à ce qui l’attend` : `${BOXES[kind].name} posé ! Il lui reste une sortie libre`, 5000);
    this.page.changed("built");
  }
  /** A turret with no way out left: one goes to the best place for a machine, that machine in hand. */
  offer(l: Link): void {
    const box = this.siege.ownerOf(l), best = box && this.siege.offer(box);
    if (!best) return this.page.say(`Aucune de tes voies n’a la place : refais-en un bout au sol, puis Machines → ${box?.kind === "mine" ? "Réunion" : "Partage"}`, 6000);
    this.enter(best.track, best.at), this.arm(best.kind);
  }
  override choice(l: Link): void {
    if (l.state === "locked" && l.n === this.focus) return this.offer(l);
    super.choice(l);
  }
  /** Each machine is one mark on the map: its way in, and those that are open. */
  knots(): Knot[] {
    return this.siege.boxes.filter((b) => !b.gone && isBox(b.kind)).map((b) => ({ cell: b.cell, ports: [...this.siege.ins(b), ...this.siege.outs(b)], sign: () => signOf(b.kind as BoxId, 24) }));
  }
  override nodeOf(port: number, links: readonly Link[]): Node | undefined {
    const box = this.siege.boxes.find((b) => !b.gone && isBox(b.kind) && b.ports.includes(port));
    return box && { sign: signOf(box.kind as BoxId, 20), name: thing(box.kind).name, line: links.find((l) => l.door === box.ports[0])?.n, open: () => (this.leave(), this.look(box.cell)) };
  }
}

export interface Hands {
  tool: WeaponId | "wall" | "mine" | undefined;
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
  pick(k: WeaponId): void;
  /** The card shut. */
  shut(): void;
  /** Lays, or shows, the line that feeds it. */
  feed(box: Box): void;
  /** Begins, or shows, the line of a way out of a machine; a side with none gets one. */
  out(box: Box, i: number): void;
  /** Which way a side of the ground goes on the screen, radians. */
  angle(side: number): number;
  rotate(box: Box): void;
  remove(box: Box): void;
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
const sign = (l: Link, here: boolean) => here ? l.state === "locked" ? feedOf(l.gives!) >= ORE ? "Réunir ›" : "Partager ›" : l.track ? "Ouvrir ›" : "Créer ›" : l.state === "ok" ? "✓" : l.state === "error" ? "!" : l.state === "locked" ? "⑂" : l.track ? l.track.to ? "…" : "▶" : "+";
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
    // (the walls are no weapons: a row of their own, each drawn the way it will stand)
    const shutWall = WALL.wave > s.level, walls = ([0, 1, 2, 3] as Axis[]).map((axis) => {
      const mark = h("span", { class: "rwall" }, wallSign(38));
      const b = h("button", { type: "button", onclick: () => on.pickWall(axis), title: WALL.name, attrs: { "aria-label": `Mur, sens ${axis + 1} sur 4, ${WALL.cost} or`, "aria-pressed": String(on.tool === "wall" && on.axis === axis) } }, mark);
      return { b, live: () => { mark.style.transform = `rotate(${on.slant(axis).toFixed(2)}rad)`, b.className = `${on.tool === "wall" && on.axis === axis ? "on" : ""}${s.gold < WALL.cost ? " off" : ""}`; } };
    });
    const dig = h("button", { type: "button", onclick: () => on.pickMine(), title: MINE.name, attrs: { "aria-label": `Mine, ${MINE.cost} or`, "aria-pressed": String(on.tool === "mine") } }, h("span", { class: "fglyph", style: { color: MINE.color } }, glyph(SIGN_OF.mine)), h("span", {}, MINE.name), h("small", { class: "fcoin" }, String(MINE.cost)));
    const goal = h("p", { class: "fstate" }), ores = s.field.goods.slice(ORE).map((_, i) => ORE + i as Feed);
    const links = acts.links(), feeds = links.map((l) => feedOf(l.gives!)), stone = feeds.map((g) => g === 2), ore = feeds.map((g) => g >= ORE), rows = links.map((l) => {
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
      for (const t of [...tools, ...walls]) t.live();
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
        ...rows.filter((_, i) => ore[i]).map((r) => r.el), ...(ore.includes(true) ? [] : [h("p", {}, "Pose une mine sur un gisement, puis mène son minerai à la Sortie. C’est elle que les monstres visent.")]),
        h("h4", { class: "fgoal" }, "Tourelles : elles tirent"), h("div", { class: "rtools" }, ...tools.map((t) => t.b)),
        h("h4", { class: "fgoal rstone" }, "Murs : ils bloquent", shutWall ? null : h("small", { class: "fcoin" }, String(WALL.cost))),
        shutWall ? h("p", { class: "rshut" }, glyph("lock"), `Gagne la vague ${WALL.wave}`) : h("div", { class: "rwalls" }, ...walls.map((w) => w.b)),
        h("h4", { class: "fgoal" }, "Porte → tes tourelles"), ...rows.filter((_, i) => !stone[i] && !ore[i]).map((r) => r.el), ...(feeds.some((g) => g < 2) ? [] : [h("p", {}, "Pose une tourelle près du chemin rouge, puis crée sa voie depuis la Porte.")]),
        ...(shutWall ? [] : [h("h4", { class: "fgoal rstone" }, "Carrière → tes murs"), ...rows.filter((_, i) => stone[i]).map((r) => r.el), ...(stone.includes(true) ? [] : [h("p", {}, "Pose un mur en travers du chemin rouge, puis mène-lui les pierres de la Carrière.")])]),
        h("h4", { class: "fgoal" }, "La Porte donne, sans fin"), ...two.map((i) => h("p", { class: "rgood" }, this.good(i, 24), h("span", {}, this.nameOf(i)))),
        ...(shutWall ? [] : [h("h4", { class: "fgoal rstone" }, "La Carrière donne, sans fin"), h("p", { class: "rgood" }, this.good(2, 24), h("span", {}, this.nameOf(2)))])],
      foot: [call],
    };
  }

  /** The card of a turret or of a machine, made as the card of a line in « La Fonderie ». */
  private thing(box: Box): Sheet {
    const { s, acts, on } = this, of = thing(box.kind), gun = isWeapon(box.kind) ? WEAPONS[box.kind] : undefined, note = h("p", { class: "fstate" });
    const links = acts.links(), line = s.linkOf(box, links), now = () => s.linkOf(box, acts.links()), mine = box.kind === "mine", join = box.kind === "join";
    // (its ways out are lines, and look so; the arrow says on which side of it each leaves)
    const wall = box.kind === "wall", eats = eatsOf(box.kind), body = h("p"), outs = !isBox(box.kind) ? [] : [2, 0, 1].map((i) => {
      const k = box.ports[i + 1], open = box.open[i], side = join && i > 0, leads = (l: Link) => side ? l.door === k : l.from.kind === "building" && l.from.port === k, l = links.find(leads);
      const arrow = h("b", { class: "rside", style: { transform: `rotate(${on.angle((box.toward + [0, 1, 3][i] + (side ? 2 : 0)) % 4).toFixed(2)}rad)` } }, "➜"), says = h("small"), mark = h("i");
      const good = open && box.kind === "sort" ? [this.good(s.outs(box)[0] === k ? box.picks : box.picks ? 0 : 1, 20)] : [];
      const el = button([...(l ? [linePath(acts, l, links)] : []), h("span", { class: "fnote" }, arrow, ...good, says, mark)], () => on.out(box, i), `fline${open ? "" : " locked"}`);
      return { el, live: () => {
        const l = acts.links().find(leads), to = l && (side ? s.ownerOf(l) : s.boxes.find((b) => !b.gone && s.ins(b).includes(l.door)));
        write(says, !open ? "Côté fermé" : l ? `${to ? thing(to.kind).name : join ? "Sortie" : "Voie"} · ${l.why}` : side ? "Attend la voie d’une mine" : "Sortie libre"), write(mark, !open ? "Choisir ›" : l?.track ? "Ouvrir ›" : "Créer ›");
      } };
    });
    const down = () => mine && box.parts[0] <= 0, go = button([h("span")], () => down() ? on.rebuild(box) : on.feed(box), "fbig go");
    // (how long a wall is: a tile more or less on each side)
    const size = h("b"), less = button("−", () => on.resize(box, -1), "fcopy"), more = button("+", () => on.resize(box, 1), "fcopy");
    const live = () => {
      const l = now();
      for (const o of outs) o.live();
      write(note, !l?.track?.to ? l?.why ?? "" : !mine && !isBox(box.kind) && l.state !== "error" ? `${gun ? "Munitions" : "Pierres"} ${box.ammo}/${gun?.holds ?? WALL.holds} · ${l.why}` : l.why);
      if (wall) {
        const up = box.parts.filter((n) => n > 0), { tiles, needs, gets } = s.flux(box), asked = 2 * box.arm + 1, life = up.length ? Math.round(up.reduce((a, b) => a + b, 0) / (up.length * WALL.life) * 100) : 0;
        write(size, `${asked} blocs`), less.disabled = box.arm <= 1, more.disabled = box.arm >= ARM;
        write(body, `${tiles < asked ? `${tiles} possibles : un obstacle arrête le reste. ` : ""}${up.length}/${tiles} debout, solides à ${life} %. Il lui faut ${needs} sacs de pierres par minute, il en reçoit ${gets}`);
      } else if (mine) {
        write(body, down() ? "Détruite : elle ne donne plus rien" : `Vie ${Math.ceil(box.parts[0])}/${MINE.life} · ${60 / MINE.every} sacs par minute`);
      }
      note.className = `fstate ${l?.state === "locked" ? "error" : l?.state ?? ""}`;
      write(go.firstElementChild!, down() ? `Reconstruire · ${MINE.again} or` : l?.track ? l.track.to ? "Sa voie" : "Finir la voie" : l?.state === "locked" ? mine ? "Réunir" : "Partager" : "Créer la voie");
    };
    live();
    return {
      live,
      head: [h("div", { class: "fhead" }, line ? linePath(acts, line, links) : h("h3", {}, of.name), button("✕", () => on.shut(), "fshut"))],
      nodes: [note, h("h4", {}, of.name), h("p", {}, of.says),
        ...(gun ? [h("p", { class: "rgood" }, h("span", {}, "Tire : "), this.good(gun.eats, 24), h("span", {}, this.nameOf(gun.eats))), h("p", {}, `Portée ${gun.reach.toFixed(1).replace(".", ",")} cases · dégâts ${gun.harm}`), button("Tourner", () => on.rotate(box), "fcopy")] : []),
        ...(wall ? [h("p", { class: "rgood" }, h("span", {}, "Bâti avec : "), this.good(eats!, 24), h("span", {}, this.nameOf(eats!))), h("h4", {}, "Longueur"), h("div", { class: "rsize" }, less, size, more), body, button("Tourner", () => on.rotate(box), "fcopy")] : []),
        ...(mine ? [h("p", { class: "rgood" }, h("span", {}, "Donne : "), this.good(s.oreOf(box), 24), h("span", {}, this.nameOf(s.oreOf(box)))), body, button("Changer sa sortie de côté", () => on.rotate(box), "fcopy")] : []),
        ...(!isBox(box.kind) ? [] : [h("h4", {}, join ? "Ses voies" : "Ses sorties"), ...outs.map((o) => o.el)]),
        ...(box.kind === "sort" ? [button("Échanger les 2 ressources", () => on.swap(box), "fcopy")] : [])],
      foot: [h("div", { class: "fpair" }, button([h("span", {}, "Retirer"), h("small", { class: "fcoin" }, `+${down() ? MINE.cost - MINE.again : of.cost}`)], () => on.remove(box), "fbig bad"), go)],
    };
  }
}

/** The train window: stations, trains, ready-made schedules, driving. A small button opens it. */
import { TRAIN_AGE, TRAIN_COSTS } from "@iso-engine/game/trainActions.ts";
import { loaded } from "@iso-engine/game/trainCargo.ts";
import type { GameState, PathTile } from "@iso-engine/game/types.ts";
import type { GameSession } from "../../../libs/web/gameUi/session.ts";

const WHY = { no_path: "pas de chemin", blocked: "voie occupée", no_fuel: "plus de charbon", no_schedule: "pas d'horaire" };
const rail = (p: PathTile | undefined) => p === "rail" || p === "erail";

export class TrainPanel {
  /** The train the player drives (the camera follows it). */
  driving: number | null = null;
  private button = document.createElement("button");
  private box = document.createElement("div");
  private drawn = "";

  constructor(host: HTMLElement, private session: () => GameSession | null) {
    this.button.textContent = "🚂 Trains";
    this.button.style.cssText = "position:absolute;left:12px;top:45%;z-index:30;padding:6px 10px;background:#26231e;color:#e8dfc8;border:2px solid #9a7a32;border-radius:6px;cursor:pointer";
    this.box.style.cssText = "position:absolute;left:12px;top:calc(45% + 40px);z-index:30;width:270px;max-height:45%;overflow:auto;padding:8px;background:#26231ef2;color:#e8dfc8;border:2px solid #9a7a32;border-radius:6px;font-size:13px;display:none";
    this.button.onclick = () => {
      this.box.style.display = this.box.style.display === "none" ? "block" : "none";
      this.drawn = "";
    };
    host.append(this.button, this.box);
  }

  update(): void {
    const s = this.session()?.state;
    const open = !!s && s.age >= TRAIN_AGE && Object.values(s.paths).some(rail);
    this.button.style.display = open ? "" : "none";
    if (!open) this.box.style.display = "none";
    if (!open || this.box.style.display === "none") return;
    const sig = JSON.stringify([s!.rail?.stations, this.driving, s!.rail?.trains.map((t) => [t.id, t.stops, t.stop, t.why, loaded(t), t.gas])]);
    if (sig !== this.drawn) {
      this.drawn = sig;
      this.draw(s!);
    }
  }

  private line(...parts: (string | [string, () => void])[]): void {
    const row = document.createElement("div");
    row.style.margin = "4px 0";
    for (const p of parts) {
      if (typeof p === "string") row.append(p, " ");
      else {
        const b = document.createElement("button");
        b.textContent = p[0];
        b.style.cssText = "margin:0 3px 3px 0;cursor:pointer";
        b.onclick = () => (p[1](), this.drawn = "");
        row.append(b);
      }
    }
    this.box.append(row);
  }

  /** The rail tile nearest to the player, with no station. */
  private nearest(s: GameState): { x: number; y: number } | null {
    let best: { x: number; y: number; d: number } | null = null;
    for (const [k, p] of Object.entries(s.paths)) {
      const [x, y] = k.split(",").map(Number), d = Math.hypot(x + 0.5 - (s.player?.x ?? 0), y + 0.5 - (s.player?.y ?? 0));
      if (rail(p) && d < 6 && (!best || d < best.d)) best = { x, y, d };
    }
    return best;
  }

  private draw(s: GameState): void {
    const act = this.session()!, stations = s.rail?.stations ?? [], trains = s.rail?.trains ?? [];
    this.box.textContent = "";
    const price = (l: { n: number; id: string }[]) => l.map((x) => `${x.n} ${x.id === "iron" ? "fer" : "bois"}`).join(", ");
    this.line(["📍 Poser une gare ici", () => {
      const t = this.nearest(this.session()!.state);
      act.dispatch({ type: "rail", op: "station", x: t?.x ?? NaN, y: t?.y ?? NaN });
    }], `(${price(TRAIN_COSTS.station)})`);
    for (const st of stations) {
      this.line(`🚉 ${st.name}`, ["+ train", () => act.dispatch({ type: "rail", op: "train", station: st.id, wagons: 2 })], ["✕", () => act.dispatch({ type: "rail", op: "removeStation", id: st.id })]);
    }
    for (const t of trains) {
      const name = (id: number) => stations.find((x) => x.id === id)?.name ?? "?";
      this.line(`🚂 Train ${t.id} : 📦 ${loaded(t)}${t.why ? ` — ⚠ ${WHY[t.why]}` : ""}`);
      if (t.stops.length) this.line(t.stops.map((x, i) => `${i === t.stop ? "▶" : ""}${name(x.station)} ${x.until === "full" ? "⬆" : x.until === "empty" ? "⬇" : "⏱"}`).join(" → "));
      for (const a of stations) {
        for (const b of stations) {
          if (a === b) continue;
          this.line([`⬆ ${a.name} → ⬇ ${b.name}`, () => act.dispatch({ type: "rail", op: "schedule", id: t.id, stops: [{ station: a.id, until: "full" }, { station: b.id, until: "empty" }] })]);
        }
      }
      const gas = (v: number | null) => act.dispatch({ type: "rail", op: "drive", id: t.id, gas: v });
      if (this.driving === t.id) this.line(["▲ Avancer", () => gas(1)], ["■ Freiner", () => gas(0)], ["🚶 Descendre", () => (gas(null), this.driving = null)]);
      else this.line(["🎮 Conduire", () => (this.driving = t.id, gas(0))], ["✕ Retirer", () => act.dispatch({ type: "rail", op: "removeTrain", id: t.id })]);
    }
  }
}

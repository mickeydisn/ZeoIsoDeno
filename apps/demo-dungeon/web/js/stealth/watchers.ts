/** A mission seen from behind (3D): a guard that matters and is not on the screen shows at its edge, with a point toward it; red once it chases, yellow when it looks for one, else the colour of its sense. */
import type { Watch } from "./watch.ts";

const EDGE = { side: 36, top: 150, bottom: 190 };
/** Tiles beyond what a calm one covers from which it is shown already. */
const SOON = 2;

export class Watchers {
  readonly el = document.createElement("div");
  private on: HTMLElement[] = [];

  constructor() {
    this.el.className = "pins watchers";
  }
  clear(): void {
    this.on = [], this.el.replaceChildren();
  }
  show(w: Watch, seen: (x: number, y: number, z: number) => [number, number]): void {
    const hero = w.hero!;
    w.keepers.forEach((k, i) => {
      let el = this.on[i];
      if (!el) {
        el = this.on[i] = document.createElement("div"), el.className = "pin", el.innerHTML = '<div class="face"></div><i class="tip"></i>';
        this.el.append(el);
      }
      const matters = k.mood !== "calm" || (!k.asleep && w.reach(k) > 0 && Math.hypot(k.x - hero.x, k.y - hero.y) < w.reach(k) + SOON);
      if (!matters) return void (el.hidden = true);
      const [x, y] = seen(k.x, k.y, k.z + k.lift + 0.6), px = Math.max(EDGE.side, Math.min(innerWidth - EDGE.side, x)), py = Math.max(Math.min(EDGE.top, innerHeight * 0.3), Math.min(innerHeight - Math.min(EDGE.bottom, innerHeight * 0.3), y));
      // (on the screen it is seen, and what it covers: nothing to add)
      el.hidden = x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight;
      if (el.hidden) return;
      const [face, tip] = el.children as unknown as HTMLElement[], sign = k.mood === "chase" || k.mood === "rest" ? "❗" : k.mood !== "calm" ? "❓" : "👁";
      if (face.textContent !== sign) face.textContent = sign;
      el.style.setProperty("--own", k.mood === "chase" || k.mood === "rest" ? "#ff4a3a" : k.mood !== "calm" ? "#ffd23c" : k.sense.color);
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      tip.style.transform = `rotate(${Math.atan2(y - py, x - px) - Math.PI / 2}rad) translateY(27px)`;
    });
  }
}

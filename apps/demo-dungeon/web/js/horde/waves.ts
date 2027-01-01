/** Who comes, when, and by which way in: one first, then both; each wave tells its own before it comes. They appear out of the town (ground.ts). Pure. */
import type { Night } from "./night.ts";
import { BIG, BRUTE, CASTER, ELITE, FEW, GATES, HUNTER, SMALL, WAVE } from "./table.ts";

export class Waves {
  /** The ways in, in the order in which they are attacked. */
  readonly order: number[] = [0, 1];
  /** That of this wave, and whether it only warns yet. */
  gate = 0;
  warns = true;
  private comes = 0;
  private told = -1;
  private rushed = -1;
  private elite = ELITE.every * 0.6;
  private rested = -1;

  constructor(private night: Night) {
    if (night.rng() < 0.5) this.order.reverse();
    this.gate = this.order[0];
  }
  /** An age begins. */
  begins(): void {
    this.comes = 0, this.told = this.rushed = -1, this.elite = ELITE.every * 0.5;
  }
  /** Ways in that are open in a wave. */
  private opens(wave: number): number {
    const all = GATES.opens[this.night.age];
    return Math.min(this.order.length, all[Math.min(wave, all.length - 1)]);
  }
  /** One more comes, out of the town before a way in; `far`: among how many of the nearest places. */
  come(kind: number, gate: number, far = GATES.near, elite = false): void {
    const { ground, foes, stage, clock, hard, rng } = this.night, spots = ground.appears(gate);
    if (!spots.length) return;
    const [x, y] = spots[Math.floor(rng() * Math.min(spots.length, far))], of = stage.foes[kind], grows = 1 + 0.5 * Math.min(1, clock / stage.long);
    foes.add(kind, of, x + (rng() - 0.5) * 0.4, y + (rng() - 0.5) * 0.4, of.life * grows * hard.life * (elite ? ELITE.life : 1), elite, elite ? ELITE.size : 1);
  }
  /** The way in of the wave, or another that is open. */
  private any(wave: number): number {
    const { rng } = this.night;
    return rng() < GATES.share ? this.gate : this.order[Math.floor(rng() * this.opens(wave))];
  }
  step(dt: number): void {
    const { night } = this, { stage, clock, foes, rng, boss, ground } = night, share = Math.min(1, clock / stage.long), at = clock % WAVE.long, wave = Math.floor(clock / WAVE.long);
    const most = Math.min(490, (stage.many[0] + (stage.many[1] - stage.many[0]) * share ** 1.15) * night.hard.many * (boss.on ? 0.45 : 1));
    if (!boss.on && wave % BIG === BIG - 1 && at >= WAVE.long - WAVE.calm && this.rested < wave) this.rested = wave, night.hold = true, night.events.push("rest");
    if (this.told < wave && !boss.on) {
      // one that was never attacked comes first, else one after the other
      const n = this.opens(wave), new_ = this.order.slice(0, n).find((g) => !ground.gates[g].open);
      this.told = wave, this.gate = new_ ?? this.order[(wave + night.age) % n], this.warns = true, night.events.push("warn");
    }
    if (this.warns && at >= WAVE.warns) this.warns = false, ground.opens(this.gate);
    if (clock >= stage.long && !boss.on) return boss.comes(this.gate);
    if (!boss.on && at >= WAVE.warns && this.rushed < wave) {
      this.rushed = wave, night.events.push("rush");
      for (let k = 0, n = Math.round(most * WAVE.rush); k < n; k++) this.come(k % 9 === 8 && wave ? HUNTER : SMALL, this.gate, GATES.near * 2);
    }
    if ((at >= WAVE.warns && at < WAVE.long - WAVE.calm) || boss.on) this.comes += dt * most / (boss.on ? 6 : 4.2);
    let breakers = 0, throwers = 0;
    if (this.comes >= 1) for (let i = 0; i < foes.n; i++) if (foes.kind[i] === BRUTE) breakers++; else if (foes.kind[i] === CASTER) throwers++;
    for (; this.comes >= 1; this.comes--) {
      if (foes.n >= most) continue;
      const r = rng(), late = clock > 24 || night.age > 0;
      this.come(late && r < 0.035 && breakers++ < FEW.breakers[0] + FEW.breakers[1] * night.age ? BRUTE : late && r > 0.94 && throwers++ < FEW.throwers[0] + FEW.throwers[1] * night.age ? CASTER : r < 0.5 && (clock > 10 || night.age > 0) ? HUNTER : SMALL, this.any(wave));
    }
    if (!boss.on && !this.warns && (this.elite -= dt) <= 0) this.elite = ELITE.every, this.come(HUNTER, this.gate, GATES.near, true);
  }
  /** Before the hero stands: between the heart and the first way in. */
  start(): { x: number; y: number } {
    const { ground } = this.night, g = ground.gates[this.order[0]], d = Math.hypot(g.x, g.y) || 1;
    return ground.out(g.x / d * 6.5, g.y / d * 6.5, (x, y) => ground.within(x, y));
  }
}

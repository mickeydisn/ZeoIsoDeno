/// <reference lib="dom" />
/**
 * The launch as the iso page shows it, over the world: the rocket on its stand during the countdown of the rules,
 * smoke, flame and light, then the rocket leaves the view and the end screen comes. It only reads the state
 * (`launch`, then `ended`) and the clock: nothing waits for it, and a hidden page finds it over.
 */
import type { GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import { padOf } from "../../../../../../libs/engine/game/goals/ending.ts";
import { boxOf } from "../hand/marks.ts";
import { duskAt, type FilmTime, filmTime, flameAt, heightAt, puffsAt, SHOT_AT, TOWN_UNTIL } from "./timeline.ts";
import { turnDir } from "../hand/marks.ts";
import { SmokeCloud } from "./smoke.ts";
import { type RocketPicture, rocketPicture } from "./rocketPicture.ts";

/** Set on the body while the film runs: the end screen waits (styles/screen.css). */
export const FILM_CLASS = "liftoff";
/** The stand of the rocket, in tiles from the middle of the pad (isoWorks.ts), and its height in px at zoom 1. */
const STAND = 0.4, STAND_UP = 14;

/** What the film asks of the page. */
export interface FilmView {
  /** Window px of a point of the land, `up` px at zoom 1 above its ground. */
  screenOf(x: number, y: number, up: number): { sx: number; sy: number };
  zoom(): number;
  /** It begins: the windows close. */
  begin(): void;
  /** The eye on the whole town, or on a point of it. */
  town(): void;
  pad(at: Point): void;
  /** The world as it is drawn now, without the interface, in a picture of its own. */
  shot(): HTMLCanvasElement;
  end(): void;
}

export class LaunchFilm {
  private canvas: HTMLCanvasElement | null = null;
  private rocket: RocketPicture | null = null;
  private stand: Point | null = null;
  /** The middle of the pad, its tile's and the way it is turned. */
  private at: Point = { x: 0, y: 0 };
  private dir = "NE";
  private eye: "town" | "pad" | null = null;
  private smoke = new SmokeCloud();
  /** The town as it was just before the launch, for the end screen. */
  picture: HTMLCanvasElement | null = null;
  private time: FilmTime | null = null;

  constructor(private host: HTMLElement, private view: FilmView, private now: () => number = () => performance.now()) {}

  get playing(): boolean {
    return this.stand !== null;
  }

  /** Every frame, with the state of the game played (null: none). */
  frame(s: GameState | null, rules: Rules | null): void {
    const time = s && rules?.launch ? filmTime(s.launch, !!s.ended, this.time, rules.launch.seconds, this.now()) : null;
    if (!time) return this.stop();
    if (!this.stand) this.start(s!, rules!);
    this.time = time;
    this.look(time.u + rules!.launch!.seconds, rules!.launch!.seconds);
    this.draw(time.u);
  }

  /** `t` seconds in the countdown: first the town, whose picture is kept, then the pad. */
  private look(t: number, seconds: number): void {
    const town = seconds >= TOWN_UNTIL * 2 && t < TOWN_UNTIL && this.time!.lifted === null;
    if (town && t >= SHOT_AT) this.picture ??= this.view.shot();
    const eye = town ? "town" : "pad";
    if (eye === this.eye) return;
    this.eye = eye;
    if (town) this.view.town();
    else this.view.pad(this.at);
  }

  private start(s: GameState, rules: Rules): void {
    const pad = padOf(s, rules);
    if (!pad) return;
    const b = boxOf(pad.cells), [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][pad.r & 3];
    this.stand = { x: b.x + b.w / 2 + dx * STAND, y: b.y + b.h / 2 + dy * STAND };
    this.at = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const dir = turnDir(pad.r, b.w, b.h);
    if (dir !== this.dir || !this.rocket) this.rocket = rocketPicture(this.dir = dir);
    this.eye = null;
    this.picture = null;
    this.canvas = Object.assign(document.createElement("canvas"), { className: "launch-film" });
    this.host.append(this.canvas);
    document.body.classList.add(FILM_CLASS);
    this.view.begin();
  }

  private stop(): void {
    this.time = null;
    if (!this.stand) return;
    this.stand = null;
    this.canvas?.remove();
    this.canvas = null;
    document.body.classList.remove(FILM_CLASS);
    this.view.end();
  }

  private draw(u: number): void {
    const canvas = this.canvas, g = canvas?.getContext("2d"), pic = this.rocket;
    if (!canvas || !g || !pic || !this.stand) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    g.clearRect(0, 0, w, h);
    const zoom = this.view.zoom(), foot = this.view.screenOf(this.stand.x, this.stand.y, STAND_UP), middle = this.view.screenOf(this.at.x, this.at.y, 0);
    // high enough to leave the window whatever the zoom
    const q = zoom / pic.scale, reach = (middle.sy + (pic.image.height - pic.ay) * q) / zoom + 120, up = heightAt(u, reach), flame = flameAt(u);
    const x = foot.sx, y = foot.sy - up * zoom;
    this.dusk(g, w, h, duskAt(u), x, y, flame, zoom);
    const smoke = puffsAt(u, reach), view = { footX: foot.sx, footY: foot.sy, fireX: x, fireY: y + 34 * zoom, zoom, flame };
    this.smoke.draw(g, smoke.filter((p) => !p.ahead), view);
    if (flame > 0) this.flame(g, x, y, zoom * flame * 1.3, u);
    // during the countdown the rocket of the pad is drawn with the world: this one takes over as it leaves
    if (u >= 0) g.drawImage(pic.image, middle.sx - pic.ax * q, middle.sy - up * zoom - pic.ay * q, pic.image.width * q, pic.image.height * q);
    this.smoke.draw(g, smoke.filter((p) => p.ahead), view);
    this.words(g, w, h, u);
  }

  /** The evening falls round the pad, and the flame lights it. */
  private dusk(g: CanvasRenderingContext2D, w: number, h: number, dusk: number, x: number, y: number, flame: number, zoom: number): void {
    if (dusk > 0) {
      const shade = g.createRadialGradient(x, y, 60 * zoom, x, y, Math.hypot(w, h));
      shade.addColorStop(0, "rgba(14, 20, 48, 0)");
      shade.addColorStop(0.35, `rgba(14, 20, 48, ${0.5 * dusk})`);
      shade.addColorStop(1, `rgba(14, 20, 48, ${0.68 * dusk})`);
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    }
    if (flame <= 0) return;
    g.save();
    g.globalCompositeOperation = "lighter";
    const r = 190 * zoom, glow = g.createRadialGradient(x, y + 10 * zoom, 0, x, y + 10 * zoom, r);
    glow.addColorStop(0, `rgba(255, 170, 70, ${0.6 * flame})`);
    glow.addColorStop(1, "rgba(255, 120, 40, 0)");
    g.fillStyle = glow;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }

  /** Three flat tongues, one in the other. */
  private flame(g: CanvasRenderingContext2D, x: number, y: number, k: number, u: number): void {
    const flicker = 0.85 + 0.2 * Math.abs(Math.sin(u * 23)), long = (u > 0 ? 64 : 24) * flicker;
    for (const [color, wide, len] of [["#f2641e", 11, 1], ["#ffb02e", 8, 0.72], ["#fff3b8", 4.5, 0.45]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x - wide * k, y - 6 * k);
      g.quadraticCurveTo(x - wide * k, y + long * len * 0.5 * k, x, y + long * len * k);
      g.quadraticCurveTo(x + wide * k, y + long * len * 0.5 * k, x + wide * k, y - 6 * k);
      g.fill();
    }
  }

  private words(g: CanvasRenderingContext2D, w: number, h: number, u: number): void {
    const text = u < 0 ? `Décollage dans ${Math.ceil(-u)}` : u < 4 ? "Décollage !" : "";
    if (!text) return;
    g.font = "800 34px 'Segoe UI Variable Display', 'Segoe UI', sans-serif";
    g.textAlign = "center";
    g.lineWidth = 6;
    g.lineJoin = "round";
    g.strokeStyle = "#232325";
    g.fillStyle = "#ffd36b";
    // above the hand and its tools, clear of the messages of the top
    g.strokeText(text, w / 2, h - 130);
    g.fillText(text, w / 2, h - 130);
  }
}

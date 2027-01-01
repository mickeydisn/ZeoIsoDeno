/**
 * The middle of the screen stays free while one plays: every HUD element that enters it, how long, in each game, screen and view.
 * Command: run by run.ts (`--only=centre` or a game); alone: centre.ts <game>... Output: a `Centre` per case and one picture.
 */
import { Game, openSite, type Site, wait } from "./game.ts";
import { placesOf } from "../../../apps/demo-dungeon/web/js/meta/places.ts";

/** The share of the screen, in its middle, where the hero stands and nothing of the HUD should come. */
export const ZONE = { w: 0.5, h: 0.5 };
/** From so many seconds on, an element stays; under, it passes. */
export const STAYS = 3;
const SECONDS = 14;

export const VIEWS = {
  pc: { name: "ordinateur 960×640", width: 960, height: 640 },
  large: { name: "téléphone couché 844×390", width: 844, height: 390, phone: true },
  debout: { name: "téléphone debout 390×844", width: 390, height: 844, phone: true },
} as const;
type ViewId = keyof typeof VIEWS;
export interface Case {
  id: string;
  game: string;
  view: ViewId;
  third: boolean;
}
export interface Found {
  sel: string;
  text: string;
  /** Longest time seen without a break, in seconds. */
  seconds: number;
  stays: boolean;
  /** Box at its first sight, as shares of the screen. */
  box: [number, number, number, number];
}
export interface Centre {
  elements: Found[];
  picture?: string;
  failed?: string;
}

const PATHS = ["dungeon", "mission", "fire", "feast", "haul"];
const THIRD = [...PATHS, "city", "horde", "metro"];
export const CENTRE_GAMES = [...PATHS, "horde", "metro", "foundry", "city", "grand", "rempart", "foyers"];
export const cases = (): Case[] => CENTRE_GAMES.flatMap((game) => (Object.keys(VIEWS) as ViewId[]).flatMap((view) => (THIRD.includes(game) ? [false, true] : [false]).map((third) => ({ id: `${game}-${view}${third ? "-3d" : ""}`, game, view, third }))));

/** In the page: what paints something and enters the zone; null while the game is stopped by a card. */
const LOOK = `window.middle = (zw, zh) => {
  const W = innerWidth, H = innerHeight, Z = [W * (1 - zw) / 2, H * (1 - zh) / 2, W * (1 + zw) / 2, H * (1 + zh) / 2];
  const shown = (e) => { let o = 1; for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === "none" || s.visibility === "hidden") return false; o *= +s.opacity; } return o > 0.08; };
  const whole = (r) => r.width > W * 0.75 && r.height > H * 0.75;
  for (const e of document.querySelectorAll(".veil, .ready, [class*=choice], [class*=goals]")) { const r = e.getBoundingClientRect(); if (r.width > W * 0.3 && r.height > H * 0.2 && shown(e)) return null; }
  const paints = (e) => { const s = getComputedStyle(e), alpha = (c) => c !== "transparent" && !/, 0\\)$/.test(c);
    return [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || /^(svg|IMG)$/i.test(e.tagName) || alpha(s.backgroundColor) || s.backgroundImage !== "none" || (parseFloat(s.borderTopWidth) > 0 && alpha(s.borderTopColor)) || s.boxShadow !== "none"; };
  const name = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map((c) => "." + c).join("");
  const found = new Map();
  for (const e of document.body.querySelectorAll("*")) {
    if (e.tagName === "CANVAS" || e.closest("svg") && e.tagName !== "svg" || !paints(e)) continue;
    let r = e.getBoundingClientRect();
    if (whole(r) || r.width < 3 || r.height < 3 || r.right <= Z[0] + 2 || r.left >= Z[2] - 2 || r.bottom <= Z[1] + 2 || r.top >= Z[3] - 2 || !shown(e)) continue;
    // the outermost painted box is the element told
    let top = e;
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const b = n.getBoundingClientRect(); if (b.width * b.height < W * H * 0.3 && paints(n)) top = n; }
    r = top.getBoundingClientRect();
    const sel = top.parentElement && top.parentElement !== document.body ? name(top.parentElement) + " > " + name(top) : name(top);
    if (!found.has(sel)) found.set(sel, { sel, text: top.innerText?.replace(/\\s+/g, " ").trim().slice(0, 70) || "", box: [r.left / W, r.top / H, r.width / W, r.height / H].map((x) => Math.round(x * 100) / 100) });
  }
  return [...found.values()];
};
window.zone = (zw, zh, on) => { document.getElementById("audit-zone")?.remove(); if (!on) return; const d = document.createElement("div"); d.id = "audit-zone";
  d.style.cssText = "position:fixed;z-index:99999;pointer-events:none;border:2px dashed #ff2bd6;left:" + (100 - zw * 100) / 2 + "%;top:" + (100 - zh * 100) / 2 + "%;width:" + zw * 100 + "%;height:" + zh * 100 + "%"; document.body.append(d); };`;

/** What makes the game say something, part way through. */
const PICK: Record<string, string> = { dungeon: "speed", mission: "boots", fire: "boots", feast: "music", haul: "boots" };
async function opens(g: Game, c: Case): Promise<void> {
  if (PATHS.includes(c.game)) return await g.place(placesOf(c.game as "dungeon")[c.game === "fire" ? 1 : 0], 7, c.third);
  const click = (sel: string) => g.ask(`[...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.offsetParent)?.click()`);
  if (c.game === "city" || c.game === "grand") {
    const act = c.game === "city" ? `trial.ui.app.act.city(d.surpriseOf(7, t.DECK_IDS, "normal"), "normal", ${c.third})` : `trial.ui.app.act.playArena(d.surpriseOf(7, t.DECK_IDS, "normal"), "normal")`;
    await g.ask(`Promise.all([import("/demo-dungeon/js/decks/daily.ts"), import("/demo-dungeon/js/decks/decks.ts")]).then(([d, t]) => ${act})`);
    await g.enter();
    if (c.game === "grand") await wait(1500), await click("button.go"), await wait(800);
    return;
  }
  if (c.game === "rempart" || c.game === "foyers") {
    await g.ask(`trial.ui.app.act.side(${JSON.stringify(c.game)}, "normal")`);
    await g.until(c.game === "rempart" ? "!!window.rempart?.rules" : "!!window.foyers", 90_000);
    await wait(800);
    await click(c.game === "rempart" ? ".rcard .rgo" : ".fy-card .fy-go");
    if (c.game === "rempart") await wait(500), await click(".rhud .rgo");
    return;
  }
  await g.ask(`trial.ui.app.act.side(${JSON.stringify(c.game)}, ${JSON.stringify(c.third ? "3d" : "normal")})`);
  await g.until(c.game === "horde" ? "window.horde && horde.night" : c.game === "metro" ? "window.metro && document.querySelector('.acts button.main:not([disabled])')" : "!!window.foundry", 90_000);
  await wait(800);
  if (c.game === "horde") await g.ask("horde.play()");
  else await click(c.game === "metro" ? ".acts button.main" : "button.go");
}

async function one(site: Site, c: Case, dir: string): Promise<Centre> {
  const v = VIEWS[c.view], g = await Game.open(site, v);
  try {
    await opens(g, c);
    await g.ask(LOOK);
    const seen = new Map<string, Found & { from: number; last: number }>();
    let most = 0, picture: string | undefined, event = 0;
    const start = performance.now();
    for (let now = 0; now < SECONDS; now = (performance.now() - start) / 1000) {
      if (PICK[c.game] && event === 0 && now > 4) await g.ask(`S.lay(${JSON.stringify(c.game)}, ${JSON.stringify(PICK[c.game])}); S.take()`), event = 1;
      if (c.game === "dungeon" && event === 1 && now > 8) await g.ask("S.boss()"), event = 2;
      const list = await g.ask(`middle(${ZONE.w}, ${ZONE.h})`) as { sel: string; text: string; box: Found["box"] }[] | null;
      const at = (performance.now() - start) / 1000;
      for (const e of list ?? []) {
        const had = seen.get(e.sel);
        if (!had) seen.set(e.sel, { ...e, seconds: 0.5, stays: false, from: at, last: at });
        else {
          if (at - had.last > 1.2) had.from = at;
          had.last = at, had.seconds = Math.max(had.seconds, Math.round((at - had.from + 0.5) * 2) / 2), had.text ||= e.text;
        }
      }
      if ((list?.length ?? 0) > most || (!picture && now > 6)) {
        most = Math.max(most, list?.length ?? 0), picture = `${c.id}.webp`;
        await g.ask(`zone(${ZONE.w}, ${ZONE.h}, true)`);
        await g.page.screenshot({ path: `${dir}${picture}`, type: "webp", quality: 70, captureBeyondViewport: false });
        await g.ask("zone(0, 0, false)");
      }
      await wait(400);
    }
    const elements = [...seen.values()].map(({ from: _, last: __, ...e }) => ({ ...e, stays: e.seconds >= STAYS })).sort((a, b) => b.seconds - a.seconds);
    return { elements, picture };
  } finally {
    // deno-lint-ignore no-explicit-any
    await (g.page as any).browserContext().close().catch(() => {});
  }
}

export async function captureCentre(list: Case[], dir: string, done: (c: Case, r: Centre) => Promise<void>): Promise<void> {
  await Deno.mkdir(dir, { recursive: true });
  let site: Site | null = null;
  try {
    for (const c of list) {
      site ??= await openSite();
      const r = await one(site, c, dir).catch((e): Centre => ({ elements: [], failed: String(e.message).split("\n")[0].slice(0, 200) }));
      await done(c, r);
      console.log(`  centre ${c.id} ${r.failed ? "✗ " + r.failed : `${r.elements.filter((e) => e.stays).length} restent, ${r.elements.filter((e) => !e.stays).length} passent`}`);
    }
  } finally {
    await site?.close();
  }
}

// ---- drawn in the scene itself: not in the DOM, so told from the code

const DRAWN: { games: string[]; what: string; file: string; find: RegExp }[] = [
  { games: ["horde"], what: "barres de vie des bâtisses, du cœur et des tourelles", file: "horde/show.ts", find: /this\.bar\(/ },
  { games: ["horde"], what: "chiffres des dégâts qui montent", file: "horde/show.ts", find: /\.number\(|s\.sign\(/ },
  { games: ["dungeon", "grand"], what: "barres de vie au-dessus des monstres", file: "beasts/herd.ts", find: /new Bar\(/ },
  { games: ["dungeon", "grand"], what: "emoji au-dessus des monstres", file: "beasts/herd.ts", find: /new Bubble\(/ },
  { games: ["mission"], what: "emoji au-dessus des gardiens", file: "stealth/draw.ts", find: /new Bubble\(/ },
  { games: ["fire"], what: "🆘 / 🙂 au-dessus des habitants", file: "fire/draw.ts", find: /new Bubble\(/ },
  { games: ["city"], what: "emoji au-dessus des gens", file: "city/view.ts", find: /new Bubble\(/ },
];
export async function drawnOver(app: string): Promise<{ games: string[]; what: string; where: string }[]> {
  const out = [];
  for (const d of DRAWN) {
    const lines = (await Deno.readTextFile(`${app}js/${d.file}`).catch(() => "")).split("\n");
    const at = lines.flatMap((l, i) => d.find.test(l) && !/private |^\s*\*/.test(l) ? [i + 1] : []);
    if (at.length) out.push({ games: d.games, what: d.what, where: `${d.file}:${at.join(",")}` });
  }
  return out;
}

if (import.meta.main) {
  const dir = await Deno.makeTempDir({ prefix: "centre-" });
  console.log(dir);
  await captureCentre(cases().filter((c) => Deno.args.includes(c.game)), `${dir}/`, (c, r) => (console.log(c.id, JSON.stringify(r.elements)), Promise.resolve()));
}

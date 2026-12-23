/**
 * The game played step by step like a player: only the mouse, the keys and what the screen shows. Each run goes on
 * from the last one (the browser storage is kept in <folder>/storage.json), so a long game is played in short parts.
 *   deno run -A --no-lock pas.ts <port> <folder of the pictures> <file of steps>
 * Steps, one per line: new | go | shot NAME | click X Y | rclick X Y | move X Y | hold X Y MS (left button held)
 * | drag X1 Y1 X2 Y2 [right] [shot NAME] | key CODE [MS] | down CODE | up CODE | wait MS | text CSS | btn LABEL | look
 */
import puppeteer from "npm:puppeteer-core@23";
import { wait } from "./lib.ts";

// the PC is often busy with other work: Edge is given more time to start than in lib.ts
const launch = () => puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, timeout: 120000, protocolTimeout: 240000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

const [port, out, file] = Deno.args;
const born = Date.now();
const steps = (await Deno.readTextFile(file)).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
const KEEP = `${out}/storage.json`;
const fresh = steps[0] === "new";
const stored = fresh ? "{}" : await Deno.readTextFile(KEEP).catch(() => "{}");
const b = await launch();
try {
  const p: any = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  await p.evaluateOnNewDocument((text: string) => {
    if (!sessionStorage.getItem("pas")) {
      localStorage.clear();
      for (const [k, v] of Object.entries(JSON.parse(text))) localStorage.setItem(k, v as string);
      sessionStorage.setItem("pas", "1");
    }
    // every short message of the screen is kept, so that none is missed between two looks
    const said: string[] = (globalThis as any).__said = [];
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) {
        const el = n as HTMLElement;
        if (el.nodeType === 1 && /msg|toast|message|flash|banner|moment|bubble/i.test(el.className?.toString?.() ?? "")) {
          const t = el.textContent?.trim().replace(/\s+/g, " ");
          if (t && !said.includes(t)) said.push(t);
        }
      }
    }).observe(document, { childList: true, subtree: true });
  }, stored);
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await p.waitForFunction(() => document.querySelector("button"), { timeout: 100000 });
  await wait(3000);
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` });
  const visible = (css: string) => p.evaluate((css: string) => [...document.querySelectorAll(css)].filter((e: any) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e: any) => e.innerText.replace(/\s*\n+\s*/g, " | ")), css);
  const look = async () => {
    const r = await p.evaluate(() => {
      const card = document.querySelector(".jeu-tuto") as any, a = document.querySelector(".jeu-tuto-arrow") as any;
      const said = (globalThis as any).__said.splice(0);
      return { card: card && !card.hidden ? card.innerText.replace(/\s*\n+\s*/g, " | ") : null, arrow: a && !a.hidden ? a.style.transform.match(/translate\((-?\d+)px, (-?\d+)px\)/)?.slice(1).join(",") : null, said };
    });
    console.log("LOOK", JSON.stringify(r));
  };
  const press = async (code: string, ms = 80) => {
    await p.keyboard.down(code);
    await wait(ms);
    await p.keyboard.up(code);
  };
  const keep = async () => {
    await p.evaluate(() => dispatchEvent(new Event("pagehide")));
    await wait(300);
    await Deno.writeTextFile(KEEP, await p.evaluate(() => JSON.stringify({ ...localStorage })));
  };
  console.log("loaded after", Math.round((Date.now() - born) / 1000), "s");
  const run = async (line: string) => {
    const [cmd, ...a] = line.split(/\s+/), n = a.map(Number);
    if (cmd === "new" || cmd === "go") return;
    if (cmd === "tuto") {
      KEEPN = a[1] ?? "1";
      return await tuto(n[0]);
    }
    if (cmd === "shot") await shot(a[0]);
    else if (cmd === "wait") await wait(n[0]);
    else if (cmd === "look") await look();
    else if (cmd === "move") await p.mouse.move(n[0], n[1], { steps: 4 });
    else if (cmd === "click" || cmd === "rclick") {
      await p.mouse.move(n[0], n[1], { steps: 4 });
      await wait(150);
      await p.mouse.click(n[0], n[1], { button: cmd === "click" ? "left" : "right", delay: 60 });
      await wait(500);
    } else if (cmd === "hold") {
      await p.mouse.move(n[0], n[1], { steps: 4 });
      await wait(150);
      await p.mouse.down();
      await wait(n[2]);
      await p.mouse.up();
      await wait(300);
    } else if (cmd === "drag") {
      const button = a.includes("right") ? "right" : "left", at = a.indexOf("shot");
      await p.mouse.move(n[0], n[1], { steps: 3 });
      await wait(200);
      await p.mouse.down({ button });
      await wait(150);
      await p.mouse.move(n[2], n[3], { steps: 20 });
      await wait(700);
      if (at >= 0) await shot(a[at + 1]);
      await p.mouse.up({ button });
      await wait(700);
    } else if (cmd === "key") await press(a[0], n[1] || 80), await wait(400);
    else if (cmd === "down") await p.keyboard.down(a[0]);
    else if (cmd === "up") await p.keyboard.up(a[0]);
    else if (cmd === "text") console.log("TEXT", a.join(" "), JSON.stringify(await visible(a.join(" "))));
    else if (cmd === "btn") {
      // a player clicks what he reads: the first visible button that starts with these words
      const label = a.join(" ");
      await p.waitForFunction((label: string) => [...document.querySelectorAll("button")].some((x: any) => x.getClientRects().length && x.innerText.trim().startsWith(label)), { timeout: 45000 }, label).catch(() => {});
      const at = await p.evaluate((label: string) => {
        const el = [...document.querySelectorAll("button")].find((x: any) => x.getClientRects().length && x.innerText.replace(/\s+/g, " ").trim().startsWith(label));
        if (!el) return null;
        el.scrollIntoView({ block: "nearest" });
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, off: (el as HTMLButtonElement).disabled };
      }, label);
      if (at?.off) {
        const t = Date.now();
        await p.waitForFunction((label: string) => [...document.querySelectorAll("button")].some((x: any) => x.innerText.trim().startsWith(label) && !x.disabled), { timeout: 100000 }, label).catch(() => {});
        console.log("GREYED", label, "for", Math.round((Date.now() - t) / 1000), "s");
        await shot(`grise-${label.split(" ")[0]}`);
        await wait(500);
        at.off = !(await p.evaluate((label: string) => [...document.querySelectorAll("button")].some((x: any) => x.innerText.trim().startsWith(label) && !x.disabled), label));
      }
      console.log("BTN", label, at ? (at.off ? "greyed" : "clicked") : "NOT FOUND");
      if (at) await p.mouse.click(at.x, at.y, { delay: 60 }), await wait(700);
    } else if (cmd === "scroll") {
      await p.mouse.move(800, 450);
      await p.mouse.wheel({ deltaY: n[0] });
      await wait(500);
    } else if (cmd === "arrow") {
      // follow the arrow of the tutorial as a player: walk toward it while it is far, then hold the click under it
      const end = Date.now() + (n[0] || 20000);
      while (Date.now() < end) {
        const at = await p.evaluate(() => {
          const a = document.querySelector(".jeu-tuto-arrow") as any;
          const m = a && !a.hidden && a.style.transform.match(/translate\((-?\d+)px, (-?\d+)px\)/);
          return m ? { x: +m[1], y: +m[2], far: a.classList.contains("far"), card: (document.querySelector(".jeu-tuto .head") as any)?.innerText } : null;
        });
        if (!at) break;
        if (at.far || Math.hypot(at.x - 800, at.y - 450) > 260) {
          const keys = [at.x > 860 ? "KeyD" : at.x < 740 ? "KeyA" : "", at.y > 500 ? "KeyS" : at.y < 400 ? "KeyW" : ""].filter(Boolean);
          for (const k of keys) await p.keyboard.down(k);
          await wait(900);
          for (const k of keys) await p.keyboard.up(k);
          await wait(200);
        } else {
          await p.mouse.move(at.x, at.y + (n[1] || 35), { steps: 3 });
          await p.mouse.down();
          await wait(3500);
          await p.mouse.up();
          await wait(300);
          break;
        }
      }
    } else if (cmd !== "serve") console.log("UNKNOWN", line);
  };
  // "tuto MS": follows the tutorial card to the letter, like somebody who knows nothing; every new card is timed and shot
  let seen = 0, lastCard = "";
  const tuto = async (ms: number) => {
    const end = Date.now() + ms;
    let tries = 0;
    while (Date.now() < end) {
      const c = await p.evaluate(() => {
        const card = document.querySelector(".jeu-tuto") as any;
        const light = [...document.querySelectorAll("style")].map((e) => e.textContent ?? "").find((t) => t.includes("tuto-mark")) ?? "";
        return card && !card.hidden ? { title: card.querySelector(".head b")?.textContent ?? "", text: card.querySelector("p")?.textContent ?? "", count: card.querySelector(".head span")?.textContent ?? "", keys: [...card.querySelectorAll("kbd")].map((k: any) => k.textContent), light: light.split("{")[0].trim(), arrow: !(document.querySelector(".jeu-tuto-arrow") as any).hidden } : null;
      });
      if (!c) break;
      const id = `${c.title} / ${c.text}`;
      if (id !== lastCard) {
        lastCard = id;
        tries = 0;
        console.log("CARD", Math.round((Date.now() - born) / 1000), "s", JSON.stringify(c), JSON.stringify(await p.evaluate(() => (globalThis as any).__said.splice(0))));
        await shot(`t${KEEPN}-${String(++seen).padStart(2, "0")}`);
      } else if (++tries === 8) console.log("STUCK on", id, JSON.stringify(await p.evaluate(() => (globalThis as any).__said.slice(-4))));
      if (tries > 14) break;
      const t = c.text;
      if (/flèches/.test(t)) await press("KeyD", 2500);
      else if (/Appuie sur|Ouvre les/.test(t)) {
        const key = /Appuie sur (\S)|avec (\S)/.exec(t)?.[1] ?? "B";
        if (key === "C") {
          console.log("NEEDS path by hand");
          break;
        }
        const open = await p.evaluate(() => !!document.querySelector(".jeu-bag:not([hidden])"));
        if (!open) await press(`Key${key}`), await wait(700);
        await shot(`t${KEEPN}-menu-${seen}`);
        for (const css of c.light.split(",").map((x: string) => x.trim()).filter(Boolean)) {
          const el = await p.$(css);
          const box = el && await el.boundingBox();
          console.log("LIT", css, box ? "clicked" : "NOT VISIBLE");
          if (box) await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { delay: 60 }), await wait(600);
        }
        if (/corde|hache/i.test(c.title + t)) await wait(3000), await press("KeyE"), await wait(500);
      } else if (/Clique sur l'herbe|Clique près|Pose-le/.test(t)) {
        const spots = [[980, 520], [620, 520], [1040, 380], [560, 360], [800, 640], [1150, 560], [450, 560], [800, 240], [1250, 350], [350, 300]];
        const [x, y] = spots[tries % spots.length];
        await p.mouse.move(x, y, { steps: 3 });
        await wait(500);
        await shot(`t${KEEPN}-ghost-${seen}`);
        await p.mouse.click(x, y, { delay: 60 });
        await wait(900);
      } else if (c.arrow) await run("arrow 25000");
      else await wait(2500);
      await wait(700);
    }
  };
  let KEEPN = "1";
  for (const line of steps) await run(line);
  await look();
  await keep();
  // "serve": the page stays open and plays the next files of steps (<folder>/next.txt) until its time is nearly over
  if (steps.includes("serve")) {
    console.log("SERVING");
    while (Date.now() - born < 275_000) {
      const more = await Deno.readTextFile(`${out}/next.txt`).catch(() => "");
      if (!more) {
        await wait(500);
        continue;
      }
      await Deno.remove(`${out}/next.txt`);
      if (more.trim() === "stop") break;
      for (const line of more.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))) await run(line);
      await look();
      await keep();
      console.log("DONE", Math.round((Date.now() - born) / 1000), "s");
    }
  }
} finally {
  await b.close();
}

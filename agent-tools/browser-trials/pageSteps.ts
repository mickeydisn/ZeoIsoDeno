/**
 * Opens a page (trial page, mockup, app), runs named scripts in it one after the other and pictures each; reports errors and overflows.
 * Command: deno run -A --no-lock --no-check agent-tools/browser-trials/pageSteps.ts <url> <out folder> ["name=js"...]  (SIZE=1440x900, SHOTS=0)
 * Output: <out folder>/<name>.png, the page errors and, for each step, the elements wider than their box.
 */
import { launchBrowser, wait } from "./browser.ts";

const [url, out, ...steps] = Deno.args, [width, height] = (Deno.env.get("SIZE") ?? "1440x900").split("x").map(Number);
if (!url || !out) throw new Error('usage: pageSteps.ts <url> <out folder> ["name=js"...]');
Deno.mkdirSync(out, { recursive: true });
const WIDE = `[...document.querySelectorAll("body *")].filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX === "visible")
  .slice(0, 8).map((x) => x.tagName + "." + [...x.classList].join(".") + " +" + (x.scrollWidth - x.clientWidth))`;

const browser = await launchBrowser();
try {
  const page = await browser.newPage(), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 400)));
  await page.setViewport({ width, height });
  await page.goto(url, { waitUntil: "load", timeout: 90_000 });
  await wait(1500);
  for (const step of steps.length ? steps : ["page=0"]) {
    const i = step.indexOf("="), name = step.slice(0, i);
    try {
      await page.evaluate(step.slice(i + 1));
    } catch (e) {
      console.log(name, String(e).slice(0, 300));
    }
    await wait(500);
    const wide = await page.evaluate(WIDE) as string[];
    if (wide.length) console.log(name, "overflow:", wide.join(", "));
    if (Deno.env.get("SHOTS") !== "0") await page.screenshot({ path: `${out}/${name}.png` as `${string}.png` });
  }
  console.log(errors.length ? [...new Set(errors)].slice(0, 5).join("\n") : "no page error");
} finally {
  await browser.close();
}

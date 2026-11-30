// The /play page: screenshots at five sizes, and the things that must hold: every picture loads, no
// sideways scroll, the line drags and takes the arrow keys, nothing overlaps, and where links go.
//
//   PLAY_BASE=http://localhost:3105 node docs/play/lighthouse/scripts/play-home.mjs <outDir>

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { BASE, launch, sleep, testPage } from "./common.mjs";

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const browser = await launch(["--use-angle=d3d11"]);
const SIZES = [
	["phone", null],
	["small", { width: 320, height: 568, hasTouch: true, isMobile: true }],
	["tablet", { width: 820, height: 1180 }],
	["pc", { width: 1440, height: 900 }],
	["wide", { width: 1920, height: 1080 }],
];
for (const [name, viewport] of SIZES) {
	const { page } = await testPage(browser, viewport ? { viewport } : {});
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
	page.on("response", (r) => r.status() >= 400 && !/\/api\/play|_vercel/.test(r.url()) && errors.push(`${r.status()} ${r.url()}`));
	await page.goto(`${BASE}/play`, { waitUntil: "networkidle2", timeout: 120000 });
	await sleep(3200);
	await page.screenshot({ path: join(dir, `${name}_top.png`) });
	const at = () => page.$eval(".ph-hero", (e) => e.style.getPropertyValue("--at"));
	const out = { name, start: await at() };
	const box = await (await page.$(".ph-grip")).boundingBox();
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 60, y, { steps: 5 });
	await page.mouse.up();
	out.dragged = await at();
	await page.focus(".ph-range");
	await page.keyboard.press("ArrowRight");
	out.key = await at();
	out.sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
	out.overlap = await page.evaluate(() => {
		const r = (s) => document.querySelector(s).getBoundingClientRect();
		return { titleBar: r(".ph-title").top < r(".ph-bar").bottom, gripTitle: innerWidth <= 800 && r(".ph-grip").bottom > r(".ph-title").top, noteButtons: r(".ph-note").top < r(".ph-actions").bottom };
	});
	await page.evaluate(async () => {
		for (let p = 0; p < document.body.scrollHeight; p += 300) {
			window.scrollTo(0, p);
			await new Promise((res) => setTimeout(res, 120));
		}
		window.scrollTo(0, 0);
	});
	await sleep(1500);
	out.brokenPictures = await page.$$eval("img", (l) => l.filter((i) => !i.naturalWidth).map((i) => i.currentSrc || i.src));
	out.links = await page.$$eval("main a", (l) => l.map((a) => `${a.textContent.trim().slice(0, 16)}>${new URL(a.href).pathname}`));
	out.under44 = await page.$$eval("main a, main button", (l) => l.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim().slice(0, 20)));
	await page.screenshot({ path: join(dir, `${name}_full.png`), fullPage: true });
	out.errors = errors;
	console.log(JSON.stringify(out));
	await page.close();
}
await browser.close();

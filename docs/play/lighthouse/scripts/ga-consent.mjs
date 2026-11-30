// Google Analytics consent, on a build made with NEXT_PUBLIC_GA_ID=G-TEST12345. Every request to
// Google is caught and answered here, so nothing reaches Google.
//
//   PLAY_BASE=http://localhost:3105 node docs/play/lighthouse/scripts/ga-consent.mjs <outDir>

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { BASE, SLUG, launch, sleep } from "./common.mjs";

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const browser = await launch(["--use-angle=d3d11"]);
const BAR = 'aside[aria-label="Google Analytics"]';

async function open(setup) {
	const ctx = await browser.createBrowserContext();
	const page = await ctx.newPage();
	await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
	const google = [];
	await page.setRequestInterception(true);
	page.on("request", (r) => {
		if (/google|doubleclick/.test(new URL(r.url()).host)) {
			google.push(r.url());
			r.respond({ status: 200, contentType: "application/javascript", body: "" });
		} else r.continue();
	});
	if (setup) await page.evaluateOnNewDocument(setup);
	const go = async (path) => {
		await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 120000 });
		await sleep(3500);
	};
	const bar = async () => !!(await page.$(BAR));
	const press = async (text) => {
		await page.evaluate((s, t) => [...document.querySelectorAll(`${s} button`)].find((b) => b.textContent === t).click(), BAR, text);
		await sleep(1200);
	};
	// What was handed to gtag: the last page views and events.
	const sent = () => page.evaluate(() => (window.dataLayer || []).map((a) => [a[0], typeof a[1] === "string" ? a[1] : "", JSON.stringify(a[2] || (typeof a[1] === "object" ? a[1] : {}))].join(" ")));
	return { page, google, go, bar, press, sent, close: () => ctx.close() };
}

const results = [];
const check = (name, ok, extra = "") => results.push(`${ok ? "pass" : "FAIL"}  ${name}${extra ? `  ${extra}` : ""}`);

{
	const t = await open();
	await t.go("/play?c=SECRET1&utm_source=ig");
	check("asks on /play", await t.bar());
	check("nothing to Google before an answer", t.google.length === 0);
	await t.page.screenshot({ path: join(dir, "banner.png") });
	await t.press("No");
	check("No: the question goes, nothing to Google", !(await t.bar()) && t.google.length === 0);
	await t.go("/play");
	check("No is remembered", !(await t.bar()) && t.google.length === 0);
	await t.close();
}
{
	const t = await open();
	await t.go("/play?c=SECRET1&utm_source=ig&token=SECRET2");
	await t.press("Allow");
	check("Allow loads Google's script once", t.google.filter((u) => u.includes("gtag/js")).length === 1);
	const log = (await t.sent()).join("\n");
	check("a page view is sent", /event page_view/.test(log));
	check("utm kept, code and token stripped", /utm_source=ig/.test(log) && !/SECRET/.test(log));
	await t.page.evaluate(() => document.querySelector('.ph-nav a[href="/play/daily"]').click());
	await sleep(6000);
	const log2 = (await t.sent()).join("\n");
	check("a tap is sent as play_cta_click", /play_cta_click/.test(log2));
	check("next page counted once", (log2.match(/event page_view/g) || []).length === 2, String((log2.match(/event page_view/g) || []).length));
	await t.go("/privacy");
	check("privacy page shows it is on", (await t.page.evaluate(() => document.body.innerText)).includes("Google Analytics is on for you"));
	await t.page.evaluate(() => {
		document.cookie = "_ga=1; path=/";
		[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Turn it off")).click();
	});
	await sleep(1000);
	check("turning it off clears its cookies and stops it", await t.page.evaluate(() => !document.cookie.includes("_ga=") && window["ga-disable-G-TEST12345"] === true));
	await t.close();
}
{
	const t = await open(() => localStorage.setItem("ga-choice", "yes"));
	await t.go("/play/unlock?token=SECRET3");
	check("never loads on an email link page", t.google.length === 0);
	await t.close();
}
{
	const t = await open(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true }));
	await t.go("/play");
	check("Global Privacy Control: no question, no Google", !(await t.bar()) && t.google.length === 0);
	await t.close();
}
{
	const t = await open();
	await t.go(`/play/${SLUG}`);
	check("no question inside a level", !(await t.bar()));
	await t.close();
}
{
	const t = await open();
	await t.go("/admin/login");
	check("no question on admin", !(await t.bar()) && t.google.length === 0);
	await t.close();
}
console.log(results.join("\n"));
await browser.close();

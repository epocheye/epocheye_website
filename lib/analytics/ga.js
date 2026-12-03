// Google Analytics 4. Visitors in the EU, the EEA, the UK and Switzerland are asked first and nothing
// is requested from Google before they press Allow (app/api/public/region). Everyone else is counted
// from the start and can turn it off on the privacy page. Never with Do Not Track or Global Privacy
// Control on. A choice made is kept in localStorage.

// The measurement id is public (every visitor's browser sends it); NEXT_PUBLIC_GA_ID overrides it.
const raw = process.env.NEXT_PUBLIC_GA_ID || "G-70MS8FTB41";
export const GA_ID = /^G-[A-Z0-9]{4,16}$/.test(raw) ? raw : "";

const KEY = "ga-choice"; // "yes" | "no"
const CHANGED = "ga-choice-changed";

// The admin screens, the dashboard and the private email links are never counted.
const SKIP = /^\/(admin|dashboard|play\/admin|play\/unlock)(\/|$)/;

export function gaAllowedHere(path) {
	return !SKIP.test(path || "");
}

export function privacySignal() {
	return navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";
}

export function gaChoice() {
	try {
		return window.localStorage.getItem(KEY);
	} catch {
		return null;
	}
}

// Whether this visitor must be asked first, by where they are. Asked once per visit; if the
// answer cannot be had, we ask.
export async function mustAsk() {
	try {
		const kept = window.sessionStorage.getItem("ga-ask");
		if (kept) return kept === "1";
	} catch {
		// No storage: ask the server each time.
	}
	let ask = true;
	try {
		const r = await fetch("/api/public/region", { cache: "no-store" });
		if (r.ok) ask = (await r.json()).ask !== false;
	} catch {
		ask = true;
	}
	try {
		window.sessionStorage.setItem("ga-ask", ask ? "1" : "0");
	} catch {
		// Fine.
	}
	return ask;
}

// The choice in force: the one made, else "ask" where consent comes first, else "yes".
export async function gaStart() {
	return gaChoice() || ((await mustAsk()) ? "ask" : "yes");
}

export function setGaChoice(value) {
	try {
		window.localStorage.setItem(KEY, value);
	} catch {
		// No storage: the choice lasts as long as this page.
	}
	window.dispatchEvent(new CustomEvent(CHANGED, { detail: value }));
}

export function onGaChoice(fn) {
	const listen = (e) => fn(e.detail);
	window.addEventListener(CHANGED, listen);
	return () => window.removeEventListener(CHANGED, listen);
}

// What Google is told the page is: the address with only its utm tags. Unlock links carry a private
// token and arrivals can carry a creator code, and neither may leave the site.
function cleanUrl(href) {
	const u = new URL(href);
	const keep = new URLSearchParams();
	for (const [k, v] of u.searchParams) if (/^utm_/.test(k)) keep.set(k, v);
	const q = keep.toString();
	return `${u.origin}${u.pathname}${q ? `?${q}` : ""}`;
}

function cleanReferrer() {
	try {
		return document.referrer ? cleanUrl(document.referrer) : "";
	} catch {
		return "";
	}
}

// One page view per page. Google's tag counts the page it loads on by itself (send_page_view:false
// does not stop it), so we send a view only when the visitor moves to another page inside the site.
// The private parts of that first address (ref, c, t) are removed by the "Redact data" setting of the
// web stream in Google Analytics.
let counted = null;

export function gaPage() {
	if (!window.gtag) return;
	const path = window.location.pathname;
	if (path === counted) return;
	counted = path;
	const page = { page_location: cleanUrl(window.location.href), page_title: document.title };
	window.gtag("set", page);
	window.gtag("event", "page_view", page);
}

export function startGa(id) {
	window[`ga-disable-${id}`] = false;
	if (window.gtag) return;
	counted = window.location.pathname; // Google's tag counts this page itself.
	window.dataLayer = window.dataLayer || [];
	window.gtag = function gtag() {
		window.dataLayer.push(arguments); // gtag.js reads the arguments object, not an array
	};
	window.gtag("js", new Date());
	const config = { page_location: cleanUrl(window.location.href), page_referrer: cleanReferrer() };
	window.gtag("set", config);
	window.gtag("config", id, { ...config, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
	const s = document.createElement("script");
	s.async = true;
	s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
	document.head.appendChild(s);
}

// Stops sending at once and, when the visitor turned it off, removes the cookies it set.
export function stopGa(id, forget = true) {
	window[`ga-disable-${id}`] = true;
	if (!forget) return;
	const host = window.location.hostname;
	const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
	for (const c of document.cookie.split(";")) {
		const name = c.split("=")[0].trim();
		if (!/^_ga(_|$)/.test(name)) continue;
		for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
	}
}

// One event, when Google Analytics is running for this visitor. Never throws.
export function gaEvent(name, params = {}) {
	try {
		if (typeof window === "undefined" || !window.gtag || !GA_ID || window[`ga-disable-${GA_ID}`]) return;
		const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ""));
		window.gtag("event", name, clean);
	} catch {
		// Analytics must never break the page.
	}
}

"use client";

// Starts Google Analytics (lib/analytics/ga.js). In the EU, the EEA, the UK and Switzerland it asks
// once first and starts only on Allow; elsewhere it starts at once. The question never appears
// inside a game level, where it would cover the controls: a player there who has not been asked is
// simply not counted there.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition, useEffect, useState } from "react";
import { gaAllowedHere, gaPage, gaStart, onGaChoice, privacySignal, setGaChoice, startGa, stopGa } from "@/lib/analytics/ga";

const PLAY_PAGES = new Set(["daily", "vote", "leaderboards", "privacy", "unlock", "c"]);
const inLevel = (path) => {
	const m = /^\/play\/([^/]+)/.exec(path || "");
	return !!m && !PLAY_PAGES.has(m[1]);
};

export default function GoogleAnalytics({ id }) {
	const path = usePathname();
	const here = gaAllowedHere(path);
	const [choice, setChoice] = useState("unknown"); // unknown | ask | yes | no

	useEffect(() => {
		if (privacySignal()) return undefined;
		let live = true;
		gaStart().then((c) => live && startTransition(() => setChoice(c)));
		const off = onGaChoice((v) => setChoice(v));
		return () => {
			live = false;
			off();
		};
	}, []);

	useEffect(() => {
		if (choice === "yes" && here) {
			startGa(id);
			gaPage();
		} else if (window.gtag) {
			// Turned off: stop and clear its cookies. On a page that is never counted: only stop.
			stopGa(id, choice !== "yes");
		}
	}, [choice, here, id, path]);

	if (choice !== "ask" || !here || inLevel(path)) return null;
	return (
		<aside
			aria-label="Google Analytics"
			className="fixed inset-x-3 top-3 z-[80] font-[family-name:var(--font-geist-sans)] sm:left-auto sm:top-auto sm:bottom-3 flex sm:max-w-md flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-white/20 bg-[#0d0d0d] px-5 py-4 text-sm leading-relaxed text-white/85"
		>
			<p className="min-w-[220px] flex-1">
				May we count your visit with Google Analytics? It sets cookies.{" "}
				<Link href="/privacy" className="underline underline-offset-4">
					Privacy
				</Link>
			</p>
			<div className="flex gap-2">
				<button type="button" className="min-h-11 rounded-full border border-white/40 px-5 text-white" onClick={() => setGaChoice("no")}>
					No
				</button>
				<button type="button" className="min-h-11 rounded-full border border-white/40 px-5 text-white" onClick={() => setGaChoice("yes")}>
					Allow
				</button>
			</div>
		</aside>
	);
}

// On the privacy page: what was chosen, and a button to change it.
export function GaChoice() {
	const [choice, setChoice] = useState(null);
	useEffect(() => {
		let live = true;
		if (privacySignal()) startTransition(() => setChoice("signal"));
		else gaStart().then((c) => live && startTransition(() => setChoice(c)));
		const off = onGaChoice((v) => setChoice(v));
		return () => {
			live = false;
			off();
		};
	}, []);
	if (!choice) return null;
	if (choice === "signal") return <p className="mt-4">Your browser sends a do not track signal, so Google Analytics is off for you.</p>;
	const on = choice === "yes";
	return (
		<p className="mt-4">
			Google Analytics is {on ? "on" : "off"} for you.{" "}
			<button type="button" className="underline underline-offset-4" onClick={() => setGaChoice(on ? "no" : "yes")}>
				Turn it {on ? "off" : "on"}
			</button>
		</p>
	);
}

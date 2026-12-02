"use client";

// Share a Play page: the phone's own share sheet where there is one, and WhatsApp, X, Facebook,
// LinkedIn, email and a copied link everywhere. The address shared is the page's own, without its
// query (no creator codes or debug flags travel with it).

import { useState, useSyncExternalStore } from "react";
import { track } from "@/lib/play/api";

const TEXT = "Epocheye Play: a free history game. Rebuild a lost monument from its evidence.";

function pageUrl() {
	return `${window.location.origin}${window.location.pathname}`;
}

const PLACES = [
	["WhatsApp", (u) => `https://wa.me/?text=${encodeURIComponent(`${TEXT} ${u}`)}`],
	["X", (u) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(TEXT)}&url=${encodeURIComponent(u)}`],
	["Facebook", (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`],
	["LinkedIn", (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`],
	["Email", (u) => `mailto:?subject=${encodeURIComponent("Epocheye Play")}&body=${encodeURIComponent(`${TEXT}\n\n${u}`)}`],
];

async function copy(url) {
	try {
		await navigator.clipboard.writeText(url);
		return "Link copied. Paste it anywhere.";
	} catch {
		return url;
	}
}

// The single button (the /play hero): the share sheet, or the link copied where there is none.
export function ShareButton({ className = "ps-btn is-line", where }) {
	const [note, setNote] = useState("");
	const share = async () => {
		const url = pageUrl();
		track("share", { props: { what: "page", where } });
		if (navigator.share) {
			try {
				await navigator.share({ title: "Epocheye Play", text: TEXT, url });
				return;
			} catch (err) {
				if (err?.name === "AbortError") return;
			}
		}
		setNote(await copy(url));
	};
	return (
		<>
			<button type="button" className={className} onClick={share}>
				Share
			</button>
			{note ? (
				<span className="ps-share-note" role="status">
					{note}
				</span>
			) : null}
		</>
	);
}

const noop = () => () => {};

// The row in the footer of every Play page.
export default function ShareRow() {
	const [note, setNote] = useState("");
	// The phone's own sheet reaches every app on it; most desktops have none, so no button there.
	const canSheet = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
	const go = (name, make) => {
		const url = pageUrl();
		track("share", { props: { what: "page", where: "footer", to: name.toLowerCase() } });
		const link = make(url);
		if (link.startsWith("mailto:")) window.location.assign(link);
		else window.open(link, "_blank", "noopener,noreferrer");
	};
	const copyLink = async () => {
		const url = pageUrl();
		track("share", { props: { what: "page", where: "footer", to: "copy" } });
		setNote(await copy(url));
	};
	const sheet = async () => {
		const url = pageUrl();
		track("share", { props: { what: "page", where: "footer", to: "sheet" } });
		try {
			await navigator.share({ title: "Epocheye Play", text: TEXT, url });
		} catch {
			// Closed, or not allowed: the other buttons are still there.
		}
	};
	return (
		<div className="ps-share">
			<p className="ps-share-title">Share Epocheye Play</p>
			<div className="ps-share-row">
				{canSheet ? (
					<button type="button" className="ps-share-btn is-sheet" onClick={sheet}>
						More apps
					</button>
				) : null}
				{PLACES.map(([name, make]) => (
					<button key={name} type="button" className="ps-share-btn" onClick={() => go(name, make)}>
						{name}
					</button>
				))}
				<button type="button" className="ps-share-btn" onClick={copyLink}>
					Copy link
				</button>
			</div>
			{note ? (
				<p className="ps-share-note" role="status">
					{note}
				</p>
			) : null}
		</div>
	);
}

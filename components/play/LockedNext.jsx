"use client";

// The cliffhanger at the end of a story: the next site, locked. The player sees that something is
// there (a dim picture of its scan, its name) but cannot play it or see it clearly yet. Two ways
// on: share it, or get in a week early by email. Used on both end screens (Story view and the
// open world). Styles: app/play/play.css (.locked-next).
//
// The next site is the first locked site in the registry that is being built, else the first one
// coming. A picture is shown only for a site that has one in public/play/teasers/ (made with
// tools/play/teaser/render_scan.mjs from a scan we already have); without one the card is text.

import NextImage from "next/image";
import { useEffect, useState } from "react";
import EmailSheet from "@/components/play/EmailSheet";
import { usePlayFeatures } from "@/components/play/PlayFeatures";
import { flush, track } from "@/lib/play/api";
import { emailStatus } from "@/lib/play/community";
import { LOCKED_LABELS, lockedSites } from "@/lib/play/sites";

const TEASERS = { "konark-sun-temple": "/play/teasers/konark-sun-temple.webp" };

function nextSite() {
	const locked = lockedSites();
	return locked.find((s) => s.status === "building") || locked[0] || null;
}

// from: the site just finished ({ slug, name, line? }); line, when given, opens the shared text.
// view: "story" | "world".
export default function LockedNext({ from, view }) {
	const features = usePlayFeatures();
	const [next] = useState(nextSite);
	const [email, setEmail] = useState(null); // null until known: "none", "pending" or "confirmed"
	const [open, setOpen] = useState(false);
	const [note, setNote] = useState("");

	useEffect(() => {
		if (!features.email) return undefined;
		let live = true;
		emailStatus().then((r) => {
			if (live) setEmail(r.ok ? r.email : "none");
		});
		return () => {
			live = false;
		};
	}, [features.email]);

	if (!next) return null;
	const picture = TEASERS[next.slug] || null;

	const share = async () => {
		const url = `${window.location.origin}/play/${from.slug}${view === "world" ? "/world" : ""}`;
		const text = `${from.line || `I just finished ${from.name} on Epocheye Play.`} ${next.name} is next, and it is still locked. Play this one first.`;
		track("share", { site: from.slug, props: { what: "locked_next", next: next.slug, view } });
		flush();
		if (navigator.share) {
			try {
				await navigator.share({ title: `Epocheye Play: ${from.name}`, text, url });
				return;
			} catch (err) {
				if (err?.name === "AbortError") return;
			}
		}
		try {
			await navigator.clipboard.writeText(`${text} ${url}`);
			setNote("Link copied. Paste it anywhere.");
		} catch {
			setNote(url);
		}
	};
	const early = () => {
		track("cta_click", { site: from.slug, props: { cta: "locked_next_early", next: next.slug, view } });
		setOpen(true);
	};

	return (
		<section className={`locked-next is-${view}`} aria-label={`Up next: ${next.name}, locked`}>
			<div className="locked-next-pic">
				{picture ? <NextImage src={picture} alt="" fill sizes="(max-width: 600px) 100vw, 520px" /> : null}
				<span className="locked-next-lock" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8">
						<rect x="5" y="11" width="14" height="10" rx="2" />
						<path d="M8 11V8a4 4 0 0 1 8 0v3" />
					</svg>
					Locked
				</span>
			</div>
			<div className="locked-next-body">
				<p className="locked-next-kicker">Up next</p>
				<h3 className="locked-next-name">{next.name}</h3>
				<p className="locked-next-line">
					{next.place ? `${next.place}. ` : ""}
					{LOCKED_LABELS[next.status] || "Coming"}. You cannot play it yet.
				</p>
				<div className="locked-next-actions">
					<button type="button" className="locked-next-btn is-hot" onClick={share}>
						{view === "world" ? "Share it" : "Tell a friend"}
					</button>
					{features.email && email === "none" ? (
						<button type="button" className="locked-next-btn" onClick={early}>
							Get in a week early
						</button>
					) : null}
				</div>
				{features.email && email === "pending" ? <p className="locked-next-note">Open the link we emailed you and tap Confirm. You will be told first.</p> : null}
				{features.email && email === "confirmed" ? <p className="locked-next-note">You are on the list. You will play it a week before everyone else.</p> : null}
				{note ? (
					<p className="locked-next-note" role="status">
						{note}
					</p>
				) : null}
			</div>
			{open ? <EmailSheet reason="early" onClose={() => setOpen(false)} onSent={() => setEmail("pending")} /> : null}
		</section>
	);
}

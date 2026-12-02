"use client";

// The bar on every Play web page: the brand, the pages, and Play. On a phone the pages sit in a
// full-screen menu.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import HomeLink from "@/components/play/home/HomeLink";
import { toTop } from "@/components/play/site/FootLinks";

export default function SiteNav({ links, play, site = null }) {
	const path = usePathname();
	const [open, setOpen] = useState(false);
	const [solid, setSolid] = useState(false);

	useEffect(() => {
		const onScroll = () => setSolid(window.scrollY > 24);
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	useEffect(() => {
		if (!open) return undefined;
		const onKey = (e) => e.key === "Escape" && setOpen(false);
		window.addEventListener("keydown", onKey);
		document.documentElement.style.overflow = "hidden";
		return () => {
			window.removeEventListener("keydown", onKey);
			document.documentElement.style.overflow = "";
		};
	}, [open]);

	return (
		<header className={`ps-nav${solid || open ? " is-solid" : ""}${open ? " is-open" : ""}`}>
			<Link href="/play" className="ps-brand" onClick={(e) => {
					setOpen(false);
					toTop(e, "/play", path);
				}}>
				Epocheye Play
			</Link>
			{links.length ? (
				<nav className="ps-links" id="ps-links" aria-label="Play pages">
					{links.map((l) => (
						<HomeLink key={l.href} href={l.href} cta={`home_${l.href.split("/").pop()}`} onNavigate={() => setOpen(false)}>
							{l.text}
						</HomeLink>
					))}
				</nav>
			) : null}
			{play ? (
				<HomeLink href={play} cta="nav_play" site={site} className="ps-btn is-small">
					Play
				</HomeLink>
			) : null}
			{links.length ? (
				<button type="button" className="ps-burger" aria-expanded={open} aria-controls="ps-links" onClick={() => setOpen(!open)}>
					{open ? "Close" : "Menu"}
				</button>
			) : null}
		</header>
	);
}

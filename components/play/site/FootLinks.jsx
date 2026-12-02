"use client";

// The links in the Play footer. A link to the page you are on takes you back to its top (a plain
// link to the same address does nothing). The Epocheye home page is opened as a fresh page: it has
// its own loading screen and scrolling, and a link inside the app kept the scroll of the page you
// left, so it opened at the bottom.

import Link from "next/link";
import { usePathname } from "next/navigation";

export function toTop(e, href, path) {
	if (href !== path) return;
	e.preventDefault();
	window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export default function FootLinks({ links }) {
	const path = usePathname();
	return (
		<div className="ps-foot-links">
			{links.map((l) =>
				l.outside ? (
					<a key={l.href} href={l.href}>
						{l.text}
					</a>
				) : (
					<Link key={l.href} href={l.href} onClick={(e) => toTop(e, l.href, path)}>
						{l.text}
					</Link>
				),
			)}
		</div>
	);
}

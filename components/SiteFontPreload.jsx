"use client";

// Asks for the site's fonts first, on every page that uses them (app/fonts.css). The Play pages do
// not: they have their own, and these would hold up their first picture. A component with no output,
// because the root layout cannot know the address and stay static.

import { usePathname } from "next/navigation";
import { preload } from "react-dom";

const FILES = [
	"geist-100-900-latin",
	"montserrat-alternates-300-latin",
	"montserrat-alternates-400-latin",
	"montserrat-alternates-500-latin",
	"montserrat-alternates-600-latin",
	"montserrat-alternates-700-latin",
	"instrument-sans-400-latin",
	"instrument-serif-400-latin",
];

// The home page opens on its loading counter: a system serif and Geist Mono. The rest are asked for by
// the page itself while the counter runs, so they do not hold up the first picture.
const HOME = ["geist-mono-100-900-latin"];

// Play pages with the new frame, and the open world. Story view still uses the site's fonts.
const OWN = /^\/play(\/(daily|vote|leaderboards|privacy|[^/]+\/world))?\/?$/;

export default function SiteFontPreload() {
	const path = usePathname() || "";
	if (!OWN.test(path)) {
		for (const f of path === "/" ? HOME : FILES) preload(`/fonts/v1/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
	}
	return null;
}

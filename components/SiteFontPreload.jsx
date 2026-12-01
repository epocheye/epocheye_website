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

// Play pages with the new frame, and the open world. Story view still uses the site's fonts.
const OWN = /^\/play(\/(daily|vote|leaderboards|privacy|[^/]+\/world))?\/?$/;

export default function SiteFontPreload() {
	const path = usePathname() || "";
	if (!OWN.test(path)) {
		for (const f of FILES) preload(`/fonts/v1/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
	}
	return null;
}

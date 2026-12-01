"use client";

import { useSyncExternalStore } from "react";

// True on screens wider than px. The server renders the wide layout.
export function useWide(px) {
	const query = `(min-width: ${px + 1}px)`;
	return useSyncExternalStore(
		(fn) => {
			const m = window.matchMedia(query);
			m.addEventListener("change", fn);
			return () => m.removeEventListener("change", fn);
		},
		() => window.matchMedia(query).matches,
		() => true,
	);
}

"use client";

// A link on /play that counts the tap (cta_click), and the page's own view event (home_view).

import Link from "next/link";
import { useEffect } from "react";
import { track } from "@/lib/play/api";

export function HomeView() {
	useEffect(() => {
		track("home_view");
	}, []);
	return null;
}

export default function HomeLink({ cta, site = null, onNavigate = null, children, ...rest }) {
	const onClick = () => {
		track("cta_click", { site, props: { cta, view: "home" } });
		onNavigate?.();
	};
	return (
		<Link {...rest} onClick={onClick}>
			{children}
		</Link>
	);
}

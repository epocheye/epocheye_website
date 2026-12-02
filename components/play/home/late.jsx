"use client";

// The moving parts of /play below the first screen. Their code (gsap, motion) is fetched only once
// the page has loaded and the part is near, so it never competes with the first picture. Each keeps
// its place meanwhile (.ps-late in home.css).

import dynamic from "next/dynamic";
import { startTransition, useEffect, useRef, useState } from "react";

const LateBand = dynamic(() => import("@/components/play/home/Band"), { ssr: false });
const LateReturn = dynamic(() => import("@/components/play/home/Return"), { ssr: false });
const LateMissions = dynamic(() => import("@/components/play/home/Missions"), { ssr: false });
const LateProof = dynamic(() => import("@/components/play/home/Proof"), { ssr: false });
const LateWay = dynamic(() => import("@/components/play/home/WayPicture"), { ssr: false });
const LateCloud = dynamic(() => import("@/components/play/home/NextCloud"), { ssr: false });

function Late({ name, children }) {
	const ref = useRef(null);
	const [near, setNear] = useState(false);
	useEffect(() => {
		let io = null;
		const watch = () => {
			io = new IntersectionObserver(
				([e]) => {
					if (!e.isIntersecting) return;
					io.disconnect();
					startTransition(() => setNear(true));
				},
				{ rootMargin: "900px 0px" },
			);
			io.observe(ref.current);
		};
		const loaded = document.readyState === "complete";
		if (loaded) watch();
		else window.addEventListener("load", watch, { once: true });
		return () => {
			window.removeEventListener("load", watch);
			io?.disconnect();
		};
	}, []);
	return (
		<div ref={ref} className={`ps-late is-${name}`}>
			{near ? children : null}
		</div>
	);
}

export function Band(props) {
	return (
		<Late name="band">
			<LateBand {...props} />
		</Late>
	);
}

export function Return(props) {
	return (
		<Late name="return">
			<LateReturn {...props} />
		</Late>
	);
}

export function Missions(props) {
	return (
		<Late name="missions">
			<LateMissions {...props} />
		</Late>
	);
}

export function Proof(props) {
	return (
		<Late name="proof">
			<LateProof {...props} />
		</Late>
	);
}

export function WayPicture(props) {
	return (
		<Late name="way">
			<LateWay {...props} />
		</Late>
	);
}

export function NextCloud(props) {
	return (
		<Late name="cloud">
			<LateCloud {...props} />
		</Late>
	);
}

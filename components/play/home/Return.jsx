"use client";

// One take from the game, growing to fill the screen as the page scrolls: today, the shift to 1791,
// the palace restored. The clip loads only when it is near, and never with reduced motion.

import { startTransition, useEffect, useRef, useState } from "react";
import ScrollExpand from "@/components/reactbits/ScrollExpand";

export default function Return({ art, title, children }) {
	const ref = useRef(null);
	const [near, setNear] = useState(false);
	useEffect(() => {
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
		const io = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				startTransition(() => setNear(true));
				io.disconnect();
			},
			{ rootMargin: "800px" },
		);
		io.observe(ref.current);
		return () => io.disconnect();
	}, []);
	return (
		<section ref={ref} className="ps-return" aria-label={title}>
			<ScrollExpand
				useWindowScroll
				src={near ? `${art}/return.mp4` : `${art}/return.webp`}
				mediaType={near ? "video" : "image"}
				poster={`${art}/return.webp`}
				title={title}
				startWidth={44}
				startHeight={52}
				startRadius={14}
				mediaZoom={1.2}
				scrollDistance={0.9}
				holdDistance={0.6}
				overlayScrim={0.7}
			>
				{children}
			</ScrollExpand>
		</section>
	);
}

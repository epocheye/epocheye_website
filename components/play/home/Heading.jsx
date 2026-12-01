"use client";

import { startTransition, useEffect, useRef, useState } from "react";

// A section title that rises into place, line by line, when it comes into view. The code for that
// arrives while the title is still below the screen; if it is late, the title is simply there.
export default function Heading({ id, children }) {
	const ref = useRef(null);
	const [Rise, setRise] = useState(null);

	useEffect(() => {
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
		let live = true;
		const io = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				io.disconnect();
				import("@/components/reactbits/SplitText").then((m) => {
					if (!live || !ref.current || ref.current.getBoundingClientRect().top < window.innerHeight) return;
					startTransition(() => setRise(() => m.default));
				});
			},
			{ rootMargin: "900px 0px" },
		);
		const watch = () => ref.current && io.observe(ref.current);
		if (document.readyState === "complete") watch();
		else window.addEventListener("load", watch, { once: true });
		return () => {
			live = false;
			window.removeEventListener("load", watch);
			io.disconnect();
		};
	}, []);

	return (
		<h2 id={id} ref={ref}>
			{Rise ? <Rise tag="span" text={children} splitType="lines" mask delay={110} duration={0.9} effect="rise" textAlign="left" rootMargin="-40px" /> : <span className="split-parent">{children}</span>}
		</h2>
	);
}

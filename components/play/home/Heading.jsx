"use client";

import SplitText from "@/components/reactbits/SplitText";

// A section title that rises into place, line by line, when it comes into view.
export default function Heading({ id, children }) {
	return (
		<h2 id={id}>
			<SplitText tag="span" text={children} splitType="lines" mask delay={110} duration={0.9} effect="rise" textAlign="left" rootMargin="-40px" />
		</h2>
	);
}

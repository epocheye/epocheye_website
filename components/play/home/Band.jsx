"use client";

import ScrollVelocity from "@/components/reactbits/ScrollVelocity";

export default function Band({ text }) {
	return (
		<div className="ps-band">
			<ScrollVelocity texts={[text]} velocity={60} numCopies={6} separator="◆" scrollerClassName="scroller ps-band-row" />
		</div>
	);
}

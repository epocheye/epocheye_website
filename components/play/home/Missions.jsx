"use client";

import { useState } from "react";
import AccordionGallery from "@/components/reactbits/AccordionGallery";
import { useWide } from "@/components/play/home/useWide";

// items: [{ n, title, place, job, image }] in play order.
export default function Missions({ items }) {
	const [at, setAt] = useState(1);
	const wide = useWide(800);
	const m = items[at] || items[0];
	return (
		<>
			<AccordionGallery
				key={wide ? "row" : "column"}
				items={items.map((i) => ({ image: i.image, label: i.title, n: i.n }))}
				defaultIndex={at}
				onActive={setAt}
				orientation={wide ? "horizontal" : "vertical"}
				height={wide ? 560 : 440}
				expandRatio={wide ? 0.5 : 0.44}
				accentColor="#ffcb2e"
				overlayColor="#04201f"
				radius={10}
				gap={wide ? 12 : 8}
				tilt={wide ? 5 : 0}
				grayscale={false}
			/>
			<div className="ps-mission" aria-live="polite">
				<p className="ps-mission-place">{m.place}</p>
				<p className="ps-mission-job">{m.job}</p>
			</div>
		</>
	);
}

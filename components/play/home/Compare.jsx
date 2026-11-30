"use client";

// The top of /play: one view of the place twice, today and then, from the same camera, with a line
// the player drags between them. That is the game in one gesture. Drag anywhere on the picture, or
// use the arrow keys on the slider. The line sweeps into place once on arrival (not with reduced
// motion). Pictures: tools/play/home/render_views.mjs.

import { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";

const START = 56;

function Picture({ base, state }) {
	const common = { alt: "", sizes: "100vw", priority: true };
	const wide = getImageProps({ ...common, src: `${base}/hero-wide-${state}.webp`, width: 1920, height: 1080 }).props;
	const { srcSet, ...tall } = getImageProps({ ...common, src: `${base}/hero-tall-${state}.webp`, width: 1080, height: 1800 }).props;
	return (
		<picture>
			<source media="(min-aspect-ratio: 1/1)" srcSet={wide.srcSet} sizes="100vw" />
			<source srcSet={srcSet} sizes="100vw" />
			<img {...tall} alt="" draggable={false} />
		</picture>
	);
}

export default function Compare({ pictures, today, then, note, alt, children }) {
	const root = useRef(null);
	const [at, setAt] = useState(START);
	const [moved, setMoved] = useState(false);
	const drag = useRef(false);

	useEffect(() => {
		if (moved || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
		let raf = 0;
		const t0 = performance.now() + 500;
		const from = 94;
		const tick = (t) => {
			const k = Math.min(1, Math.max(0, (t - t0) / 1600));
			setAt(from + (START - from) * (1 - Math.pow(1 - k, 4)));
			if (k < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [moved]);

	const toPointer = (e) => {
		const r = root.current.getBoundingClientRect();
		setMoved(true);
		setAt(Math.min(98, Math.max(2, ((e.clientX - r.left) / r.width) * 100)));
	};

	return (
		<section
			ref={root}
			className="ph-hero"
			style={{ "--at": `${at}%` }}
			onPointerDown={(e) => {
				if (e.button !== 0 || e.target.closest("a, button")) return;
				drag.current = true;
				e.currentTarget.setPointerCapture(e.pointerId);
				toPointer(e);
			}}
			onPointerMove={(e) => {
				if (drag.current) toPointer(e);
			}}
			onPointerUp={() => {
				drag.current = false;
			}}
			onPointerCancel={() => {
				drag.current = false;
			}}
		>
			<div className="ph-view" role="img" aria-label={alt}>
				<Picture base={pictures} state="today" />
				<div className="ph-then">
					<Picture base={pictures} state="then" />
				</div>
				<div className="ph-shade" />
			</div>
			<div className="ph-line" aria-hidden="true">
				<span className="ph-era is-today">{today}</span>
				<span className="ph-era is-then">{then}</span>
				<span className="ph-grip">
					<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
						<path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />
					</svg>
				</span>
			</div>
			<input
				className="ph-range"
				type="range"
				min="2"
				max="98"
				step="1"
				value={Math.round(at)}
				aria-label={`Compare ${today} with ${then}`}
				onChange={(e) => {
					setMoved(true);
					setAt(Number(e.target.value));
				}}
			/>
			{children}
			<p className="ph-note">{note}</p>
		</section>
	);
}

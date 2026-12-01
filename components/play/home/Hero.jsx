"use client";

// The top of /play: the game's title standing in the sky behind the palace. Three layers: the sky
// (CSS), the title, and the world cut out of its sky (tools/play/home/capture_world.mjs). Scrolling
// lets the title sink behind the roof.

import { getImageProps } from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import SplitText from "@/components/reactbits/SplitText";

export default function Hero({ art, title, children }) {
	const ref = useRef(null);
	const still = useReducedMotion();
	const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
	const sink = useTransform(scrollYProgress, [0, 1], ["0%", "60%"]);
	const push = useTransform(scrollYProgress, [0, 1], [1, 1.06]);
	const common = { alt: "", sizes: "100vw", priority: true };
	const wide = getImageProps({ ...common, src: `${art}/hero-wide.webp`, width: 2400, height: 1350 }).props;
	const tall = getImageProps({ ...common, src: `${art}/hero-tall.webp`, width: 1080, height: 1920 }).props;
	const words = title.split(" ");
	const cut = Math.max(1, words.length - 1);
	const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
	return (
		<section ref={ref} className="ps-hero">
			<h1 className="play-sr">{title}</h1>
			<motion.div className="ps-hero-title" style={still ? undefined : { y: sink }} aria-hidden="true">
				{lines.map((l) => (
					<SplitText key={l} tag="span" text={l} trigger="load" mask delay={45} duration={1} effect="rise" />
				))}
			</motion.div>
			<motion.picture className="ps-hero-world" style={still ? undefined : { scale: push }}>
				<source media="(min-aspect-ratio: 1/1)" srcSet={wide.srcSet} sizes="100vw" />
				<img {...tall} alt="" draggable={false} />
			</motion.picture>
			<div className="ps-hero-shade" aria-hidden="true" />
			<div className="ps-hero-body">{children}</div>
		</section>
	);
}

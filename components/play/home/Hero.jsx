import { getImageProps } from "next/image";
import { preload } from "react-dom";

// The top of /play: the game's title standing in the sky behind the palace. Three layers: the sky
// (CSS), the title, and the world cut out of its sky (tools/play/home/capture_world.mjs). The
// letters rise on arrival, and scrolling lets the title sink behind the roof. All of that is CSS,
// so the first screen needs no script.
export default function Hero({ art, title, children }) {
	const common = { alt: "", sizes: "100vw", quality: 75, loading: "eager" };
	const wide = getImageProps({ ...common, src: `${art}/hero-wide.webp`, width: 2400, height: 1350 }).props;
	const tall = getImageProps({ ...common, src: `${art}/hero-tall.webp`, width: 1080, height: 1920 }).props;
	for (const [p, media] of [
		[wide, "(min-aspect-ratio: 1/1)"],
		[tall, "not all and (min-aspect-ratio: 1/1)"],
	]) {
		preload(p.src, { as: "image", imageSrcSet: p.srcSet, imageSizes: "100vw", fetchPriority: "high", media });
	}
	const words = title.split(" ");
	const cut = Math.max(1, words.length - 1);
	const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
	let n = 0;
	return (
		<section className="ps-hero">
			<h1 className="play-sr">{title}</h1>
			<div className="ps-hero-title" aria-hidden="true">
				{lines.map((line) => (
					<span key={line} className="ps-hero-row">
						{[...line].map((c, i) => (
							<span key={i} style={{ animationDelay: `${n++ * 45}ms` }}>
								{c}
							</span>
						))}
					</span>
				))}
			</div>
			<picture className="ps-hero-world">
				<source media="(min-aspect-ratio: 1/1)" srcSet={wide.srcSet} sizes="100vw" />
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img {...tall} alt="" fetchPriority="high" draggable={false} />
			</picture>
			<div className="ps-hero-shade" aria-hidden="true" />
			<div className="ps-hero-body">{children}</div>
		</section>
	);
}

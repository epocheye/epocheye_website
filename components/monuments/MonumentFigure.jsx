import Image from "next/image";

// One picture with its caption, credit and licence. The credit line is required by the CC BY
// licences, so it is never optional (scripts/check-monument-claims.mjs checks the fields).
export default function MonumentFigure({ image, priority = false }) {
	return (
		<figure>
			<Image
				src={image.src}
				alt={image.alt}
				width={image.width}
				height={image.height}
				sizes="(max-width: 768px) 100vw, 704px"
				priority={priority}
				className="h-auto w-full rounded-2xl border border-white/10"
			/>
			<figcaption className="mt-3 text-sm leading-relaxed text-white/60">
				{image.caption}{" "}
				<span className="text-white/45">
					{image.credit},{" "}
					{image.licenceUrl ? (
						<a href={image.licenceUrl} target="_blank" rel="noopener license" className="underline decoration-white/20 underline-offset-4 hover:text-white/80">
							{image.licence}
						</a>
					) : (
						image.licence
					)}
					{image.url && (
						<>
							{" "}
							(
							<a href={image.url} target="_blank" rel="noopener" className="underline decoration-white/20 underline-offset-4 hover:text-white/80">
								source
							</a>
							)
						</>
					)}
					.
				</span>
			</figcaption>
		</figure>
	);
}

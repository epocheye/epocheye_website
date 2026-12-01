"use client";

import Image from "next/image";
import PixelTransition from "@/components/reactbits/PixelTransition";

// A picture that turns into the other time when the pointer is over it, or on a tap.
export default function WayPicture({ first, second, alt, color }) {
	const pic = (src) => <Image src={src} alt="" fill sizes="(max-width: 800px) 100vw, 50vw" draggable={false} />;
	return (
		<div role="img" aria-label={alt}>
			<PixelTransition
				className="ps-way-pic"
				aspectRatio="4 / 3"
				gridSize={16}
				pixelColor={color}
				mosaic={0.25}
				pattern="ripple"
				animationStepDuration={0.35}
				firstContent={pic(first)}
				secondContent={pic(second)}
				style={{ width: "100%" }}
			/>
		</div>
	);
}

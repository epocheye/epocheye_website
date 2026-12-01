"use client";

import Image from "next/image";
import FlipCard from "@/components/reactbits/FlipCard";

// items: [{ id, title, image, caption, credit }]. Turn a card to read what it is and who holds it.
export default function Proof({ items }) {
	return (
		<ul className="ps-proof">
			{items.map((e) => (
				<li key={e.id}>
					<FlipCard
						width={600}
						height={440}
						radius={10}
						background="#2a0b0d"
						color="#ffffff"
						shadowColor="#7a4a00"
						ariaLabel={`${e.title}. Turn the card to read about it.`}
						front={
							<div className="ps-proof-front">
								<Image src={e.image} alt="" fill sizes="(max-width: 800px) 100vw, 25vw" draggable={false} />
								<span>{e.title}</span>
							</div>
						}
						back={
							<div className="ps-proof-back">
								<b>{e.title}</b>
								<p>{e.caption}</p>
								{e.credit ? <small>{e.credit}</small> : null}
							</div>
						}
					/>
				</li>
			))}
		</ul>
	);
}

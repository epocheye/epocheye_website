import Link from "next/link";
import { LIVE_MONUMENTS } from "@/lib/monuments/live";

// Links to the other live monuments, with the monument's name as the link text.
export default function RelatedMonuments({ exclude, heading = "Other monuments", className = "" }) {
	const others = LIVE_MONUMENTS.filter((m) => m.slug !== exclude);
	return (
		<section aria-label={heading} className={className}>
			<h2 className="mb-6 font-montserrat text-xl font-semibold text-white sm:text-2xl">{heading}</h2>
			<ul className="grid gap-4 sm:grid-cols-2">
				{others.map((m) => (
					<li key={m.slug}>
						<Link
							href={`/monuments/${m.slug}`}
							className="block h-full rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition-colors hover:border-white/25 hover:bg-white/[0.06]">
							<span className="block text-[11px] uppercase tracking-[0.18em] text-white/50">{m.city}</span>
							<span className="mt-1 block font-montserrat font-semibold text-white">{m.name}</span>
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}

import Link from "next/link";
import { LIVE_MONUMENTS } from "@/lib/monuments/live";
import { ALTERNATE_NAME, LEGAL_NAME, PLAY_STORE_URL, SITE_NAME, SOCIAL_PROFILES } from "@/lib/site";

// The one footer for every public page. It is what links the editorial pages together, so a
// public page that belongs in search should be listed here or linked from a page that is.
const GROUPS = [
	{
		title: "Monuments",
		links: [
			...LIVE_MONUMENTS.map((m) => ({ label: `${m.name}, ${m.city}`, href: `/monuments/${m.slug}` })),
			{ label: "All monuments", href: "/monuments" },
		],
	},
	{
		title: "Read",
		links: [
			{ label: "AR apps for Indian monuments", href: "/ar-apps-for-indian-monuments" },
			{ label: "What's gone: the lost colour", href: "/whats-gone/tipu-summer-palace-the-lost-colour" },
			{ label: "Blog", href: "/blog" },
		],
	},
	{
		title: "Company",
		links: [
			{ label: "About", href: "/about" },
			{ label: "Download", href: "/download" },
			{ label: "Investors", href: "/investors" },
			{ label: "Privacy", href: "/privacy" },
			{ label: "Terms", href: "/terms" },
		],
	},
	{
		title: "Follow",
		links: [
			{ label: "LinkedIn", href: SOCIAL_PROFILES.linkedin },
			{ label: "Instagram", href: SOCIAL_PROFILES.instagram },
			{ label: "X", href: SOCIAL_PROFILES.x },
			{ label: "Google Play", href: PLAY_STORE_URL },
		],
	},
];

const linkClass = "text-sm leading-relaxed text-white/60 transition-colors duration-200 hover:text-white";

export default function SiteFooter({ className = "" }) {
	return (
		<footer className={`relative z-10 border-t border-white/10 bg-[#080808] font-sans text-white ${className}`}>
			<div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
				<nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
					{GROUPS.map((g) => (
						<div key={g.title}>
							<h2 className="mb-4 text-[11px] uppercase tracking-[0.18em] text-white/50">{g.title}</h2>
							<ul className="space-y-2.5">
								{g.links.map((l) => (
									<li key={l.href}>
										{l.href.startsWith("/") ? (
											<Link href={l.href} className={linkClass}>
												{l.label}
											</Link>
										) : (
											<a href={l.href} target="_blank" rel="noopener" className={linkClass}>
												{l.label}
											</a>
										)}
									</li>
								))}
							</ul>
						</div>
					))}
				</nav>
				<p className="mt-12 text-xs text-white/50">
					© 2026 {LEGAL_NAME}. {SITE_NAME} is pronounced &ldquo;{ALTERNATE_NAME}&rdquo;.
				</p>
			</div>
		</footer>
	);
}

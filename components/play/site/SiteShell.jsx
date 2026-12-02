import { preload } from "react-dom";
import home from "@/content/play/home.json";
import { liveSites } from "@/lib/play/sites";
import { playFeatures } from "@/lib/play/features";
import FootLinks from "@/components/play/site/FootLinks";
import ShareRow from "@/components/play/site/Share";
import SiteNav from "@/components/play/site/SiteNav";
import "@/components/play/site/site.css";

// The frame of every Play web page (never the game): fonts, colours, the bar and the footer.
// Everything in it is scoped under .ps, so the levels keep their own look.
export default function SiteShell({ children, className = "" }) {
	// Their own files with fixed addresses (site.css): next/font asks for a font first
	// on every Play page, the levels too.
	for (const f of ["anton", "inter"]) preload(`/play/fonts/v1/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
	const features = playFeatures();
	const main = liveSites().find((s) => home.sites[s.slug]) || null;
	const links = [
		features.daily ? { href: "/play/daily", text: "Daily puzzle" } : null,
		features.vote ? { href: "/play/vote", text: "Vote" } : null,
		features.leaderboards ? { href: "/play/leaderboards", text: "Leaderboards" } : null,
	].filter(Boolean);
	const play = main ? `/play/${main.slug}${main.world_version ? "/world" : ""}` : null;
	return (
		<div className={`ps ${className}`}>
			<SiteNav links={links} play={play} site={main?.slug || null} />
			{children}
			<footer className="ps-foot">
				<p className="ps-foot-big" aria-hidden="true">
					Epocheye Play
				</p>
				<ShareRow />
				<FootLinks
					links={[
						{ href: "/play", text: "Play home" },
						...links,
						{ href: "/play/privacy", text: "What Play keeps" },
						{ href: "/", text: "Epocheye home", outside: true },
					]}
				/>
			</footer>
		</div>
	);
}

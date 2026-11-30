import Image from "next/image";
import Link from "next/link";
import home from "@/content/play/home.json";
import { LOCKED_LABELS, liveSites, lockedSites } from "@/lib/play/sites";
import { playFeatures } from "@/lib/play/features";
import Compare from "@/components/play/home/Compare";
import HomeLink, { HomeView } from "@/components/play/home/HomeLink";
import LockedActions from "@/components/play/sites/LockedActions";
import PlayOff from "@/components/play/sites/PlayOff";
import { PLAY_LINE, playMeta } from "@/lib/play/meta";
import { packBase } from "@/lib/play/pack";
import "@/components/play/sites/community.css";
import "@/components/play/home/home.css";

export const metadata = playMeta({ title: "Epocheye Play", description: PLAY_LINE, path: "/play" });

// Pictures are named by the registry and content/play/home.json and never looked for on disk: on
// Vercel a function cannot see public/, so a check there hid the cover on the live site.

// A live site with no entry in home.json: its cover, its name and its place.
function PlainSite({ site }) {
	return (
		<Link href={`/play/${site.slug}`} className="ph-way">
			{site.cover ? (
				<span className="ph-way-pic">
					<Image src={`${packBase(site.slug, site.version)}/${site.cover}`} alt="" fill sizes="(max-width: 800px) 100vw, 50vw" />
				</span>
			) : null}
			<span className="ph-way-name">{site.name}</span>
			<span className="ph-way-text">{site.place}</span>
		</Link>
	);
}

// Which sites are live or locked follows each site's opens_at, and the feature switches are read
// per request, so this page is rendered per request (the /play layout asks for that).
export default function PlayHome() {
	const features = playFeatures();
	if (!features.enabled) return <PlayOff />;
	const live = liveSites();
	const main = live.find((s) => home.sites[s.slug]) || null;
	const others = live.filter((s) => s !== main);
	const words = main ? home.sites[main.slug] : null;
	const story = main ? `/play/${main.slug}` : null;
	const walk = main?.world_version ? `/play/${main.slug}/world` : null;
	const locked = lockedSites();
	const next = locked.find((s) => s.still) || null;
	const rest = locked.filter((s) => s !== next);
	const links = [
		features.daily ? { href: "/play/daily", text: "Daily puzzle" } : null,
		features.vote ? { href: "/play/vote", text: "Vote" } : null,
		features.leaderboards ? { href: "/play/leaderboards", text: "Leaderboards" } : null,
	].filter(Boolean);

	const bar = (
		<header className="ph-bar">
			<Link href="/" className="ph-brand">
				Epocheye <span>Play</span>
			</Link>
			{links.length ? (
				<nav className="ph-nav" aria-label="More to play">
					{links.map((l) => (
						<HomeLink key={l.href} href={l.href} cta={`home_${l.href.split("/").pop()}`}>
							{l.text}
						</HomeLink>
					))}
				</nav>
			) : null}
		</header>
	);

	return (
		<main className="ph">
			<HomeView />
			{words ? (
				<Compare pictures={words.pictures} today={words.today} then={words.then} note={words.then_note} alt={words.alt}>
					{bar}
					<div className="ph-title">
						<h1>{words.headline}</h1>
						<p>{words.line}</p>
						<div className="ph-actions">
							<HomeLink className="play-pill is-strong ph-play" href={walk || story} cta={walk ? "home_world" : "home_story"} site={main.slug}>
								Play
							</HomeLink>
							{walk ? (
								<HomeLink className="play-pill" href={story} cta="home_story" site={main.slug}>
									Story view
								</HomeLink>
							) : null}
						</div>
					</div>
				</Compare>
			) : (
				bar
			)}

			{words ? (
				<section className="ph-band" aria-labelledby="ph-ways">
					<h2 id="ph-ways">{walk ? "Two ways to play" : "How you play"}</h2>
					<div className={`ph-ways${walk ? "" : " is-one"}`}>
						{walk ? (
							<HomeLink className="ph-way" href={walk} cta="home_world_card" site={main.slug}>
								<span className="ph-way-pic">
									<Image src={`${words.pictures}/walk.webp`} alt={words.walk.alt} fill sizes="(max-width: 800px) 100vw, 60vw" />
								</span>
								<span className="ph-way-name">{words.walk.title}</span>
								<span className="ph-way-text">{words.walk.text}</span>
							</HomeLink>
						) : null}
						<HomeLink className="ph-way" href={story} cta="home_story_card" site={main.slug}>
							<span className="ph-way-pic">
								<Image src={`${words.pictures}/room-then.webp`} alt={words.look.alt} fill sizes="(max-width: 800px) 100vw, 40vw" />
							</span>
							<span className="ph-way-name">{words.look.title}</span>
							<span className="ph-way-text">{words.look.text}</span>
						</HomeLink>
					</div>
				</section>
			) : null}

			{others.length ? (
				<section className="ph-band" aria-labelledby="ph-others">
					<h2 id="ph-others">{words ? "More to play" : "Ready to play"}</h2>
					<div className="ph-ways">
						{others.map((s) => (
							<PlainSite key={s.slug} site={s} />
						))}
					</div>
				</section>
			) : null}

			{next ? (
				<section className="ph-next" aria-labelledby="ph-next">
					<Image className="ph-next-pic" src={next.still} alt="" fill sizes="100vw" />
					<div className="ph-next-body">
						<h2 id="ph-next">{next.name} is next. You cannot play it yet.</h2>
						<p>
							{next.place}. {LOCKED_LABELS[next.status]}.
						</p>
						<div className="ph-actions">
							<LockedActions slug={next.slug} name={next.name} vote={features.vote} email={features.email} />
						</div>
					</div>
				</section>
			) : null}

			{rest.length ? (
				<section className="ph-band ph-later" aria-labelledby="ph-later">
					<h2 id="ph-later">{next ? "Then you choose" : "You choose what comes next"}</h2>
					<ul>
						{rest.map((s) => (
							<li key={s.slug}>
								<span className="ph-later-name">{s.name}</span>
								<span className="ph-later-place">{s.place}</span>
								<span className="ph-later-act">
									<LockedActions slug={s.slug} name={s.name} vote={features.vote} email={features.email} offer={!next} />
								</span>
							</li>
						))}
					</ul>
				</section>
			) : null}

			<footer className="ph-foot">
				<Link href="/">Epocheye home</Link>
				<Link href="/play/privacy">What Play keeps</Link>
			</footer>
		</main>
	);
}

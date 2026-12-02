import Image from "next/image";
import Link from "next/link";
import home from "@/content/play/home.json";
import missions from "@/content/play/tipu-summer-palace-bengaluru/missions.json";
import story from "@/content/play/tipu-summer-palace-bengaluru/story.json";
import { LOCKED_LABELS, liveSites, lockedSites } from "@/lib/play/sites";
import { playFeatures } from "@/lib/play/features";
import Compare from "@/components/play/home/Compare";
import Heading from "@/components/play/home/Heading";
import Hero from "@/components/play/home/Hero";
import HomeLink, { HomeView } from "@/components/play/home/HomeLink";
import { Band, Missions, NextCloud, Proof, Return, WayPicture } from "@/components/play/home/late";
import LockedActions from "@/components/play/sites/LockedActions";
import PlayOff from "@/components/play/sites/PlayOff";
import { ShareButton } from "@/components/play/site/Share";
import SiteShell from "@/components/play/site/SiteShell";
import { PLAY_LINE, playMeta } from "@/lib/play/meta";
import { packBase } from "@/lib/play/pack";
import "@/components/play/sites/community.css";
import "@/components/play/home/home.css";

export const metadata = playMeta({ title: "Epocheye Play", description: PLAY_LINE, path: "/play" });

// A locked site's laser scan, drawn as moving points over its still (the home page's own file).
const CLOUDS = { "konark-sun-temple": "/home/konark-points.bin" };

// What a main site's page is built from besides home.json: its missions and its evidence.
const CONTENT = { [missions.slug]: { missions, story } };

// Pictures are named by the registry and content/play/home.json and never looked for on disk: on
// Vercel a function cannot see public/, so a check there hid the cover on the live site.

// A live site with no entry in home.json: its cover, its name and its place.
function PlainSite({ site }) {
	return (
		<Link href={`/play/${site.slug}`} className="ps-plain">
			{site.cover ? (
				<span className="ps-plain-pic">
					<Image src={`${packBase(site.slug, site.version)}/${site.cover}`} alt="" fill sizes="(max-width: 800px) 100vw, 50vw" />
				</span>
			) : null}
			<b>{site.name}</b>
			<span>{site.place}</span>
		</Link>
	);
}

// Which sites are live or locked follows each site's opens_at, and the feature switches are read
// per request, so this page is rendered per request (the /play layout asks for that).
export default function PlayHome() {
	const features = playFeatures();
	if (!features.enabled) return <PlayOff />;
	const live = liveSites();
	const main = live.find((s) => home.sites[s.slug] && CONTENT[s.slug]) || null;
	const others = live.filter((s) => s !== main);
	const words = main ? home.sites[main.slug] : null;
	const game = main ? CONTENT[main.slug] : null;
	const storyHref = main ? `/play/${main.slug}` : null;
	const walk = main?.world_version ? `/play/${main.slug}/world` : null;
	const locked = lockedSites();
	const next = locked.find((s) => s.still) || null;
	const rest = locked.filter((s) => s !== next);
	const base = main ? packBase(main.slug, main.version) : "";
	const cards = game ? words.proof.cards.map((id) => game.story.evidence.find((e) => e.id === id)).filter((e) => e?.image) : [];

	return (
		<SiteShell>
			<main>
				<HomeView />
				{words ? (
					<>
						<Hero art={words.art} title={game.missions.title}>
							<p className="ps-hero-line">{words.line}</p>
							<div className="ps-actions">
								<HomeLink className="ps-btn" href={walk || storyHref} cta={walk ? "home_world" : "home_story"} site={main.slug}>
									Play now
								</HomeLink>
								{walk ? (
									<HomeLink className="ps-btn is-line" href={storyHref} cta="home_story" site={main.slug}>
										Story view
									</HomeLink>
								) : null}
								<ShareButton where="home_hero" />
							</div>
							<p className="ps-hero-note">{words.art_note}</p>
						</Hero>

						<Band text={words.band} />

						<Return art={words.art} title={words.return.title}>
							<p className="ps-return-big">{words.return.big}</p>
							<p className="ps-return-text">{words.return.text}</p>
						</Return>

						<section className="ps-sec ps-teal" aria-labelledby="ps-missions">
							<Heading id="ps-missions">{words.missions.title}</Heading>
							<Missions
								items={game.missions.missions.map((m) => ({ n: m.n + 1, title: m.title, place: m.place_line, job: m.job, image: `${words.art}/${m.id}.webp` }))}
							/>
							<p className="ps-small">{words.missions.note}</p>
						</section>

						<section className="ps-cmp" aria-labelledby="ps-cmp">
							<Compare pictures={words.pictures} today={words.today} then={words.then} note={words.then_note} alt={words.alt}>
								<h2 id="ps-cmp">{words.compare}</h2>
							</Compare>
						</section>

						<section className="ps-sec ps-gold" aria-labelledby="ps-proof">
							<Heading id="ps-proof">{words.proof.title}</Heading>
							<p className="ps-lead">{words.proof.text}</p>
							<Proof items={cards.map((e) => ({ id: e.id, title: e.title, image: `${base}/${e.image}`, caption: e.caption, credit: e.credit }))} />
						</section>

						<section className="ps-sec ps-sky" aria-labelledby="ps-ways">
							<Heading id="ps-ways">{walk ? "Two ways to play" : "How you play"}</Heading>
							<div className={`ps-ways${walk ? "" : " is-one"}`}>
								{walk ? (
									<article>
										<WayPicture first={`${words.art}/m0.webp`} second={`${words.art}/cart.webp`} alt={words.walk.alt} color="#ffcb2e" />
										<h3>{words.walk.title}</h3>
										<p>{words.walk.text}</p>
										<HomeLink className="ps-btn is-ink" href={walk} cta="home_world_card" site={main.slug}>
											Play the open world
										</HomeLink>
									</article>
								) : null}
								<article>
									<WayPicture first={`${words.pictures}/hero-wide-today.webp`} second={`${words.pictures}/room-then.webp`} alt={words.look.alt} color="#8c1c1a" />
									<h3>{words.look.title}</h3>
									<p>{words.look.text}</p>
									<HomeLink className="ps-btn is-ink" href={storyHref} cta="home_story_card" site={main.slug}>
										Play story view
									</HomeLink>
								</article>
							</div>
						</section>
					</>
				) : null}

				{others.length ? (
					<section className="ps-sec ps-sky" aria-labelledby="ps-others">
						<Heading id="ps-others">{words ? "More to play" : "Ready to play"}</Heading>
						<div className="ps-ways">
							{others.map((s) => (
								<PlainSite key={s.slug} site={s} />
							))}
						</div>
					</section>
				) : null}

				{next ? (
					<section className="ps-next" aria-labelledby="ps-next">
						<Image className="ps-next-pic" src={next.still} alt="" fill sizes="100vw" />
						{CLOUDS[next.slug] ? <NextCloud src={CLOUDS[next.slug]} /> : null}
						<div className="ps-next-body">
							<Heading id="ps-next">{`${next.name} is next`}</Heading>
							<p className="ps-lead">
								{next.place}. {LOCKED_LABELS[next.status]}. You cannot play it yet.
							</p>
							<div className="ps-actions">
								<LockedActions slug={next.slug} name={next.name} vote={features.vote} email={features.email} />
							</div>
						</div>
					</section>
				) : null}

				{rest.length ? (
					<section className="ps-sec ps-blood" aria-labelledby="ps-later">
						<Heading id="ps-later">{next ? "Then you choose" : "You choose what comes next"}</Heading>
						<ul className="ps-later">
							{rest.map((s) => (
								<li key={s.slug}>
									<b>{s.name}</b>
									<span>{s.place}</span>
									<span className="ps-later-act">
										<LockedActions slug={s.slug} name={s.name} vote={features.vote} email={features.email} offer={!next} />
									</span>
								</li>
							))}
						</ul>
					</section>
				) : null}

				{features.daily || features.leaderboards ? (
					<section className="ps-more" aria-label="More to play">
						{features.daily ? (
							<HomeLink className="is-daily" href="/play/daily" cta="home_daily_tile">
								<b>Daily puzzle</b>
								<span>A lost piece every day. Read the clues, then say where it belongs.</span>
							</HomeLink>
						) : null}
						{features.leaderboards ? (
							<HomeLink className="is-boards" href="/play/leaderboards" cta="home_boards_tile">
								<b>Leaderboards</b>
								<span>Ranked by first picks right, then by time.</span>
							</HomeLink>
						) : null}
					</section>
				) : null}
			</main>
		</SiteShell>
	);
}

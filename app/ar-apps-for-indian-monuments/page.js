import Link from "next/link";
import PageShell from "@/components/monuments/PageShell";
import PlayCta from "@/components/monuments/PlayCta";
import RelatedMonuments from "@/components/monuments/RelatedMonuments";
import JsonLd from "@/components/seo/JsonLd";
import { ORG_ID, breadcrumbs } from "@/lib/seo/schema";
import { LEGAL_NAME, PLAY_STORE_URL, SITE_NAME, SITE_URL } from "@/lib/site";

const PATH = "/ar-apps-for-indian-monuments";
const TITLE = "AR apps for Indian monuments, compared";
const DESCRIPTION =
	"Five phone apps for Indian monuments compared by where they work and what they show: Epocheye, Augtraveler, FlippAR Go, Itihaas Now and Dastaan.";
const PUBLISHED = "2026-12-29";
const UPDATED = "2026-12-29";

export const metadata = {
	title: TITLE,
	description: DESCRIPTION,
	alternates: { canonical: PATH },
	openGraph: { type: "article", siteName: SITE_NAME, url: PATH, title: TITLE, description: DESCRIPTION, publishedTime: PUBLISHED, modifiedTime: UPDATED },
	twitter: { title: TITLE, description: DESCRIPTION },
};

const play = (id) => `https://play.google.com/store/apps/details?id=${id}`;

// Every line about another app restates its own Google Play listing, read on `UPDATED`. We have not
// tested those apps, and the page says so. Re-read the listings before changing the date.
const APPS = [
	{
		name: "Epocheye",
		url: PLAY_STORE_URL,
		ours: true,
		where: "Tipu Sultan's Summer Palace in Bengaluru; the Victoria Memorial and the Indian Museum in Kolkata",
		shows: "A 3D reconstruction of the Summer Palace, and cards with named sources for objects at the two Kolkata sites",
		pick: "You want to see the Summer Palace as it was painted, or to check the source behind a claim.",
		limit: "It covers three places. There is no 3D reconstruction at either Kolkata site.",
	},
	{
		name: "Augtraveler",
		url: play("com.augtraveler.app"),
		where: "Delhi, Agra and Jaipur, including the Qutub Minar, Red Fort, Humayun's Tomb, Taj Mahal, Agra Fort, Fatehpur Sikri and Amer Fort",
		shows: "AR and multimedia experiences. Its listing says the AR features now work anywhere, not only on site",
		pick: "You are visiting Delhi, Agra or Jaipur.",
		limit: "Its listing names no site in Bengaluru or Kolkata.",
	},
	{
		name: "FlippAR Go",
		url: play("com.flippar.android"),
		where: "Its listing says 20 heritage sites across Karnataka, plus other cities, and names the Palace of Mysore and the Karez of Bidar",
		shows: "Stories opened by scanning, video narratives, audio guides and selfie filters",
		pick: "You are travelling around Karnataka.",
		limit: "Its listing does not give the full list of sites.",
	},
	{
		name: "Itihaas Now",
		url: play("com.itihaas.now"),
		where: "Its listing says forts, temples and heritage sites in India, without naming them",
		shows: "Guided narratives and AR experiences at heritage sites",
		pick: "You want guided stories for students or families.",
		limit: "Check in the app that your site is covered before you go.",
	},
	{
		name: "Dastaan",
		url: play("com.dastaanguide"),
		where: "182 places in ten cities, including Delhi, Agra, Jaipur, Bengaluru, Mysuru, Hyderabad, Varanasi and Hampi",
		shows: "Short written cards and a story when you point the camera at a building. It does not describe AR reconstructions",
		pick: "You want wide coverage that works offline once a city is downloaded.",
		limit: "Its listing says this version has no sound.",
	},
];

export default function ArAppsPage() {
	return (
		<PageShell crumbs={[{ name: "AR apps", path: PATH, current: true }]}>
			<JsonLd
				data={[
					{
						"@context": "https://schema.org",
						"@type": "Article",
						"@id": `${SITE_URL}${PATH}`,
						url: `${SITE_URL}${PATH}`,
						headline: TITLE,
						description: DESCRIPTION,
						datePublished: PUBLISHED,
						dateModified: UPDATED,
						inLanguage: "en",
						author: { "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, url: SITE_URL },
						publisher: { "@id": ORG_ID },
					},
					{
						"@context": "https://schema.org",
						"@type": "ItemList",
						name: TITLE,
						itemListOrder: "https://schema.org/ItemListUnordered",
						numberOfItems: APPS.length,
						itemListElement: APPS.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.name, url: a.url })),
					},
					breadcrumbs([
						{ name: "Home", path: "/" },
						{ name: "AR apps for Indian monuments", path: PATH },
					]),
				]}
			/>
			<article>
				<header className="mb-10">
					<h1 className="font-montserrat text-3xl font-light leading-tight text-white sm:text-5xl">
						AR apps for <span className="font-semibold">Indian monuments</span>
					</h1>
					<p className="mt-6 text-lg leading-relaxed text-white/85 sm:text-xl">
						Pick by city. For Tipu Sultan&apos;s Summer Palace in Bengaluru, Epocheye shows a 3D reconstruction of the palace as it was
						painted. For Delhi, Agra and Jaipur, Augtraveler lists the Taj Mahal, the Red Fort and Amer Fort among its sites. For the rest
						of Karnataka, look at FlippAR Go. Dastaan lists ten cities, with written stories rather than AR.
					</p>
					<p className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-base leading-relaxed text-white/70">
						We make Epocheye, so read this knowing that. Everything about the other four apps comes from their own Google Play listings, read
						on 29 December 2026. We have not tested them, and this is not a ranking.
					</p>
				</header>

				{APPS.map((a) => (
					<section key={a.name} className="mt-12">
						<h2 className="mb-4 font-montserrat text-xl font-semibold text-white sm:text-2xl">
							{a.name}
							{a.ours && <span className="ml-3 align-middle text-xs font-normal text-white/50">Made by us</span>}
						</h2>
						<dl className="space-y-3 text-base leading-relaxed text-white/70">
							{[
								["Where it works", a.where],
								["What you see", a.shows],
								["Pick it if", a.pick],
								["Know before you go", a.limit],
							].map(([k, v]) => (
								<div key={k} className="sm:grid sm:grid-cols-[10rem_1fr] sm:gap-4">
									<dt className="text-sm text-white/50 sm:pt-0.5">{k}</dt>
									<dd>{/[.]$/.test(v) ? v : `${v}.`}</dd>
								</div>
							))}
						</dl>
						<a
							href={a.url}
							target="_blank"
							rel="noopener"
							className="mt-4 inline-block text-sm text-white/60 underline decoration-white/30 underline-offset-4 hover:text-white">
							{a.name} on Google Play
						</a>
					</section>
				))}

				<section className="mt-14">
					<h2 className="mb-6 font-montserrat text-xl font-semibold text-white sm:text-2xl">How to judge a reconstruction</h2>
					<p className="text-base leading-relaxed text-white/70">
						Ask what it is based on. A period painting, a survey or a surviving fragment is evidence. A detail with no source is a guess, and an
						app should tell you which is which. For the Summer Palace, we list{" "}
						<Link href="/monuments/tipu-summer-palace-bengaluru" className="underline decoration-white/30 underline-offset-4 hover:text-white">
							what is known, disputed and not recorded
						</Link>
						, including where our own dimensions are estimates.
					</p>
				</section>

				<div className="my-12 border-y border-white/5 py-8">
					<PlayCta label="Epocheye for Android" />
				</div>
				<RelatedMonuments heading="Where Epocheye works" />
				<p className="mt-12 text-xs text-white/50">
					Published by {LEGAL_NAME}. Listings last read 29 December 2026.
				</p>
			</article>
		</PageShell>
	);
}

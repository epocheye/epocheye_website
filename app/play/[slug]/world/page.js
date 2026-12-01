import { preload } from "react-dom";
import { notFound } from "next/navigation";
import { getPlayableSite } from "@/lib/play/sites";
import { playFeatures } from "@/lib/play/features";
import { playMeta } from "@/lib/play/meta";
import PlayOff from "@/components/play/sites/PlayOff";
import "@/components/play/world/fonts.css";
import WorldLoader from "@/components/play/world/WorldLoader";

// Game faces: a heavy condensed face for titles and a squared sans for everything else
// (components/play/world/fonts.css). Asked for first here, and on no other page.
const FONTS = ["saira-condensed-700-latin", "saira-condensed-800-latin", "saira-500-latin"];

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
	const { slug } = await params;
	const site = playFeatures().enabled ? getPlayableSite(slug) : null;
	if (!site?.world_version) return playMeta({ title: "Epocheye Play", description: "A history game.", path: "/play" });
	return playMeta({
		title: `${site.name}, open world | Epocheye Play`,
		description: `Walk our reconstruction of ${site.name} and bring back what was lost.`,
		path: `/play/${site.slug}/world`,
	});
}

export default async function PlayWorldPage({ params }) {
	if (!playFeatures().enabled) return <PlayOff />;
	const { slug } = await params;
	const site = getPlayableSite(slug);
	if (!site?.world_version) notFound();
	for (const f of FONTS) preload(`/play/fonts/v1/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
	return (
		<div className="w-fonts">
			<WorldLoader slug={site.slug} packVersion={site.version} worldVersion={site.world_version} />
		</div>
	);
}

"use client";

// Added to the end card: the next site, locked (components/play/LockedNext.jsx: share it, or get
// in a week early by email), reasons to come back (the daily puzzle and the vote for the next
// site), and a compact board for this site with a link to all the boards. Generic text only: the
// site name is data.

import Link from "next/link";
import LockedNext from "@/components/play/LockedNext";
import Leaderboard from "@/components/play/sites/Leaderboard";
import { usePlayFeatures } from "@/components/play/PlayFeatures";
import { flush, track } from "@/lib/play/api";
import { Pill } from "@/components/play/ui";
import "@/components/play/sites/community.css";

// Each part follows its switch (lib/play/features.js): no puzzle, vote or board when theirs is
// off. LockedNext follows the email switch itself.
export default function EndExtras({ slug, name }) {
	const features = usePlayFeatures();
	const next = <LockedNext from={{ slug, name }} view="story" />;
	if (!features.leaderboards && !features.daily && !features.vote) return next;
	const cta = (which) => () => {
		track("cta_click", { site: slug, props: { cta: which } });
		flush();
	};
	return (
		<div className="play-end-extra">
			{next}
			{features.daily ? (
				<div className="play-end-early">
					<p>A new puzzle every day. Keep your streak going.</p>
					<Pill small as={Link} href="/play/daily" onClick={cta("daily")}>
						Today&apos;s puzzle
					</Pill>
				</div>
			) : null}
			{features.vote ? (
				<div className="play-end-early">
					<p>Choose which place we bring back next.</p>
					<Pill small as={Link} href="/play/vote" onClick={cta("vote")}>
						Vote
					</Pill>
				</div>
			) : null}
			{features.leaderboards ? (
				<>
					<Leaderboard kind="site" site={slug} title="This site's board" compact empty="This board is not open yet." />
					<p className="play-note">
						<Link href="/play/leaderboards" className="play-site-early">
							All boards
						</Link>
					</p>
				</>
			) : null}
		</div>
	);
}

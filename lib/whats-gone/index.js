// WHAT'S GONE: one companion page per weekly episode. One monument, one thing that no
// longer exists, the reconstruction, the honest gap. The shape and rules are the same as
// the monument pages (docs/seo/monument-content-spec.md, docs/seo/whats-gone-template.md),
// and scripts/check-monument-claims.mjs checks every episode.
//
// Episode shape:
// {
//   slug: "tipu-summer-palace-the-lost-colour",
//   episode: 1,
//   monument: "tipu-summer-palace-bengaluru",   // must be a slug in lib/monuments
//   title: "The lost colour of Tipu Sultan's Summer Palace",
//   published: "2026-10-06",
//   updated: "2026-10-06",
//   seo: { title, description },
//   answer: [paragraph],                         // 2–3 sentences: what is gone
//   sections: [                                  // these four ids, in this order
//     { id: "the-monument", heading: "The monument", paragraphs: [...] },
//     { id: "what-is-gone", heading: "The thing that is gone", paragraphs: [...] },
//     { id: "reconstruction", heading: "The reconstruction", paragraphs: [...] },
//     { id: "the-gap", heading: "The honest gap", paragraphs: [...] },
//   ],
//   sources: { id: { name, publisher, url | onSite | internal } },
// }

import tipuSummerPalace from "../monuments/tipu-summer-palace-bengaluru.js";

export const EPISODE_SECTION_IDS = ["the-monument", "what-is-gone", "reconstruction", "the-gap"];

// Episode text restates claims already sourced on the monument's page (lib/monuments), at the
// same tier, so the two can never disagree.
const lostColour = {
	slug: "tipu-summer-palace-the-lost-colour",
	episode: 1,
	monument: "tipu-summer-palace-bengaluru",
	title: "The lost colour of Tipu Sultan's Summer Palace",
	published: "2026-12-29",
	updated: "2026-12-29",
	seo: {
		title: "The lost colour of Tipu Sultan's Summer Palace",
		description:
			"Tipu Sultan's Summer Palace in Bengaluru is dark bare teak today. In 1792 its front was painted green, gold and salmon-red. What the one record shows.",
	},
	images: [tipuSummerPalace.images[0]],
	answer: [
		{
			text: "The colour on the outside of Tipu Sultan's Summer Palace is gone. The pillars are dark polished timber today, but a watercolour made on the spot in February 1792 shows the same front painted in pale grounds, blue-green, salmon-red and gold.",
			cite: ["hunter", "pm"],
			tier: "confirmed",
		},
	],
	sections: [
		{
			id: "the-monument",
			heading: "The monument",
			paragraphs: [
				{
					text: "The palace is a two-storey teak building on a low stone platform in Bengaluru. Hyder Ali began it inside the walls of Bangalore Fort, and it was finished under his son, Tipu Sultan. It still stands, and the Archaeological Survey of India maintains it.",
					cite: ["wikipedia", "karnatakaGov"],
					tier: "confirmed",
				},
			],
		},
		{
			id: "what-is-gone",
			heading: "The thing that is gone",
			paragraphs: [
				{
					text: "Lieutenant James Hunter inscribed his sheet \"A View of Tippoos Palace at Bangalore Feby. 92.\". It shows a blue-green trellis on the pale lower walls and scattered blue-green sprigs above. The arches are outlined in salmon-red with an ochre inner line. The shafts are fluted alternately green and gold, on red bases, under gold capitals with red details. A white pierced parapet runs along the roof.",
					cite: ["hunter", "pm"],
					tier: "confirmed",
				},
				{
					text: "Inside, some paint survives: a pale floral pattern on a brick-red ground, with a frieze of gold flowers and leaves on white. That is a second scheme on a different surface. It does not contradict Hunter, who recorded one outside face.",
					cite: ["hunter", "pm"],
					tier: "confirmed",
				},
			],
		},
		{
			id: "reconstruction",
			heading: "The reconstruction",
			paragraphs: [
				{
					text: "In the Epocheye app the outside colonnade is painted as Hunter recorded it, and the inside walls carry the red-ground floral style of the surviving fragments. The pattern on the inner walls and ceilings follows the Daria Daulat Bagh at Srirangapatna, another palace of Tipu Sultan's whose wall paintings survive. It is a reconstruction of the style, not a copy of these rooms.",
					cite: ["hunter", "pm", "ddb", "epocheyeApp"],
					tier: "estimate",
				},
			],
		},
		{
			id: "the-gap",
			heading: "The honest gap",
			paragraphs: [
				{
					text: "Hunter painted one outside face. No source we could reach records what was painted in each room, or whether any painted canvas survives on the wooden ceilings.",
					cite: ["pm"],
					tier: "unrecorded",
				},
			],
		},
	],
	sources: Object.fromEntries(
		["hunter", "wikipedia", "karnatakaGov", "ddb", "pm", "epocheyeApp"].map((id) => [id, tipuSummerPalace.sources[id]]),
	),
};

export const EPISODES = [lostColour];

export function getEpisode(slug) {
	return EPISODES.find((e) => e.slug === slug) ?? null;
}

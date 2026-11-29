// "Where do you want this next?": one question, asked when the Prologue ends and again when
// Chapter 1 ends, in Story view and in the open world. The answer is a cookieless analytics
// event (play_events, name "where_next"); the admin dashboard counts the answers.

import { track } from "@/lib/play/api";

export const WHERE_QUESTION = "Where do you want this next?";

export const WHERE_OPTIONS = [
	{ id: "home", label: "From home, more places like this" },
	{ id: "site", label: "On my phone, standing at the real site" },
	{ id: "both", label: "Both" },
];

// The chapters after which the question is asked, and the name each point is stored under.
const ASK_AFTER = { prologue: "prologue", ch1: "chapter1" };

export function whereAskAfter(chapterId) {
	return ASK_AFTER[chapterId] || null;
}

const key = (slug, at) => `epocheye-play:where-next:${slug}:${at}`;

// Asked once per point per browser: a replay does not ask again.
export function whereAnswered(slug, at) {
	try {
		return !!window.localStorage.getItem(key(slug, at));
	} catch {
		return false;
	}
}

// choice: an option id, or "skip" when the player closes the card without answering.
export function recordWhere(slug, at, choice, view) {
	try {
		window.localStorage.setItem(key(slug, at), choice);
	} catch {
		// Private windows: the card may ask again next time, which is harmless.
	}
	track("where_next", { site: slug, props: { choice, at, view } });
}

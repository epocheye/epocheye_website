// Whether this visitor is asked before Google Analytics starts (lib/analytics/ga.js): the European
// Union, the rest of the EEA, the UK and Switzerland, where analytics cookies need consent first.
// Vercel gives each request the visitor's country. Without one (local runs, unknown) we ask.
// The answer is all that is sent back: not the country, and nothing is stored.

const ASK = new Set([
	"AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
	"IS", "LI", "NO",
	"GB", "CH",
]);

export const dynamic = "force-dynamic";

export function GET(request) {
	const country = (request.headers.get("x-vercel-ip-country") || "").toUpperCase();
	return Response.json({ ask: !country || ASK.has(country) }, { headers: { "Cache-Control": "private, no-store" } });
}

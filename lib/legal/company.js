import { LEGAL_NAME } from "@/lib/site";

// The company facts the legal pages print. A null field is left off the page, so nothing half
// finished is ever shown. Fill these in once the owner confirms them; no page needs editing.
export const COMPANY = {
	legalName: LEGAL_NAME,
	email: "support@epocheye.app",
	registeredOffice: null, // full address, as registered
	cin: null, // company identification number
	grievanceOfficer: null, // { name: "…", title: "…" }
};

export const EFFECTIVE = "30 December 2026";

export const LEGAL_PAGES = [
	{ href: "/user-policy", label: "User Policy" },
	{ href: "/privacy", label: "Privacy Policy" },
	{ href: "/terms", label: "Terms of Service" },
];

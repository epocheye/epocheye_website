import Link from "next/link";
import PageShell from "@/components/monuments/PageShell";
import { COMPANY, EFFECTIVE, LEGAL_PAGES } from "@/lib/legal/company";

const link = "text-white/85 underline decoration-white/30 underline-offset-4 hover:text-white";

export function A({ href, children }) {
	if (href.startsWith("/") || href.startsWith("#"))
		return (
			<Link href={href} className={link}>
				{children}
			</Link>
		);
	return (
		<a href={href} className={link} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
			{children}
		</a>
	);
}

export const Mail = () => <A href={`mailto:${COMPANY.email}`}>{COMPANY.email}</A>;

export const P = ({ children }) => <p>{children}</p>;

export const List = ({ children }) => <ul className="list-disc space-y-2.5 pl-5 marker:text-white/30">{children}</ul>;

/** A list item that opens with its subject in stronger type. */
export const Item = ({ name, children }) => (
	<li>
		{name && <span className="text-white/90">{name}. </span>}
		{children}
	</li>
);

export const Sub = ({ children }) => <h3 className="pt-3 text-base font-semibold text-white/90">{children}</h3>;

/** How to complain, and who the company is. The same words on all three pages. */
export function Grievance() {
	const { legalName, registeredOffice, cin, grievanceOfficer } = COMPANY;
	return (
		<>
			<P>
				Email <Mail />. Put &ldquo;Grievance&rdquo; in the subject if it is a complaint, and tell us the email on your account and what
				happened. We confirm that we have your complaint within 48 hours and settle it within one month.
			</P>
			<P>
				{legalName}
				{cin && `, CIN ${cin}`}, India.
				{registeredOffice && ` Registered office: ${registeredOffice}.`}
				{grievanceOfficer && ` Grievance Officer: ${grievanceOfficer.name}, ${grievanceOfficer.title}.`}
			</P>
		</>
	);
}

/** One layout for the User Policy, Privacy Policy and Terms: summary, contents, numbered sections. */
export default function LegalPage({ path, title, summary, sections }) {
	return (
		<PageShell crumbs={[{ name: title, path, current: true }]}>
			<nav aria-label="Policies" className="mb-10 flex flex-wrap gap-2">
				{LEGAL_PAGES.map((p) => (
					<Link
						key={p.href}
						href={p.href}
						aria-current={p.href === path ? "page" : undefined}
						className={`rounded-full border px-4 py-2 text-xs transition-colors ${
							p.href === path ? "border-white/50 text-white" : "border-white/15 text-white/60 hover:border-white/40 hover:text-white"
						}`}>
						{p.label}
					</Link>
				))}
			</nav>

			<article>
				<header className="mb-12">
					<h1 className="font-montserrat text-3xl font-semibold leading-tight text-white sm:text-5xl">{title}</h1>
					<p className="mt-4 text-sm text-white/50">In force from {EFFECTIVE}</p>
					<div className="mt-8 space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-5 text-base leading-relaxed text-white/75">
						<h2 className="font-semibold text-white">In short</h2>
						<ul className="list-disc space-y-2 pl-5 marker:text-white/30">
							{summary.map((s) => (
								<li key={s}>{s}</li>
							))}
						</ul>
					</div>
				</header>

				<nav aria-label="On this page" className="mb-14">
					<ol className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
						{sections.map((s, i) => (
							<li key={s.id}>
								<a href={`#${s.id}`} className="text-white/60 hover:text-white">
									{i + 1}. {s.title}
								</a>
							</li>
						))}
					</ol>
				</nav>

				{sections.map((s, i) => (
					<section key={s.id} id={s.id} className="mt-12 scroll-mt-8">
						<h2 className="mb-5 font-montserrat text-xl font-semibold text-white sm:text-2xl">
							{i + 1}. {s.title}
						</h2>
						<div className="space-y-4 text-base leading-relaxed text-white/70">{s.body}</div>
					</section>
				))}
			</article>
		</PageShell>
	);
}

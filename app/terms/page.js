import LegalPage, { A, Grievance, Item, List, Mail, P } from "@/components/legal/LegalPage";
import { COMPANY } from "@/lib/legal/company";
import { SITE_NAME } from "@/lib/site";

const PATH = "/terms";
const title = "Terms of Service";
const description = "The agreement between you and Epocheye Private Limited for the Epocheye app, website, passes and Epocheye Play.";

export const metadata = {
	title: `${title} | ${SITE_NAME}`,
	description,
	alternates: { canonical: PATH },
	openGraph: { type: "website", siteName: SITE_NAME, url: PATH, title: `${title} | ${SITE_NAME}`, description },
};

const SUMMARY = [
	"These terms are a contract between you and Epocheye Private Limited.",
	"A pass is one payment for the site and time shown before you pay. It does not renew.",
	"Reconstructions are our best reading of the evidence, not a record of exactly what stood there.",
	"Nothing here takes away rights the law gives you as a consumer.",
];

const SECTIONS = [
	{
		id: "agreement",
		title: "The agreement",
		body: (
			<>
				<P>
					{COMPANY.legalName} (&ldquo;Epocheye&rdquo;, &ldquo;we&rdquo;) runs the Epocheye app, this website, Epocheye Play and our virtual walks
					(together, the &ldquo;Service&rdquo;). By using the Service you agree to these terms and to our{" "}
					<A href="/user-policy">User Policy</A>. If you do not agree, please do not use it.
				</P>
				<P>
					Our <A href="/privacy">Privacy Policy</A> explains what we do with your data.
				</P>
			</>
		),
	},
	{
		id: "eligibility",
		title: "Who can use Epocheye",
		body: (
			<P>
				You must be 18 or older to agree to these terms and to buy a pass. If you are 13 to 17, a parent or guardian must agree for you and make
				any purchase. Epocheye is not for children under 13.
			</P>
		),
	},
	{
		id: "account",
		title: "Your account",
		body: (
			<P>
				The app needs an account with your name, email and phone number. Keep these correct and keep your sign-in safe. You are responsible for
				what happens on your account until you tell us it has been misused.
			</P>
		),
	},
	{
		id: "service",
		title: "What the Service does",
		body: (
			<>
				<P>
					Epocheye shows places as the historical record describes them, using augmented reality, 3D reconstructions, narration and text. The
					record has gaps and sources disagree. Where we estimate, we aim to say so. Do not rely on a reconstruction as a survey, a valuation or
					academic proof.
				</P>
				<P>
					What you can see depends on the site and on your phone, its sensors, your location and your connection. We may add, change or remove
					sites and features. If we remove something you have paid for while your pass is running, section 6 applies.
				</P>
			</>
		),
	},
	{
		id: "passes",
		title: "Passes and payment",
		body: (
			<List>
				<Item name="Price">The full price is shown before you pay. It can differ by site and by the country you are in.</Item>
				<Item name="What you get">A pass opens the paid parts of the site or sites named in the app, for the time shown there.</Item>
				<Item name="When it starts">The time starts when your payment goes through, so buy it when you are ready to begin.</Item>
				<Item name="No renewal">Each pass is a single payment. We do not charge you again.</Item>
				<Item name="Payment">
					Razorpay takes the payment under its own terms. We do not see or keep your full card number or UPI PIN.
				</Item>
				<Item name="Codes">Promo and free access codes have no cash value and work only on the terms shown with them.</Item>
				<Item name="Entry tickets">A pass is not a ticket to the monument.</Item>
			</List>
		),
	},
	{
		id: "refunds",
		title: "If something goes wrong with a pass",
		body: (
			<P>
				If you were charged and the pass did not open, or a fault on our side stopped you using it, email <Mail /> with your account email and the
				payment reference. We will check it and put it right by restoring your access or refunding you. Refunds go back to the way you paid. This
				does not limit any refund the law gives you.
			</P>
		),
	},
	{
		id: "safety",
		title: "Your safety",
		body: (
			<P>
				The app asks you to look at a screen in a real place. Watch your surroundings, follow the site&apos;s staff and signs, and do not go
				anywhere closed because the app shows it. The <A href="/user-policy#at-the-monument">User Policy</A> has the full list.
			</P>
		),
	},
	{
		id: "our-content",
		title: "Our content",
		body: (
			<P>
				The software, 3D models, narration, text and design belong to Epocheye or to the people who license them to us. We give you a personal,
				non-exclusive, non-transferable right to use them through the Service, for as long as these terms apply to you. Third-party works keep
				their own licences, shown where they are credited. The <A href="/user-policy#content">User Policy</A> says what you can share.
			</P>
		),
	},
	{
		id: "your-content",
		title: "What you send us",
		body: (
			<P>
				Anything you upload or send, such as a profile photo or feedback, stays yours. You let us store, copy and show it, worldwide and without
				payment, as needed to run and promote the Service. You confirm that you have the right to share it. We may use ideas and corrections you
				send without owing you anything.
			</P>
		),
	},
	{
		id: "third-parties",
		title: "Other companies",
		body: (
			<P>
				The Service relies on others, including Google Play, Google Maps, Google Play Services for AR and Razorpay. Their own terms cover their
				services. We do not run the monuments and do not speak for their owners or authorities.
			</P>
		),
	},
	{
		id: "ending",
		title: "Leaving, and closing an account",
		body: (
			<P>
				You can stop at any time and <A href="/delete-account">ask us to delete your account</A>. We may suspend or close an account that breaks
				these terms or the User Policy. If we close the Service or end your access without you having broken a rule, we will refund the unused
				part of any running pass.
			</P>
		),
	},
	{
		id: "liability",
		title: "What we are responsible for",
		body: (
			<>
				<P>
					We provide the Service with reasonable care, but &ldquo;as is&rdquo;. We do not promise that it will always be available, free of
					errors or historically exact.
				</P>
				<P>
					As far as the law allows, we are not liable for indirect loss, lost profit or lost data. Nothing in these terms limits liability that
					cannot be limited by law, including for death or injury caused by negligence, for fraud, or your rights under the Consumer Protection
					Act, 2019 or the consumer law where you live.
				</P>
			</>
		),
	},
	{
		id: "play",
		title: "Epocheye Play",
		body: (
			<>
				<P>
					These points apply to the history game at <A href="/play">/play</A>, along with the rest of these terms.
				</P>
				<List>
					<Item>Play is free. There is nothing to buy in it.</Item>
					<Item>Display names come from a fixed list. You cannot type your own.</Item>
					<Item>We may reset leaderboards, streaks and votes at any time.</Item>
					<Item>
						Your choices in the game are about evidence and method. They do not change history, and the facts are the same for every player.
					</Item>
				</List>
			</>
		),
	},
	{
		id: "creators",
		title: "Creators",
		body: <P>People in our creator program also agree to separate creator terms. Where the two differ, the creator terms apply to that program.</P>,
	},
	{
		id: "law",
		title: "Law and disputes",
		body: (
			<P>
				Indian law applies, and courts in India can decide disputes. If you are a consumer, you can also use the consumer commission or court
				where you live, and you keep the protection of your local consumer law. Please write to us first. Most problems are quicker to fix that
				way.
			</P>
		),
	},
	{
		id: "changes",
		title: "Changes to these terms",
		body: (
			<P>
				We may update these terms. The date at the top shows the current version. If a change matters to you, we will tell you in the app, on this
				site or by email before it applies. A change does not alter a pass you have already bought.
			</P>
		),
	},
	{ id: "contact", title: "Complaints and contact", body: <Grievance /> },
];

export default function TermsPage() {
	return <LegalPage path={PATH} title={title} summary={SUMMARY} sections={SECTIONS} />;
}

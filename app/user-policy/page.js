import LegalPage, { A, Grievance, Item, List, Mail, P } from "@/components/legal/LegalPage";
import { SITE_NAME } from "@/lib/site";

const PATH = "/user-policy";
const title = "User Policy";
const description = "The rules for using Epocheye: your account, your safety at a monument, our content, and what happens if a rule is broken.";

export const metadata = {
	title: `${title} | ${SITE_NAME}`,
	description,
	alternates: { canonical: PATH },
	openGraph: { type: "website", siteName: SITE_NAME, url: PATH, title: `${title} | ${SITE_NAME}`, description },
};

const SUMMARY = [
	"Watch where you are walking. The rules of the monument come before the app.",
	"Use your own account and your own pass.",
	"Enjoy and share what you see. Do not copy, extract or sell it.",
	"If you break these rules we can suspend your access. You can ask us to look again.",
];

const SECTIONS = [
	{
		id: "who",
		title: "Who this covers",
		body: (
			<P>
				This policy covers everyone who uses the Epocheye app, this website, Epocheye Play and our virtual walks. It is part of our{" "}
				<A href="/terms">Terms of Service</A>. How we handle your data is in our <A href="/privacy">Privacy Policy</A>.
			</P>
		),
	},
	{
		id: "at-the-monument",
		title: "At the monument",
		body: (
			<>
				<List>
					<Item name="Stay aware">Look up often. Stop walking before you study the screen, above all on stairs, ledges and wet stone.</Item>
					<Item name="Follow the site's rules">
						Do what the staff, guards and signs tell you, including where cameras or phones are not allowed. Their rules come before
						anything the app shows.
					</Item>
					<Item name="Do no harm">Do not touch, climb, mark or lean on the monument to get a better view.</Item>
					<Item name="Stay where visitors may go">
						The app can show a room, wall or path that is closed today or no longer exists. That is not permission to go there.
					</Item>
					<Item name="Respect other visitors">Do not block paths or film people without asking. Use headphones where others are close.</Item>
					<Item name="Look after children">An adult should be with any child using the app at a site.</Item>
					<Item name="Never while driving or riding">Do not use the app then.</Item>
				</List>
				<P>An Epocheye pass is not an entry ticket. Buy the monument&apos;s own ticket where one is needed.</P>
			</>
		),
	},
	{
		id: "account",
		title: "Your account and pass",
		body: (
			<List>
				<Item>Give your real email and phone number, and keep them up to date.</Item>
				<Item>Keep your sign-in to yourself. Tell us quickly if you think someone else has used your account.</Item>
				<Item>One pass is for one account. Do not sell it, rent it out or share your sign-in so others can use it.</Item>
				<Item>Do not fake your location, or misuse promo codes, free access or free extensions.</Item>
				<Item>
					If you are under 18, a parent or guardian must agree to these rules for you and make any purchase. Epocheye is not for children under
					13.
				</Item>
			</List>
		),
	},
	{
		id: "content",
		title: "Using what we make",
		body: (
			<>
				<P>
					You can take photos and screenshots and post them, for yourself and on your own social accounts. Please say they are from Epocheye, and
					do not pass off a reconstruction as a real photograph.
				</P>
				<P>Without our written permission, do not:</P>
				<List>
					<Item>copy, download, extract or republish our 3D models, narration, images or text</Item>
					<Item>use the app or our content in a paid tour, class, film, game or product</Item>
					<Item>collect our content with bots or scripts to build a dataset or to train a model</Item>
					<Item>remove credits, source notes or logos</Item>
				</List>
				<P>
					Search engines and AI assistants may read and quote our public web pages with a link. For anything else, write to <Mail />.
				</P>
			</>
		),
	},
	{
		id: "not-allowed",
		title: "What is not allowed",
		body: (
			<List>
				<Item>Breaking the law, or helping someone else to.</Item>
				<Item>Harassing, threatening or impersonating anyone.</Item>
				<Item>
					Using a reconstruction to insult a religion, community or person, to spread hatred, or to present false history as fact.
				</Item>
				<Item>A name, photo or message that is obscene, hateful, misleading or not yours to use.</Item>
				<Item>Getting round a payment, a time limit or a security check.</Item>
				<Item>Taking the app apart, except where the law gives you that right.</Item>
				<Item>Overloading, attacking or trying to get into our systems or other people&apos;s accounts.</Item>
				<Item>Using bots to cheat in Epocheye Play, its votes or its leaderboards.</Item>
			</List>
		),
	},
	{
		id: "report",
		title: "Tell us about a problem",
		body: (
			<List>
				<Item name="A person or content that breaks these rules">
					Email <Mail /> with a screenshot or link.
				</Item>
				<Item name="A mistake in the history">Tell us what is wrong and, if you can, the source. We correct what the evidence supports.</Item>
				<Item name="Your work used without credit">Send us the work, where you saw it and proof that it is yours.</Item>
				<Item name="A security hole">
					Write to us before you tell anyone else, and do not open, change or keep other people&apos;s data while testing.
				</Item>
				<Item name="An emergency at a site">Tell the site staff or call 112 first. We cannot send help.</Item>
			</List>
		),
	},
	{
		id: "enforcement",
		title: "If a rule is broken",
		body: (
			<>
				<P>
					We look at what happened and act in proportion. We may warn you, remove content, cancel a misused code, or suspend or close your
					account. If someone is at risk or the law may have been broken, we may act at once and tell the authorities.
				</P>
				<P>We will tell you why unless the law or someone&apos;s safety stops us. If you think we got it wrong, reply and a person will look again.</P>
			</>
		),
	},
	{ id: "contact", title: "Complaints and contact", body: <Grievance /> },
];

export default function UserPolicyPage() {
	return <LegalPage path={PATH} title={title} summary={SUMMARY} sections={SECTIONS} />;
}

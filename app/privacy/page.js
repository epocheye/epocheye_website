import { GaChoice } from "@/components/analytics/GoogleAnalytics";
import LegalPage, { A, Grievance, Item, List, Mail, P, Sub } from "@/components/legal/LegalPage";
import { GA_ID } from "@/lib/analytics/ga";
import { COMPANY } from "@/lib/legal/company";
import { SITE_NAME } from "@/lib/site";

// Written from the code of this site and its API, and of app 1.6.1 (12 Dec 2026). Google Play had a
// newer app, 2.0.2, whose code was not on GitHub: check this page against it. If the code
// changes what is collected, sent or kept, change this page with it. The "play" section is
// summarised at /play/privacy: keep the two in step.

const PATH = "/privacy";
const title = "Privacy Policy";
const description = "What Epocheye collects in the app and on this website, why, who we share it with, how long we keep it and how to have it deleted.";

export const metadata = {
	title: `${title} | ${SITE_NAME}`,
	description,
	alternates: { canonical: PATH },
	openGraph: { type: "website", siteName: SITE_NAME, url: PATH, title: `${title} | ${SITE_NAME}`, description },
};

const SUMMARY = [
	"We do not sell your data and we show no ads.",
	"We collect what the app needs: your account, your location at our sites, your passes and how the app is used.",
	"Pictures you send to recognise an object go to our servers and to Google's AI.",
	"Camera, location, step counting and notifications work only if you allow them on your phone.",
	"You can ask for a copy of your data, a correction or deletion at any time.",
];

const SECTIONS = [
	{
		id: "who",
		title: "Who we are",
		body: (
			<P>
				{COMPANY.legalName} (&ldquo;Epocheye&rdquo;, &ldquo;we&rdquo;) decides how your data is used in the Epocheye app (com.epocheye), this
				website, Epocheye Play and our virtual walks. For anything about your data, email <Mail />.
			</P>
		),
	},
	{
		id: "app",
		title: "What the app collects",
		body: (
			<List>
				<Item name="Your account">
					Name, email and phone number. If you sign in with Google or Apple, we get the name and email they send us, and a sign-in id. You can add
					a profile photo.
				</Item>
				<Item name="Your location">
					With your permission, and only while the app is open. We use it to find sites near you, guide you and place the reconstruction. While you
					are signed in, the app sends its position about once a minute. We store it only when you are at one of our sites, as a visit with the
					place, position and time. A position elsewhere is checked and not stored against you. Searches for nearby places are cached by area, without your name or account.
				</Item>
				<Item name="Your camera">
					With your permission, to draw the past over the live view and to recognise objects. When you use the app to recognise an object, it
					sends that picture to our servers, and Google&apos;s Gemini models identify it for us. If the object is not recognised, we may keep the
					picture with the place it was taken, to work out what it is and improve recognition. On some phones and sites, Google&apos;s augmented
					reality service also uses the camera view to work out where you are (see section 5).
				</Item>
				<Item name="Your movement">
					With your permission, the step counter and motion sensors move you through a reconstruction. We do not store your step count.
				</Item>
				<Item name="Passes and payments">
					What you bought, the amount, the date, the code you used and the Razorpay order and payment ids. Razorpay takes the payment. We do not
					see or store your full card number or UPI PIN. We use your IP address to work out your country, because prices can differ.
				</Item>
				<Item name="What you do in the app">
					Screens opened, buttons used, sites visited and saved, stamps earned, crashes and errors. Each record carries an id for that install,
					your account once you sign in, your phone model, its system version and the app version.
				</Item>
				<Item name="How the reconstruction ran">
					How bright the room was, how far you walked in the view, how well tracking held and how your phone coped. The &ldquo;Help improve this site&rdquo; switch in Settings
					controls this.
				</Item>
				<Item name="Notifications">A device token, so we can send them, and your choices about them.</Item>
				<Item name="Links you share">The site and title in the link. Anyone who has the link can open it.</Item>
			</List>
		),
	},
	{
		id: "ai",
		title: "AI features",
		body: (
			<>
				<P>
					Google&apos;s Gemini models recognise objects in the pictures you send. Try to keep people out of those pictures. AI can be wrong, so
					check the source shown with an answer.
				</P>
				<P>
					Some versions of the app also have a chat with an AI guide. Gemini writes the replies, and we keep the chat with your account. Do not
					type anything private into it. You can ask us to delete your pictures and chats.
				</P>
			</>
		),
	},
	{
		id: "website",
		title: "What the website collects",
		body: (
			<>
				<List>
					<Item name="Forms">
						What you type into a waitlist, early access, reservation or account deletion form, such as your email. Some forms also keep your
						country, the link that brought you or a one-way code made from your IP address, which stops spam.
					</Item>
					<Item name="Creator codes">
						When you scan a creator&apos;s QR code, we keep the code, the time, your type of phone and a one-way code made from your IP address, so
						the right creator is credited.
					</Item>
					<Item name="Visit counts">
						Vercel Web Analytics counts page views and Vercel Speed Insights measures how fast pages load. Neither uses cookies.
					</Item>
				</List>
				{GA_ID ? (
					<>
						<Sub>Google Analytics and cookies</Sub>
						<P>
							Google Analytics counts visits and what people do on the site, Play included. In the European Union, the rest of the European
							Economic Area, the UK and Switzerland it loads only after you press Allow. Elsewhere it is on from your first visit, and you can turn
							it off here at any time. It sets cookies and sends Google your IP address, browser details and the pages you open. It does not load
							if your browser sends Do Not Track or Global Privacy Control.
						</P>
						<GaChoice />
					</>
				) : null}
			</>
		),
	},
	{
		id: "sharing",
		title: "Who we share it with",
		body: (
			<>
				<P>These companies handle data for us or as part of a feature you use, and only what that job needs:</P>
				<List>
					<Item name="Amazon Web Services, Neon, Upstash and Vercel">Hosting, databases and this website.</Item>
					<Item name="Google">
						Sign-in, push notifications, maps, website analytics, and the Gemini models that recognise objects and write AI replies. The app also runs on Google Play Services for AR (ARCore), which is provided
						by Google and governed by the <A href="https://policies.google.com/privacy">Google Privacy Policy</A>. Where a site uses its Geospatial
						feature, visual data from your camera goes to Google to find your position.
					</Item>
					<Item name="Apple">Sign-in, if you choose it.</Item>
					<Item name="Razorpay">Payments.</Item>
					<Item name="Cloudinary">Storing profile photos and other images, which can include pictures sent for recognition.</Item>
					<Item name="Geoapify">Place search. It gets the position or words you search with, not your name.</Item>
					<Item name="Resend">Sending Epocheye Play emails.</Item>
				</List>
				<P>
					We may also share data when the law requires it, to protect someone&apos;s safety or our rights, or with a buyer if the company is sold or
					merged, who must keep to this policy. We do not sell your data or share it for advertising.
				</P>
			</>
		),
	},
	{
		id: "why",
		title: "Why we use it",
		body: (
			<>
				<List>
					<Item name="To run the Service you asked for">Your account, your passes, finding sites and showing the reconstruction.</Item>
					<Item name="Because you agreed">
						Location, camera, movement, notifications, emails you signed up for, and analytics cookies where we must ask first. You can take
						your agreement back at any time.
					</Item>
					<Item name="To keep it working and make it better">Usage records, crash records and stopping fraud and misuse.</Item>
					<Item name="Because the law requires it">Payment and tax records.</Item>
				</List>
				<P>We make no decision about you by computer alone that has a legal or similarly serious effect.</P>
			</>
		),
	},
	{
		id: "retention",
		title: "How long we keep it",
		body: (
			<List>
				<Item name="Your account, visits, saved places and photo">Until you ask us to delete your account.</Item>
				<Item name="AI guide chats">Until you delete them or ask us to delete your account.</Item>
				<Item name="Pictures sent for recognition">
					If we keep one, until we no longer need it to improve recognition, or you ask us to delete it.
				</Item>
				<Item name="Payment records">As long as Indian tax and company law requires, even after your account is deleted.</Item>
				<Item name="Usage and crash records">
					While they help us fix and improve the app. When your account is deleted we delete them or remove the link to you. Totals that identify
					no one are kept.
				</Item>
				<Item name="Notification send logs">30 days.</Item>
				<Item name="Waitlist and form entries">Until the thing you signed up for has opened or closed, or until you ask us to delete them.</Item>
				<Item name="Epocheye Play">See section 11.</Item>
			</List>
		),
	},
	{
		id: "rights",
		title: "Your choices and rights",
		body: (
			<>
				<List>
					<Item name="Permissions">Turn location, camera, movement and notifications on or off in your phone&apos;s settings.</Item>
					<Item name="Delete your account">
						Use the <A href="/delete-account">account deletion page</A> or email us. We finish within 30 days and keep only what the law
						requires.
					</Item>
					<Item name="See, correct or move your data">Ask us for a copy, or tell us what is wrong.</Item>
					<Item name="Say no">Object to a use, ask us to limit it, or take back your consent. What we did before that stays lawful.</Item>
					<Item name="Name someone">Choose a person to use these rights for you if you die or cannot act.</Item>
				</List>
				<P>
					Email <Mail />. It is free. We may first check that the account is yours, and we answer within 30 days. If you are not satisfied, you can
					complain to the Data Protection Board of India or, in the EU or UK, to your local data protection authority.
				</P>
			</>
		),
	},
	{
		id: "transfers",
		title: "Where it is kept, and how we protect it",
		body: (
			<>
				<P>
					Our app servers are in Mumbai, India. Some of the companies in section 5 handle data in other countries, including the United States,
					where privacy law can differ from yours.
				</P>
				<P>
					Data travels over encrypted connections, passwords are stored only in hashed form, and access is limited to people who need it. No system
					is perfectly safe. If a breach affects you, we will tell you and the authorities as the law requires.
				</P>
			</>
		),
	},
	{
		id: "children",
		title: "Children",
		body: (
			<P>
				Epocheye is not for children under 13. If you are 13 to 17, a parent or guardian must agree before you make an account. If you think a child
				has given us data without that, email us and we will delete it.
			</P>
		),
	},
	{
		id: "play",
		title: "Epocheye Play",
		body: (
			<>
				<P>
					Play is a free history game at <A href="/play">/play</A>. You need no account and no name. This is what it keeps, and why.
				</P>
				<Sub>What Play stores</Sub>
				<List>
					<Item name="A random id">
						Your browser makes it and keeps it in local storage. It is not linked to your name. Play itself sets no cookies.
						{GA_ID ? " Google Analytics does, unless you turn it off (section 4)." : ""}
					</Item>
					<Item name="A display name">Made up, from a fixed list. Leaderboards show only that name.</Item>
					<Item name="Your progress">
						Your place in each level stays in your browser. Our server keeps the chapters you finish, your first answer at each choice, how long the
						level took, the lens you chose and your year vote.
					</Item>
					<Item name="The daily puzzle and votes">Your daily answers and their times, and your weekly vote for the next site.</Item>
					<Item name="Where you came from">
						The creator code from the link you followed, and the site or tag that sent you. We keep a code only if it is an active creator code, and
						store it with your random id, runs and events so that creator is credited. The first code you arrive with is the one we keep.
					</Item>
					<Item name="Your email">Only if you give it, with the time you agreed.</Item>
				</List>
				<P>
					Play&apos;s records hold no IP address and no browser or device details. Our server holds your IP address in memory for a short time to
					limit requests, and does not save it. A shared card holds the site, your lens, your choices and your year vote, not your id or name.
				</P>
				<Sub>Events</Sub>
				<P>
					Play counts what happens in the game, without cookies: a level or chapter started or finished, a choice, the proof switch, a share, an
					email given, a button tapped, a page opened, and whether the open world loaded, how long it took and at what quality. Each event carries
					your random id, the page, the time, where you came from and the creator code.
				</P>
				<P>
					If your browser sends Do Not Track or Global Privacy Control, Play sends no events, does not record your progress through a level and
					ignores the creator code and source. Daily answers, votes, shared cards and an email you give still count.
				</P>
				<Sub>Email</Sub>
				<List>
					<Item>
						Play asks for an email only so your vote for the next site counts, to let you play a new site a week early, or to move your Play name,
						votes and streak to another device.
					</Item>
					<Item>We keep it only if you tick the box, which starts empty, and it is confirmed only when you open our link and tap Confirm.</Item>
					<Item>A request nobody confirms stops working after 14 days and is then deleted.</Item>
					<Item>
						Every Play email has a link to stop them, where you can also delete your address. After that we keep a short one-way code made from it,
						not the address, so we never email it again, and a log of when each Play email was sent under the same code.
					</Item>
				</List>
				<Sub>How long, and deleting it</Sub>
				<P>
					We keep Play records until you ask us to delete them or we close Play. To remove the random id and your place in each level, clear this
					site&apos;s data in your browser. To delete the records on our server, email <Mail /> from the address you gave Play. Without an email we
					cannot tell which records are yours.
				</P>
			</>
		),
	},
	{
		id: "changes",
		title: "Changes to this policy",
		body: (
			<P>
				The date at the top shows the current version. If a change affects how we use your data, we will tell you in the app, on this site or by
				email before it applies, and ask you again where the law says we must.
			</P>
		),
	},
	{ id: "contact", title: "Complaints and contact", body: <Grievance /> },
];

export default function PrivacyPage() {
	return <LegalPage path={PATH} title={title} summary={SUMMARY} sections={SECTIONS} />;
}

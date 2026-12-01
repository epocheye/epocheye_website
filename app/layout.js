import "./globals.css";
import "./fonts.css";
import { ONE_LINER, SITE_NAME, SITE_URL } from "@/lib/site";
import { organization, website } from "@/lib/seo/schema";
import JsonLd from "@/components/seo/JsonLd";
import SiteFontPreload from "@/components/SiteFontPreload";

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0A0A0A' }
  ],
}

export const metadata = {
  // Hard-coded canonical host: www.epocheye.com (apex and epocheye.app redirect here).
  metadataBase: new URL(SITE_URL),
  title: "Epocheye (Epoch Eye): monuments as the record describes them",
  description: ONE_LINER,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Epocheye (Epoch Eye): monuments as the record describes them",
    description: ONE_LINER,
  },
  twitter: {
    card: "summary_large_image",
    site: "@epocheyeinc",
    title: "Epocheye (Epoch Eye): monuments as the record describes them",
    description: ONE_LINER,
  },
  icons: {
    icon: [
      { url: "/logo-black.png", media: "(prefers-color-scheme: light)" },
      // { url: "/logo-white.png", media: "(prefers-color-scheme: dark)" },
    ],
  },
};

import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import { GA_ID } from "@/lib/analytics/ga";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        className="site-fonts antialiased"
      >
        <SiteFontPreload />
        <JsonLd data={[organization(), website()]} />
        {children}
        <Script 
          src="https://tally.so/widgets/embed.js" 
          strategy="lazyOnload"
        />
        <Analytics />
        <SpeedInsights />
        {GA_ID ? <GoogleAnalytics id={GA_ID} /> : null}
      </body>
    </html>
  );
}

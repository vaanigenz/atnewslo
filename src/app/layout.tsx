import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./reader.css";
import "./reader-v2.css";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://atnewslo.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AT@NewsLo — Voice of the Local | Markapuram, AP & Telangana News",
    template: "%s | AT@NewsLo",
  },
  description:
    "మార్కాపురం, ఆంధ్రప్రదేశ్, తెలంగాణ మరియు జాతీయ తాజా వార్తలు. Hyperlocal 60-word Telugu & English news, reels, jobs, and Panchangam.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "AT@NewsLo",
    title: "AT@NewsLo — Voice of the Local",
    description:
      "Verified 60-word hyperlocal news for Markapuram, Andhra Pradesh, Telangana & India in Telugu and English.",
    locale: "te_IN",
    alternateLocale: ["en_IN"],
  },
  twitter: {
    card: "summary_large_image",
    title: "AT@NewsLo — Voice of the Local",
    description: "Verified 60-word Telugu & English news for Markapuram, AP, Telangana & India.",
  },
  icons: {
    icon: [
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" },
      { url: "/brand/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AT@NewsLo",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#062356" },
    { media: "(prefers-color-scheme: dark)", color: "#062356" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="te" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1'){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{});});}`,
          }}
        />
      </body>
    </html>
  );
}

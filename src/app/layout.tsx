import type { Metadata } from "next";
import { Space_Grotesk, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  icons: {
    // Adaptive INVTL logo: black on light tabs, white on dark tabs. PNG fallback for older browsers.
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: '/apple-icon.png',
  },
  title: "Pitlane | INVTL",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${plexMono.variable}`}>
      <body className="min-h-screen flex flex-col bg-ink text-bone antialiased">
        <header className="border-b hairline">
          <div className="mx-auto max-w-6xl px-6 md:px-10 py-4 flex items-center justify-between">
            <a href="/pitlane/dashboard" className="font-display text-lg font-bold tracking-[0.32em]">
              INVTL <span className="font-mono text-xs font-normal tracking-[0.2em] text-dim">· PITLANE</span>
            </a>
            <div className="flex gap-4 font-mono text-xs text-dim">
              <a href="https://theinvtl.com" target="_blank" rel="noreferrer" className="hover:text-bone">Site ↗</a>
              <a href="https://tickets.theinvtl.com" target="_blank" rel="noreferrer" className="hover:text-bone">Tickets ↗</a>
              <a href="https://careers.theinvtl.com/pitlane/careers" target="_blank" rel="noreferrer" className="hover:text-bone">Careers ↗</a>
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}

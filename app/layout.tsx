import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Bricolage_Grotesque, Bungee, Itim, Permanent_Marker } from "next/font/google";
import { NavProgress } from "@/components/site/NavProgress";
import "./globals.css";

/** Marquee voice: big headings, numbers and grade letters. */
const marquee = Bungee({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marquee",
  display: "swap",
});

/** Everything else. Variable weight and optical size. */
const body = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-body",
  display: "swap",
});

/** The teacher's handwriting on the report card and test papers: an upright printed hand, chosen for easy reading. */
const handwriting = Itim({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-handwriting",
  display: "swap",
  // Only the school sheets use it, so other pages don't download it.
  preload: false,
});

/** The teacher's red marker: grades on the report card and test papers. */
const marker = Permanent_Marker({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-red-pen",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Learning TFT",
  description:
    "Learn Teamfight Tactics (TFT) from your very first game: short lessons, pictures to practice on, quizzes and a cheat sheet. Free, no account needed.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#121113",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${marquee.variable} ${body.variable} ${handwriting.variable} ${marker.variable}`}>
      <body>
        {/* The four accents as a thin stripe across the top of every page. */}
        <div aria-hidden="true" className="stripe h-1" />
        <NavProgress />
        {children}
        {/* Vercel Web Analytics: page views only, no cookies. Sends nothing in development. */}
        <Analytics />
      </body>
    </html>
  );
}

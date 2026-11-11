import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Bungee } from "next/font/google";
import "./globals.css";

/** Marquee voice: big headings, numbers and grade letters. */
const marquee = Bungee({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marquee",
  display: "swap",
});

/** Everything else. Variable optical size and width. */
const body = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Learning TFT",
  description:
    "Learn Teamfight Tactics (TFT) from your very first game: short lessons, then a private coaching grade for every game you play.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#160c2a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${marquee.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}

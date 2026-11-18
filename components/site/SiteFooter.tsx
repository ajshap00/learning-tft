import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { CONTACT_HREF, PRIVACY_HREF, TERMS_HREF } from "@/config/site";
import { SECTIONS } from "./sections";
import { YOUR_DATA_HREF } from "./YourData";

/**
 * One link row (2026-11-18 polish pass): the five sections in nav order, then the small print
 * (Your data, the legal pages, contact; Privacy, Terms and Contact are needed for Riot's production key).
 */
const FOOTER_LINKS = [
  ...SECTIONS,
  { href: YOUR_DATA_HREF, label: "Your data" },
  { href: PRIVACY_HREF, label: "Privacy" },
  { href: TERMS_HREF, label: "Terms" },
  { href: CONTACT_HREF, label: "Contact" },
];

/**
 * Every page's footer, the same in every layout (marketing, app, auth, not-found): the name, one row of
 * links and Riot's notice under them. Nine links need the full width, so the notice sits below the row at
 * every size (2026-11-18; it sat beside two shorter rows from 1024px before).
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line/60 py-10 sm:py-12">
      <Container className="flex flex-col gap-4">
        <div className="flex flex-col items-start gap-1">
          <p className="text-body font-extrabold text-ink-muted">Learning TFT</p>
          <nav aria-label="Footer">
            <ul className="m-0 -ml-2 flex list-none flex-wrap p-0">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-12 items-center rounded-control px-2 text-small font-bold text-ink-muted underline underline-offset-4 hover:text-ink"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="max-w-[60ch] text-small text-ink-muted">
          Learning TFT isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or
          opinions of Riot Games or anyone officially involved in producing or managing Riot Games
          properties. Riot Games, and all associated properties are trademarks or registered
          trademarks of Riot Games, Inc.
        </p>
      </Container>
    </footer>
  );
}

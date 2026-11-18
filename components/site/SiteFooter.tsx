import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { CONTACT_HREF, PRIVACY_HREF, TERMS_HREF } from "@/config/site";
import { LEARNING_SECTIONS } from "./sections";
import { YOUR_DATA_HREF } from "./YourData";

/** Two rows: the learning tools, then the small print (data, legal pages, contact). */
const FOOTER_ROWS = [
  LEARNING_SECTIONS,
  [
    { href: YOUR_DATA_HREF, label: "Your data" },
    { href: PRIVACY_HREF, label: "Privacy" },
    { href: TERMS_HREF, label: "Terms" },
    { href: CONTACT_HREF, label: "Contact" },
  ],
];

/**
 * Every page's footer: the name, two short rows of links (learning tools, then the small print) and Riot's notice.
 * The links sit above the notice until 1024px and beside it from there (2026-11-16: the old narrow
 * link column wrapped two links per row and left gaps under them).
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line/60 py-10 sm:py-12">
      <Container className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
        <div className="flex flex-col items-start gap-1">
          <p className="text-body font-extrabold text-ink-muted">Learning TFT</p>
          <nav aria-label="Footer">
            {FOOTER_ROWS.map((row) => (
              <ul key={row[0].href} className="m-0 -ml-2 flex list-none flex-wrap p-0">
                {row.map((link) => (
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
            ))}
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

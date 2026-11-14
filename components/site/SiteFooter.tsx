import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { YOUR_DATA_HREF } from "./YourData";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line/60 py-10 sm:py-12">
      <Container className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-12">
        <div className="flex shrink-0 flex-col items-start gap-1">
          <p className="font-display text-base tracking-wide text-ink-muted">Learning TFT</p>
          <Link
            href={YOUR_DATA_HREF}
            className="-ml-2 inline-flex min-h-12 items-center rounded-control px-2 text-sm font-bold text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Your data
          </Link>
        </div>
        <p className="max-w-[60ch] text-sm leading-relaxed text-ink-muted">
          Learning TFT isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or
          opinions of Riot Games or anyone officially involved in producing or managing Riot Games
          properties. Riot Games, and all associated properties are trademarks or registered
          trademarks of Riot Games, Inc.
        </p>
      </Container>
    </footer>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { CONTACT_EMAIL } from "@/config/site";

/** The inline link style the plain pages share (Your data, sign-in), with a 48px tap height. */
export const TEXT_LINK = "-my-3 inline-block py-3 font-bold text-primary underline underline-offset-4 hover:text-ink";

/**
 * Frame for the plain reading pages (Privacy Policy, Terms, Contact): the
 * page title, an optional "Last updated" line, then sections of prose held
 * to reading width.
 */
export function LegalPage({ title, intro, updated, children }: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title={title} intro={intro}>
        {updated && (
          <p className="mt-3 text-small text-ink-muted">
            Last updated: <time dateTime={updated}>{updated}</time>
          </p>
        )}
      </PageHeader>
      <div className="mt-12 space-y-12">{children}</div>
    </Container>
  );
}

/** One titled section of a legal page. Paragraphs and lists inside get the reading style. */
export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="max-w-prose space-y-4 text-body text-ink-muted [&_li]:pl-1 [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6"
    >
      <h2 id={id} className="text-h2 text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The contact address as a mail link, always from config/site.ts. */
export function ContactEmail() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className={`${TEXT_LINK} break-all`}>
      {CONTACT_EMAIL}
    </a>
  );
}

/** An inline link to another page of the site. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={TEXT_LINK}>
      {children}
    </Link>
  );
}

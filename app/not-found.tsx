import type { Metadata } from "next";
import { AppHeader } from "@/components/site/AppHeader";
import { NotFoundActions } from "@/components/site/NotFoundActions";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SkipLink } from "@/components/site/SkipLink";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Page not found · Learning TFT",
};

/** Global 404. Renders inside the root layout only, so it brings its own frame (skip link, header, footer). */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <AppHeader />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
          <PageHeader
            title="We couldn't find that page"
            intro="The link may be old or mistyped. Everything else is right where you left it."
          />
          <NotFoundActions />
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}

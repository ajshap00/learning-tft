import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/SiteFooter";
import { AppHeader } from "@/components/site/AppHeader";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Page not found · Learning TFT",
};

/** Global 404. Renders inside the root layout only, so it brings its own header and footer. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <main id="main" className="flex-1">
        <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
          <PageHeader
            title="We could not find that page"
            intro="The link may be old or mistyped. Everything else is right where you left it."
          />
          <div className="mt-8">
            <Button href="/" size="lg" fullWidth className="sm:w-auto">
              Go to the home page
            </Button>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}

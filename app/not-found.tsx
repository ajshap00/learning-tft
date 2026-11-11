import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Page not found · Learning TFT",
};

/** Global 404. Renders inside the root layout only, so it brings its own header and footer. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Container width="narrow" className="py-12 sm:py-16">
          <h1 className="text-3xl sm:text-4xl">We could not find that page</h1>
          <p className="mt-4 text-ink-muted">
            The link may be old or mistyped. Everything else is right where you left it.
          </p>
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

import type { Metadata } from "next";
import { TextLink } from "@/components/site/LegalPage";
import { YourData } from "@/components/site/YourData";
import { PRIVACY_HREF } from "@/config/site";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Your data · Learning TFT" };

/**
 * Where the footer's "Your data" link lands: what an account keeps and what
 * we fetch from Riot, without a sign-in form in the way. The sentences match
 * the sign-in page's, which are checked against the code.
 */
export default function YourDataPage() {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader
        title="Your data"
        intro="No account is needed to learn. If you sign in with Google or Discord, we keep only your email address and their ID for your account."
      />
      <YourData settingsLink className="mt-10" />
      <p className="mt-4 max-w-prose text-body text-ink-muted">
        The full details, including how to ask us to delete data, are in the <TextLink href={PRIVACY_HREF}>Privacy Policy</TextLink>.
      </p>
    </Container>
  );
}

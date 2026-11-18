import type { Metadata } from "next";
import { ContactEmail, LegalPage, LegalSection, TextLink } from "@/components/site/LegalPage";
import { PRIVACY_HREF, TERMS_HREF } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact · Learning TFT",
  description: "How to reach Learning TFT with questions, mistakes you spotted, or a request to see or delete your data.",
};

/** Contact: the one project email (config/site.ts) and what to put in a message. */
export default function ContactPage() {
  return (
    <LegalPage title="Contact" intro="Learning TFT is run by one person. Email is the way to reach us.">
      <LegalSection id="email" title="Email">
        <p>
          <ContactEmail />
        </p>
        <p>We answer data requests within one month.</p>
      </LegalSection>

      <LegalSection id="what" title="What to write about">
        <ul>
          <li>A question about the site, or a game fact or lesson you think is wrong.</li>
          <li>Seeing, correcting or deleting the information we hold about you.</li>
          <li>Removing your information if you aren&apos;t a user but played in a game with one.</li>
        </ul>
      </LegalSection>

      <LegalSection id="data" title="Data requests">
        <p>
          Signed in? You can delete your account yourself in <TextLink href="/settings">Settings</TextLink>. For any other request,
          write from your account&apos;s email address if you have one. If you don&apos;t, include your Riot ID: we&apos;ll ask you to show
          it&apos;s yours before we change anything.
        </p>
        <p>
          The <TextLink href={PRIVACY_HREF}>Privacy Policy</TextLink> explains what we store, and the{" "}
          <TextLink href={TERMS_HREF}>Terms of Service</TextLink> cover how the site may be used.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

import type { Metadata } from "next";
import { ContactEmail, LegalPage, LegalSection, TextLink } from "@/components/site/LegalPage";
import { LEGAL_LAST_UPDATED, PRIVACY_HREF, SITE_DOMAIN } from "@/config/site";

export const metadata: Metadata = {
  title: "Terms of Service · Learning TFT",
  description: "The plain-language terms for using Learning TFT, a free site that teaches Teamfight Tactics.",
};

/** Terms of Service: short and plain. Riot's legal notice is in the footer of every page, so it is not repeated here. */
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={`The rules for using Learning TFT (${SITE_DOMAIN}). By using the site or signing in, you agree to them.`}
      updated={LEGAL_LAST_UPDATED}
    >
      <LegalSection id="service" title="What Learning TFT is">
        <p>
          Learning TFT is a free, educational site that teaches Teamfight Tactics. It is non-commercial and run by one person. There
          are no ads and nothing to buy.
        </p>
      </LegalSection>

      <LegalSection id="riot" title="Not affiliated with Riot Games">
        <p>
          Learning TFT is not made, endorsed or supported by Riot Games. Teamfight Tactics and Riot Games are trademarks of Riot
          Games, Inc. Riot&apos;s full notice is at the bottom of every page.
        </p>
      </LegalSection>

      <LegalSection id="account" title="Your account">
        <ul>
          <li>You don&apos;t need an account to learn. If you sign in with Google or Discord, keep that sign-in secure.</li>
          <li>Link only a Riot ID that is yours.</li>
          <li>You must follow Riot Games&apos; own terms of service when you play.</li>
          <li>
            The <TextLink href={PRIVACY_HREF}>Privacy Policy</TextLink> explains what we store and how to delete it.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="grade" title="The coaching grade">
        <p>
          The coaching grade is private advice about your own play, based on your finished games. It is not a rank, MMR or ELO, it
          isn&apos;t official, and no one else sees it. Like all advice, it can be wrong: use your own judgment.
        </p>
        <p>The site never reads a game while you play and never tells you what to do during a game.</p>
      </LegalSection>

      <LegalSection id="use" title="Using the site fairly">
        <ul>
          <li>Don&apos;t try to break, overload or get around the site&apos;s security.</li>
          <li>Don&apos;t scrape the site or use it to collect information about other players.</li>
          <li>Don&apos;t use it for anything unlawful.</li>
        </ul>
        <p>The lessons and other text are ours. You&apos;re welcome to use them for your own learning.</p>
      </LegalSection>

      <LegalSection id="ending" title="Ending your use">
        <p>
          You can stop using the site at any time and delete your account in Settings. We may suspend or close an account that breaks
          these terms, and we may change or end the service. If we end it, your data is deleted as the Privacy Policy describes.
        </p>
      </LegalSection>

      <LegalSection id="warranty" title="No warranty">
        <p>
          The site is provided as it is, for free. We try to keep game facts and advice correct, but the game changes often and we
          can&apos;t promise the site is accurate, complete or always available.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="Limits on liability">
        <p>
          As far as the law allows, we aren&apos;t liable for any loss that comes from using the site or relying on its advice, including
          lost games or ranked standing. Some places don&apos;t allow these limits, so they may not all apply to you.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to these terms">
        <p>
          If we change these terms, we&apos;ll update them here and change the date at the top. Using the site after a change means you
          accept the new terms.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <p>
          Questions about these terms: <ContactEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

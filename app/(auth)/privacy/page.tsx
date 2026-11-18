import type { Metadata } from "next";
import { ContactEmail, LegalPage, LegalSection, TextLink } from "@/components/site/LegalPage";
import { CONTACT_HREF, LEGAL_LAST_UPDATED, SITE_DOMAIN, TERMS_HREF } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy Policy · Learning TFT",
  description: "What Learning TFT stores, why, who helps run the site, how long data is kept and how to have it deleted.",
};

/**
 * The Privacy Policy. Every sentence is checked against the code and
 * docs/compliance-notes.md: lib/auth/adapter.ts (email and provider ID only,
 * no tokens), config/auth.ts (30-day sessions, Discord scope),
 * lib/player/cookies.ts (the app's cookies), components/account and
 * components/lesson (browser storage), lib/player/delete.ts and forget.ts
 * (what account deletion removes), lib/matches/extract.ts (other players'
 * names removed before a match is stored), lib/riot/accountNames.ts (names
 * held in memory 12 minutes), lib/riot/league.ts and config/riot.ts (ranks
 * refreshed after an hour, rows not removed on a timer), lib/compstats (sample
 * games without names or player IDs) and app/layout.tsx (Vercel Web
 * Analytics, no cookies). Change this page when any of those change.
 */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`How Learning TFT (${SITE_DOMAIN}) handles your information, in plain words. Learning TFT is a free, non-commercial site run by one person.`}
      updated={LEGAL_LAST_UPDATED}
    >
      <LegalSection id="short" title="The short version">
        <ul>
          <li>You can learn without an account. Without one, your progress stays in your own browser.</li>
          <li>If you sign in, we keep your email address and the sign-in provider&apos;s ID for you. Nothing else from Google or Discord.</li>
          <li>If you link a Riot ID, we store your finished TFT games and their coaching grades, shown only to you.</li>
          <li>No ads, no tracking cookies, and we never sell your information.</li>
          <li>
            You can delete your account yourself in Settings, or email <ContactEmail /> to ask for anything else.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="no-account" title="If you don't sign in">
        <p>
          Your finished lessons, quiz grades, final quiz results and replay progress are saved in your browser&apos;s local storage
          (keys that start with <code>learning-tft:</code>). They never leave your device unless you sign in. Clearing your
          browser&apos;s site data removes them.
        </p>
      </LegalSection>

      <LegalSection id="account" title="If you sign in">
        <p>You sign in with Google or Discord. The first sign-in makes your account. We store:</p>
        <ul>
          <li>Your email address, and whether the provider has confirmed it.</li>
          <li>Which provider you used and the ID that provider gives your account. We don&apos;t keep your name, picture or any access tokens.</li>
          <li>Your sign-in sessions, so you stay signed in for 30 days from your last visit.</li>
          <li>Your learning: the lessons you finished, your recent quiz answers, your final quiz results and whether stage tips are on.</li>
        </ul>
        <p>From Discord we ask only for who you are and your email address.</p>
      </LegalSection>

      <LegalSection id="riot" title="If you link a Riot ID">
        <p>
          Riot-powered coaching is open to invited testers for now. When you link a Riot ID, we get your Riot account from the
          Riot Games API: its player ID (PUUID), your Riot ID and your region. When you ask to load your games, we fetch your recent
          finished TFT games. We store:
        </p>
        <ul>
          <li>Each game&apos;s full match record from Riot, stored once and shared by every user of ours who played in it.</li>
          <li>Your result in each game and its coaching grade. These are shown only to you.</li>
          <li>Your current ranked standing, saved by player ID.</li>
        </ul>
        <p>
          The coaching grade is private advice on your own play. It is not a rank or a rating, and no one else can see it.
        </p>
      </LegalSection>

      <LegalSection id="other-players" title="Other players in your games">
        <p>A Riot match record holds all eight players, so we also hold some information about the other players in your games:</p>
        <ul>
          <li>
            Their results, boards and Riot player IDs stay inside the stored match record. Their names are removed before the match
            is first stored.
          </li>
          <li>
            When you open a game, we look up their current Riot IDs from Riot to show you. We keep those names in server memory for
            up to 12 minutes and never save them.
          </li>
          <li>
            When you open a game or My progress, we fetch their current ranked standing and save it by player ID, without a name.
            We ask Riot again when a saved standing is more than an hour old and a page that shows it is opened. These saved
            standings are not removed on a timer: they stay until a deletion request, or, for our own users, account deletion.
          </li>
          <li>Only the user who played in a game can see that game on this site. There are no public profiles and no leaderboards.</li>
        </ul>
        <p>
          If you played in a game with one of our users and want your information removed, see{" "}
          <a href="#deletion" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
            Deleting your data
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection id="samples" title="Team statistics">
        <p>
          To learn which teams do well, we sample high-ranked North American games from the Riot Games API. We store their boards and
          results without names, Riot IDs or player IDs: each player is just a seat number. Riot&apos;s ID for each match is kept.
        </p>
      </LegalSection>

      <LegalSection id="why" title="Why we use it">
        <ul>
          <li>Your account information lets you sign in and keep your learning on any device.</li>
          <li>Your games and the other players&apos; results in them let us grade your play and compare it with your lobby.</li>
          <li>Sampled games give the team statistics behind the coaching.</li>
        </ul>
        <p>
          Where data-protection law such as the GDPR applies, we rely on providing the service you asked for (your account and
          coaching) and on our legitimate interest in running a coaching tool (other players&apos; results in your games and the
          sampled games).
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies and analytics">
        <p>We use only the cookies the site needs to work. None are for advertising or tracking.</p>
        <ul>
          <li>
            <strong>Sign-in session</strong> (<code>authjs.session-token</code>, with <code>__Secure-</code> in front on the live site): keeps
            you signed in, for up to 30 days.
          </li>
          <li>
            <strong>Sign-in security</strong> (other cookies with <code>authjs.</code> in their names): short-lived cookies the
            sign-in system sets while you sign in, to protect the sign-in from forgery.
          </li>
          <li>
            <strong>One-time note</strong> (<code>ltft_claim</code>): after you sign in, tells My progress what moved into your account.
            It lasts 5 minutes.
          </li>
          <li>
            <strong>Older guest link</strong> (<code>ltft_guest</code>): links a browser to a Riot ID saved before sign-in. New visitors
            don&apos;t get it.
          </li>
        </ul>
        <p>
          We use Vercel Web Analytics to count page views. It uses no cookies and doesn&apos;t identify you.
        </p>
      </LegalSection>

      <LegalSection id="processors" title="Who helps run the site">
        <p>We never sell or share your information for advertising. These services handle it for us, only to run the site:</p>
        <ul>
          <li>
            <strong>Vercel</strong> hosts the site and runs the page-view counter.
          </li>
          <li>
            <strong>Neon</strong> hosts our PostgreSQL database.
          </li>
          <li>
            <strong>Google</strong> and <strong>Discord</strong> handle sign-in when you choose them.
          </li>
          <li>
            <strong>Riot Games</strong> provides the game data through its API. Riot may send us lists of players who asked Riot to
            delete their data, and we act on them.
          </li>
        </ul>
        <p>These services may process data in the United States or other countries.</p>
      </LegalSection>

      <LegalSection id="retention" title="How long we keep it">
        <ul>
          <li>Your account, games and coaching grades are kept while your account exists.</li>
          <li>
            When you delete your account, they are deleted with it. A game another user of ours also played stays in their history:
            your name is removed from it, but your player ID and board stay in that game&apos;s record.
          </li>
          <li>Other players&apos; saved ranked standings are kept until a deletion request, as described above.</li>
          <li>Riot&apos;s deletion lists are acted on by hand when they arrive.</li>
          <li>If our access to the Riot Games API ends, we delete all the game information we got from it.</li>
          <li>Database backups can keep deleted data for a short time until they age out.</li>
        </ul>
      </LegalSection>

      <LegalSection id="deletion" title="Deleting your data">
        <p>
          <strong>Your account:</strong> in Settings, choose Delete account. It deletes your account and everything tied to it at once.
          If you linked a Riot ID without signing in, Settings has Delete my data instead.
        </p>
        <p>
          <strong>Anything else</strong> (for example, if you aren&apos;t a user but played in a game with one): email <ContactEmail />.
          Tell us your Riot ID. We&apos;ll ask you to show the account is yours, for example with a screenshot of your profile in the
          game client, and then remove your player ID, name and saved standing from what we hold.
        </p>
        <p>
          We can only remove what we hold today. If another user later loads a game you played in, Riot&apos;s match record for that
          game is stored again.
        </p>
      </LegalSection>

      <LegalSection id="rights" title="Your rights">
        <p>
          You can ask to see the information we hold about you, to correct it or to delete it, and you can object to how we use it.
          Email <ContactEmail />. We answer within one month. To protect you, we may ask you to confirm who you are first: users by
          writing from their account&apos;s email address, other players by showing their Riot ID is theirs.
        </p>
        <p>
          If you live in the European Economic Area or the United Kingdom, you can also complain to your local data-protection
          authority.
        </p>
      </LegalSection>

      <LegalSection id="security" title="Keeping it safe">
        <p>
          The site runs over HTTPS. Our Riot Games API key and other secrets stay on the server. No system is perfectly secure, but we
          store as little as the features need.
        </p>
      </LegalSection>

      <LegalSection id="children" title="Children">
        <p>
          Learning TFT is not directed at children under 13, or under 16 in places where that is the age to agree to data use, such as
          parts of the European Economic Area. If you believe a child has given us information, email us and we&apos;ll delete it.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to this policy">
        <p>
          If we change this policy, we&apos;ll update it here and change the date at the top. If a change matters to how your data is
          used, we&apos;ll say so on the site.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <p>
          Questions about this policy or your data: <ContactEmail />. See also the <TextLink href={TERMS_HREF}>Terms of Service</TextLink>{" "}
          and the <TextLink href={CONTACT_HREF}>Contact page</TextLink>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

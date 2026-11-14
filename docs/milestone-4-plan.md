# Milestone 4: Accounts (plan)

Status: draft for the owner's approval (written 2026-11-13). Nothing gets built until it is approved.
Update 2026-11-14: guests no longer link a Riot ID or sync games. Every Riot-powered feature is for signed-in private testers only, and `readPlayerUserId` / `getOrCreatePlayerUserId` are gone (docs/technical-spec.md, "Riot access"). Existing guest rows still resolve, so their data can be claimed or deleted.
Replaces: `nimbalyst-local/plans/milestone-4-accounts.md` (2026-11-11). That draft chose email and password. Its choices are still on the table below.

## 1. What exists today (plain language)

Today nobody signs in. The site remembers you in two separate ways, and neither one follows you to another device.

**A. The guest cookie: Riot ID, games and coaching grades (stored in our database).**
- The first time you link a Riot ID, the server creates a row in the `User` table with no email or password. It puts that row's ID in a cookie called `ltft_guest` (`lib/player/session.ts`). The cookie is httpOnly, lasts one year, and holds the raw user ID. It is not signed.
- Your Riot link (`RiotAccount`), your games (`PlayerMatch`) and their coaching grades (`Grade`) all belong to that user ID. Shared match records (`Match`) are stored once for everyone. Rank lookups (`LeagueEntries`) are cached by PUUID.
- The code reads the guest in three places:
  - `getCurrentPlayer()` is used by Profile `/matches`, `/matches/[id]`, `/link`, `GET /api/matches`, `/api/matches/[id]` and `/api/matches/[id]/lobby`.
  - `readGuestUserId()` is called directly by `POST /api/matches/sync`.
  - `getOrCreateGuestUserId()` is used by `POST /api/riot/link`. It is the only place that creates guests.

**B. The browser's own storage: lesson progress and quiz grades (stored only in that browser).**
- **Lesson progress:** key `learning-tft:progress:v1`, shape `{ version: 1, completed: { [lessonId]: { firstTryCorrect } } }`. The logic is in `lib/lessons/progress.ts` and the browser side in `components/lesson/useProgress.ts`. "Start again" forgets one track's lessons (`forgetLessons`).
- **Quiz gradebook:** key `learning-tft:quiz-gradebook:v1`, shape `{ version: 1, answers: { [subject]: boolean[] } }`, keeping the last 20 answers per subject (`QUIZ.windowSize`). The logic is in `lib/quizzes/gradebook.ts` and the browser side in `components/quiz/useGradebook.ts`.
- Neither one records **when** something happened.

**What breaks across devices**
- On a phone, lessons and quiz grades start from zero. Your Riot ID and games are missing until you link again, and linking again creates a second guest with its own copy of the games.
- If you clear the browser or the cookie expires, everything is gone: the lessons and quiz grades for good, and the games and grades until you link and sync again.
- On a shared computer, the next person sees your Riot ID, games, lessons and quiz grades.

**Auth.js scaffolding present today:** none. No auth packages in `package.json`, and no `auth.ts`, route handler or proxy file. `.env.example` already has an empty `AUTH_SECRET` line. The `User` table already has `email` (unique, optional) and `passwordHash` (optional), both empty for every row.

## 2. Target (plain language)

**Signed in, on any device, you get:**
- your lesson progress (which lessons are done, and whether you got the check right first time);
- your quiz gradebook (the last 20 answers per subject and the letter for each);
- your linked Riot ID, your stored games and their coaching grades;
- a header that shows you are signed in, a Settings page, sign out (on this device or on every device), and delete account.

**As a guest (recommended: keep it), you can still do everything you can today.** Lessons, quizzes, cheat sheet and boards work without an account, and so do linking a Riot ID and syncing games. A guest's data stays on that one browser. A quiet line offers "Sign in to keep this on any device". It never blocks anything.

**When a guest signs in:** what this browser already has (lessons, quiz answers, Riot ID and games) moves into the account once. Nothing done earlier is lost, except in one case: if the account already has a different Riot ID linked, the account's Riot ID stays and you see a note saying so (section 5).

## 3. Auth approach with Auth.js

### Library and version
- `next-auth@5.0.0-beta.32` (Auth.js v5), pinned exactly. Published 2026-07-20. It lists `next ^14 || ^15 || ^16` as supported and depends on `@auth/core@0.41.3`.
- That version fixes all four July 2026 advisories: GHSA-8fpg-xm3f-6cx3 (setup errors could let the session check fail open), GHSA-x445-f3h2-j279 (sign-in check cookies not tied to their provider; only matters with several providers plus linking while signed in), GHSA-7rqj-j65f-68wh (magic-link email check), and GHSA-xmf8-cvqr-rfgj (`getToken` crash on a malformed header).
- **Status:** authjs.dev says "The Auth.js project is now part of Better Auth". v5 never left beta, and security fixes still ship. That is why the library is an owner decision below (Decision 5). The default stays Auth.js, as the spec says.
- **Database adapter:** `@auth/prisma-adapter@2.11.3`. Its code just calls the Prisma client you pass in. Its types come from `@prisma/client`, though, and this repo generates its client into `lib/generated/prisma` (Prisma 7, `prisma-client` generator). The first check in step 4 is whether the types line up. If they don't, write `lib/auth/adapter.ts` by hand: about 12 plain create/read methods over our Prisma client, tested with a fake. The sign-in security logic stays inside `@auth/core` either way.
- **No `proxy.ts` (Next 16's new name for middleware).** Following Next 16's own guide (`node_modules/next/dist/docs/01-app/02-guides/authentication.md`, "Data Access Layer"), every page and route checks the session close to the data, through one helper. Auth.js docs still show `middleware.ts`; we don't need either file.
- **Cache Components (`cacheComponents: true`):** reading the session reads a cookie. It must therefore sit inside `<Suspense>`, like today's `getCurrentPlayer` reads. The header appears on every page, including prerendered ones, so its account part streams in behind Suspense and the static shell stays fast (`authentication-with-cache-components.md`, steps 1 and 2).

### Session strategy: database sessions (recommended)
- **What it means:** the browser keeps a random token (cookie `authjs.session-token`, or `__Secure-authjs.session-token` in production). The server looks that token up in a `Session` table.
- **Why database sessions instead of JWT (a signed token kept only in the browser):**
  - Sign out, "sign out everywhere" and delete account take effect at once: delete the rows and the session is dead. A JWT stays valid until it expires unless we add extra checks.
  - We already read the database on every player page, so one more small lookup costs almost nothing.
  - The adapter needs these tables anyway to remember which Google account belongs to which user.
- **Settings** (in `config/auth.ts`): `maxAge` 30 days and `updateAge` 1 day, so the 30 days keep rolling while you use the site.
- **Catch:** Auth.js's email + password provider (Credentials) works **only** with JWT sessions. If the owner picks passwords, the strategy becomes JWT, and `getCurrentPlayer` must check that the user still exists on every request (which the old draft planned).

### Tables Auth.js needs (beside the existing ones)
These are the standard Auth.js Prisma models, adjusted to our `User.id` type (`@db.Uuid`). Full schema in section 4.
- `Account`: links a user to an outside sign-in (provider "google" plus Google's ID for that person). We do **not** keep Google's access or refresh tokens, because we never call Google's APIs. The adapter wrapper drops them in `linkAccount`.
- `Session`: one row per signed-in browser.
- `VerificationToken`: **only if the magic link is chosen.** Not added otherwise.
- `Authenticator`: only for passkeys (not recommended now).
- `User` gains `emailVerified DateTime?`. We **don't** add `name` or `image`: the wrapped `createUser` passes on only `email` and `emailVerified`, so we never keep your Google name or photo. `passwordHash` is dropped if passwords aren't chosen (it's empty in every row today; confirm with a read-only query first).

### Sign-in options

| Option | What it needs | Cost | Notes |
|---|---|---|---|
| **Google** (OAuth: "Continue with Google") | A Google Cloud project, an OAuth consent screen, and a client ID and secret. Redirect address `http://localhost:3000/api/auth/callback/google` for local work, plus the production address later. Env: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`. | Free | Almost everyone has one, and it works well on phones. We ask only for basic identity (`openid email profile`). Google says apps in "Testing" status are limited to 100 listed test users, but apps asking only for basic identity may be open to any user without being listed. **Confirm at setup**, and publish the consent screen before other players arrive (milestone 8). |
| **Discord** (OAuth) | An app at the Discord Developer Portal with a redirect address. Scopes `identify email`. Env: `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET`. | Free | Many TFT players have it; complete beginners may not. Adding it later is one more provider entry and button. |
| **GitHub** (OAuth) | An OAuth app in GitHub settings. | Free | A poor fit: beginners at a strategy game rarely have GitHub. |
| **Email magic link** (we email a one-time sign-in link) | An email-sending service, **a domain we own** (Resend: "You must add and verify at least one domain"), DNS records, the `VerificationToken` table, and a sending address. Candidates: **Resend** (free tier listed at 3,000 emails a month and 100 a day; confirm on resend.com/pricing), Postmark, Brevo, Amazon SES (paid per email, AWS account). | Service: free tier. **Domain: a yearly fee** (confirm at setup). | No password to forget. Adds a new outside service, which CLAUDE.md says to ask about. Sign-in depends on emails arriving (spam folders). July 2026 advisory GHSA-7rqj touched this path (fixed in beta.32). |
| **Email + password** (Credentials; the old draft's choice) | Password scrambling with Node's built-in `scrypt` (no new package), a wrong-password limit and a `SignInAttempt` table. | Free | **No password reset without an email service**, so a forgotten password means a lost account. Forces JWT sessions. We would store password hashes. Auth.js's own docs discourage this provider. |
| **Riot Sign On (RSO)** | A **production** Riot API key. `docs/riot-api-reference.md`: the personal key "does not include RSO"; production "needs Riot approval… Required for RSO"; "Riot starts RSO setup through Developer Portal messages after approving the production key." | Free, but gated by Riot approval | Not possible now. Best long-term fit: it would prove you own the Riot ID, which typing it doesn't. It plugs in later as one more Auth.js OAuth provider (`auth.riotgames.com`, then `GET /riot/account/v1/accounts/me`), stored as `Account.provider = "riot"`. |
| **Passkeys** | Auth.js `Passkey` provider with `experimental: { enableWebAuthn: true }`, the packages `@simplewebauthn/server@9` and `@simplewebauthn/browser@9`, and the `Authenticator` table. | Free | Auth.js says it is "experimental and not recommended for production use". Revisit later. |

### Recommendation: Google, database sessions, Auth.js v5 beta.32 pinned
- **Free.** No email service, no domain, no passwords to store or reset.
- **One button.** Beginners on a phone can sign in with an account they already have.
- **Least sensitive data.** We store an email and Google's ID for you, nothing else.
- **Small to grow.** Discord and, later, RSO are one more provider each. The tables don't change.
- **Deliberately not done:** linking a second sign-in method by matching email addresses (`allowDangerousEmailAccountLinking` stays off). With one provider this never comes up.

## 4. Data model changes

### Changes to `prisma/schema.prisma` (one migration: `npx prisma migrate dev --name accounts`)
```prisma
model User {
  id             String           @id @default(uuid()) @db.Uuid
  /// From the sign-in provider. Null for guests.
  email          String?          @unique
  emailVerified  DateTime?
  createdAt      DateTime         @default(now())
  tipsEnabled    Boolean          @default(true)
  riotAccount    RiotAccount?
  playerMatches  PlayerMatch[]
  accounts       Account[]        // none = guest
  sessions       Session[]
  lessonProgress LessonProgress[]
  quizAnswers    QuizAnswer[]
  // passwordHash removed (empty in every row; kept only if passwords are chosen)
}

/// A sign-in method (Auth.js). We keep only who it is, never the provider's tokens.
model Account {
  id                String  @id @default(uuid()) @db.Uuid
  userId            String  @db.Uuid
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  type              String
  provider          String
  providerAccountId String
  refresh_token     String?
  access_token      String?
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String?
  session_state     String?
  @@unique([provider, providerAccountId])
  @@index([userId])
}

/// One signed-in browser (Auth.js database sessions).
model Session {
  id           String   @id @default(uuid()) @db.Uuid
  sessionToken String   @unique
  userId       String   @db.Uuid
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expires      DateTime
  @@index([userId])
}

/// Mirrors learning-tft:progress:v1 entries.
model LessonProgress {
  id              String    @id @default(uuid()) @db.Uuid
  userId          String    @db.Uuid
  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  lessonId        String
  firstTryCorrect Boolean
  completedAt     DateTime
  @@unique([userId, lessonId])
}

/// Mirrors the gradebook: last QUIZ.windowSize answers per subject (older rows pruned on write).
model QuizAnswer {
  id         String   @id @default(uuid()) @db.Uuid
  userId     String   @db.Uuid
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  subject    String
  correct    Boolean
  answeredAt DateTime
  @@index([userId, subject, answeredAt])
}
```
- The Account token columns stay as nullable fields so the adapter's types fit. The wrapper always writes null to them.
- The spec's `LessonProgress` line (`status, checkCorrect`) becomes `firstTryCorrect, completedAt`, matching the browser shape. Locks in milestone 5 are worked out from progress, not stored. Update the spec in the docs step.

### Migration plan
- The migration is additive except for dropping `passwordHash`. Existing guest rows stay exactly as they are (zero `Account` rows means guest), so guests keep working the moment it deploys.
- Before migrating: a read-only check that `passwordHash` and `email` are empty for every row.
- After migrating: `prisma generate` runs (postinstall). `getPrisma()` already swaps to the new client class in dev.

### Who counts as a guest (security rule)
- A guest is a `User` with **no `Account` rows**. The guest path (`readGuestUserId` and friends) accepts only such rows.
- This guards against cookie tricks: a leftover or copied `ltft_guest` cookie can never act as a signed-in account. A deleted or claimed guest row makes the cookie point at nothing.
- Guests are never turned into accounts in place. Their data is **moved** to the account's user, then the guest row is deleted and the cookie cleared.

### Claiming guest data on first sign-in
- **Shape:** one function the app owns, `claimGuest(store, { guestId, userId })` in `lib/player/claim.ts`.
- **Where the database work lives:** behind a `ClaimStore` interface, following the `SyncStore` pattern in `lib/matches/sync.ts`. `createPrismaClaimStore` goes in `lib/db/store.ts`. The function does everything inside one database transaction.
- **When it runs:**
  1. In Auth.js `events.signIn`, on the server, before you land back on the page.
  2. Again from `POST /api/account/import` (section 5), as a safety net.
- **Why twice:** clearing a cookie from inside Auth.js events can't be confirmed without running it, so the app must not depend on it. Running twice is safe: if the guest row is already gone, or isn't a guest, the function does nothing.

## 5. Merge rules when a guest signs in

### Riot ID and games (server side, `claimGuest`)

| Guest has | Account has | Result |
|---|---|---|
| Nothing (or no guest cookie) | Anything | Delete the empty guest row if there is one; clear the cookie. |
| A Riot ID and games | No Riot ID | Move the `RiotAccount` row to the account (change its `userId`, keeping `lastSyncAt`). Move every `PlayerMatch` row (change its `userId`); each one's `Grade` follows through its foreign key. |
| Riot ID with the **same PUUID** | That Riot ID | Keep the account's `RiotAccount`. Move only the guest's games the account doesn't already have (a match ID the account lacks). Delete the rest, so `@@unique([userId, matchId])` never collides. Their grades go with them. |
| Riot ID with a **different PUUID** | A different Riot ID | **The account's Riot ID wins.** Delete the guest's `RiotAccount` and games, then run the shared cleanup below. Show a one-time note: "This browser had NAME#TAG linked. Your account keeps OTHER#TAG. You can change it on the Riot ID page." |

- In every case: keep the account's `tipsEnabled`, delete the guest `User` row, and clear `ltft_guest`.
- **Why the account wins the conflict:** it is the deliberate, signed-in choice, and replacing it silently would throw away that account's games. Asking every time is more screens for a rare case.
- **How the note reaches the page:** `claimGuest` returns `{ outcome: "none" | "moved" | "merged-same" | "kept-account", droppedRiotId? }`. The events path saves it in a short-lived httpOnly cookie (`ltft_claim`, 5 minutes, deleted once read). The import path returns it in its response. Profile or the account sync shows it once with `StatusNotice`. If the cookie can't be set from events, the import path still shows it.

**Shared cleanup:** `forgetPlayerData(store, { userId?, puuid, matchIds })` in `lib/player/forget.ts`. It is used by claim (games dropped), by delete account and by Riot ID replacement. It:
- deletes `Match` rows no remaining `PlayerMatch` links to (the spec's privacy rule);
- strips this PUUID's `riotIdGameName` and `riotIdTagline` from `Match.raw` for matches other users still link to, with a new `removePlayerName(raw, puuid)` beside `removeOtherPlayersNames` in `lib/matches/extract.ts`;
- deletes the `LeagueEntries` row for that PUUID.

**Problem in today's code:** when you link a different Riot ID, `saveRiotLink` (`lib/player/link.ts`) deletes your games but leaves `Match` rows that can still hold the old account's name in `raw`. Plan: call the shared cleanup there too. (Changed 2026-11-14, owner: relinking now keeps the user's games and grades as history and only removes the old Riot ID and cached ranks; see `lib/player/link.ts`.)

### Lesson progress and quiz gradebook (uploaded from the browser once)

**Step 1 adds times first, so the merge can go by time.** It ships before any account work, so most browsers have times recorded by sign-in day.
- **Progress:** each entry gains an optional `at` (time in ms): `{ firstTryCorrect, at? }`. Still `version: 1`; old entries parse unchanged.
- **Gradebook:** `version: 2`, `answers: { [subject]: { correct: boolean; at: number | null }[] }`. A v1 book reads as entries with `at: null`. Same storage key.

**Pure merge functions** (they live beside their types and are tested in node):
- `mergeProgress(server, device)`: the union of done lessons. If a lesson is done on both sides, the earlier `at` wins, which keeps the "first result counts" rule. If either side has no time, the server's copy wins.
- `mergeGradebooks(server, device, windowSize)`, per subject:
  - put both sides' answers together;
  - remove duplicates with the same `(at, correct)`;
  - sort by `at`;
  - keep the last `windowSize` (20).

**What "once" means:**
- Before the first upload, the browser gives any answer without a time a time just before "now", keeping their order, and saves that back. Plain-language rule: "answers with no time count as given just before you signed in."
- Every answer then has a time, so if the upload is retried after a dropped connection, the server spots the duplicates.
- Lesson union is naturally safe to repeat.
- After a successful upload, the browser saves `learning-tft:account:v1 = { userId }`. While that marker matches the signed-in user, the browser never uploads everything again.

**After the import, the server copy wins:**
- On each page load while signed in, the browser fetches progress and gradebook from the server and **replaces** its copy. It doesn't union them.
- Each new lesson finished or quiz answer is sent to the server as it happens.
- This is how "Start again" keeps working. A union merge would bring back lessons you cleared, so "Start again" calls `DELETE /api/lessons/progress` first and only clears locally once the server says yes. If that call fails, nothing changes and a plain message says so.
- **If any other save fails** (offline), the change stays in the browser and the marker is cleared. The next page load uploads again (union with duplicate removal), which carries the missed change.

**On sign out:** the browser clears both keys and the marker, so the next person on a shared computer starts fresh. Your data is safe on the server.

**If the session expires without a sign-out:** the marker is cleared when a page sees no session. That browser's data becomes guest data again and is merged next time you sign in, so nothing done while signed out is lost.

## 6. Routes and UI

### New files
- `lib/auth/index.ts` (server-only): `NextAuth({ adapter, providers: [Google], session: { strategy: "database", maxAge, updateAge }, pages: { signIn: "/sign-in", error: "/sign-in" }, events: { signIn } })`. It exports `handlers, auth, signIn, signOut`.
- `lib/auth/adapter.ts`: wraps `PrismaAdapter(getPrisma())`. `createUser` passes on only `email` and `emailVerified`; `linkAccount` drops tokens.
- `config/auth.ts`: session lengths and the claim-cookie age.
- `app/api/auth/[...nextauth]/route.ts`: `export const { GET, POST } = handlers`.

### Current player (one place, three entry points)
`lib/player/session.ts` becomes:
- `getCurrentPlayer()`: the session user first; otherwise the guest cookie, accepted only when that user has no `Account` rows. The order lives in a pure `resolvePlayer()` so it can be tested. It is wrapped in React `cache()` so one request reads once.
- `readPlayerUserId()`: replaces the direct `readGuestUserId()` call in `/api/matches/sync`.
- `getOrCreatePlayerUserId()`: replaces `getOrCreateGuestUserId()` in `/api/riot/link`. Signed in, it returns the session user and **never** creates a guest.

### Pages
- **`/sign-in`** in `app/(auth)/sign-in/page.tsx`, matching the spec's `/(auth)` group. Its `app/(auth)/layout.tsx` reuses `AppHeader` and `SiteFooter` but not the (app) layout's trait catalogue.
  - One primary "Continue with Google" button: a server-action form calling `signIn("google", { redirectTo })`.
  - The line "Keep your lessons, quiz grades and games on any device. No account is needed to learn."
  - Plain error messages from `?error=`.
  - `?next=` is accepted only when it starts with a single `/`, so it can't send you to another site. Auth.js's redirect check also limits it to our own address.
  - No separate sign-up page: the first sign-in creates the account. The spec's "Sign up / Sign in" screen becomes one page.
- **Sign out:** a POST form (server action calling `signOut`), never a link. The client part clears the browser keys first. Settings also offers "Sign out on every device", which deletes all your `Session` rows.
- **Header account menu:**
  - `components/site/AccountSlot.tsx` (server, inside `<Suspense>` with a fixed-size placeholder so nothing shifts), placed in `AppHeader` next to `MainNav` on every page, the landing page included.
  - Guest: a "Sign in" ghost button.
  - Signed in: an "Account" button opening a small menu (`components/site/AccountMenu.tsx`, client): Profile, Settings, Sign out. The same keyboard, Escape and outside-tap behaviour as the `MainNav` panel.
  - On phones it sits beside Menu; the final design goes through impeccable.
- **Profile (`/matches`), signed in:**
  - Under the heading: "Signed in as you@gmail.com · Settings".
  - It also shows the one-time claim note if there is one.
  - Guest: a quiet `StatusNotice`, "Saved in this browser only. Sign in to keep your games on any device.", with a Sign in button. The Riot ID and games parts are unchanged.
- **`/settings`** in `app/(app)/settings/page.tsx` (spec screen 13, "Settings: Riot ID, tips default, delete account"):
  - Signed in: email, sign-in method ("Google"), Riot ID with "Change", sign out, sign out everywhere, delete account. The tips default waits for milestone 7.
  - Guests: "Sign in to keep your progress" plus "Delete my data on this site".
- **Quiet prompts for guests** on the track finish page and the quizzes results page: a secondary "Sign in to keep this on any device". Never blocking.
- **`components/account/AccountSync.tsx`** (client, rendered inside `AccountSlot`, given the user ID): does the once-only import and the page-load refresh. It also tells `useProgress` and `useGradebook` (module-level `setSyncTarget(userId | null)`) whether to send changes to the server.
- **The hooks:** keep their `useSyncExternalStore`-on-browser-storage pattern, so there is still no hydration mismatch.

### API routes (all reuse `lib/api/respond.ts`; JSON bodies through `readJson`, which also blocks cross-site form posts)

| Route | Who | Does |
|---|---|---|
| `GET/POST /api/auth/[...nextauth]` | anyone | Auth.js |
| `POST /api/account/import` | signed in | Runs `claimGuest` again, merges the uploaded progress and gradebook, and returns the merged copies plus the claim outcome |
| `GET /api/lessons` | signed in | Progress (spec route; locks come in milestone 5) |
| `POST /api/lessons/[id]/complete` | signed in | `{ firstTryCorrect, at }`; keeps the first result (spec route) |
| `DELETE /api/lessons/progress` | signed in | `{ lessonIds }` for "Start again" |
| `GET/POST /api/quizzes/answers` | signed in | The gradebook; adds one answer and prunes that subject to 20 |
| `DELETE /api/account` | signed in **or** guest | Deletes the user and everything tied to them (below) |

Signed-out calls to the signed-in routes get `401 { error: { code: "signed-out" } }`.

### Protected routes
- `/settings`: without a session (and with no guest data), redirect to `/sign-in?next=/settings`.
- `/matches`, `/link` and the lessons stay open, because guests are kept.
- Every route handler and server action checks the session itself; the menu is not the only check.

### Delete account: include the basics now (recommended)
The spec says "Provide account deletion from day one", and milestone 8 needs it. Once we store emails, it matters more.

**How it works:**
- `/settings` shows a confirm box where you type `delete`.
- `DELETE /api/account` collects your PUUID and match IDs, deletes the `User` (which also removes Riot link, games, grades, progress, quiz answers, sign-in methods and sessions), then runs the shared cleanup.
- Afterwards it clears both cookies, the browser clears its keys, and you land on the home page with a "Your data has been deleted" note.

**Left for milestone 8:** the privacy page, the wording review, and any grace period or export.

## 7. Privacy and policy

**What's stored, per signed-in user:**
- email and email-verified time (from Google);
- Google's stable ID for you (`Account.providerAccountId`);
- session tokens with their expiry;
- lesson IDs done, with first-try result and time;
- the last 20 quiz answers per subject (subject, right or wrong, time);
- what is already stored today: Riot ID, games, grades.

**Not stored:** your Google name, photo or Google tokens; passwords (with the recommended option); other players' names (unchanged).

**Logs:** never write email addresses, session tokens or provider IDs to logs. `failureResponse` already logs only the error name and message. Prisma's unique-constraint messages name fields, not values; check this when testing.

**Riot policy points** (`docs/riot-api-reference.md`):
- **No leaderboards.** Accounts add no comparison between players. Coaching grades and quiz grades stay visible only to their owner, never ranked, never "rank/MMR/ELO".
- **No public profiles.** There is no profile page by user, and no page shows another user's data. All player routes resolve "me" from the session; none take a user ID.
- **A typed Riot ID isn't proof of ownership.** Anyone could link anyone's Riot ID and see that player's public match history graded, as today. So we never call a linked Riot ID "verified", and we **don't** make a PUUID unique across users (that would let someone claim a stranger's Riot ID first and block them). RSO fixes this later.
- **Riot product registration** (milestones 4b and 8): describe accounts, what Riot data is stored per user, and that deleting the account deletes it.
- **Before other players use it** (milestone 8): a privacy page that lists the items above, and the Google consent screen published with that privacy page's address.

## 8. Testing

**Unit tests** (Vitest, node environment, pure functions, house style of `tests/lesson-progress.test.ts` and `tests/quizzes-gradebook.test.ts`):
- `tests/lesson-progress.test.ts` (extended): entries with and without `at` parse; `recordResult` stamps `at`; `mergeProgress` covers union, earliest wins, unknown time loses to the server, and the input left untouched.
- `tests/quizzes-gradebook.test.ts` (extended): v1 to v2 parse; `mergeGradebooks` covers order by time, duplicate removal on `(at, correct)`, window of 20, a subject on one side only, and malformed input dropped; stamping untimed answers keeps their order; `gradebookChanges` still works on v2.
- `tests/player-claim.test.ts`, with a fake `ClaimStore` like `createStore` in `tests/matches-sync.test.ts`:
  - each of the four rows in section 5;
  - a second run does nothing;
  - a "guest" with an `Account` is refused;
  - the same-PUUID collision drops duplicates;
  - the different-PUUID case returns `droppedRiotId` and calls cleanup.
- `tests/player-forget.test.ts`: an orphan match is deleted; a shared match loses only this PUUID's name; the `LeagueEntries` row is deleted. Plus `removePlayerName` in `tests/matches-extract.test.ts`.
- `tests/player-session.test.ts`: `resolvePlayer` covers session first, then the guest only when it has no accounts, then null for a bad UUID or missing row.
- `tests/auth-adapter.test.ts`: with a fake base adapter, `createUser` passes on only `email` and `emailVerified`, and `linkAccount` nulls every token.
- Route body parsers (`parseImportBody`, `parseCompleteBody`) and the `next` check: unknown fields dropped, bad types refused, `//evil.com` refused.

**Tests for the Auth.js parts we own:**
- `events.signIn` and the `session` callback are plain functions taking their tools as arguments (claim store, cookie jar, clock). `tests/auth-callbacks.test.ts` calls them directly:
  - sign-in with a guest cookie claims and asks for the cookie to be cleared;
  - sign-in with no cookie does nothing;
  - the session callback exposes only `user.id` and `email`.
- That keeps to the repo's rule of no database in tests.
- A real-database test (against a Neon branch through `TEST_DATABASE_URL`) and Playwright end-to-end tests are listed in the spec but **not installed**. Both need owner approval, so they are left out by default.

**Testing locally:**
1. **The owner** creates the Google OAuth client with redirect `http://localhost:3000/api/auth/callback/google`, then adds `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` to `.env.local`.
2. Generate `AUTH_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
3. Use two browser profiles (or a normal and a private window) as "two devices".
4. For the phone over Tailscale (`DEV_ORIGINS`), Google allows plain `http` only for `localhost`. An `https` `*.ts.net` address (for example via `tailscale serve`) would have to be added as a redirect address, along with `AUTH_URL`. Confirm at setup.
5. **Optional, with approval:** `scripts/dev-session.mjs` creates a test user and session in the dev database and prints the cookie, and `check-pages` learns an `LTFT_SESSION` variable, so signed-in pages get checked without clicking through Google.
6. Run checks in the foreground and stop the dev server afterwards (CLAUDE.md "leave nothing running").

## 9. Build order (small commits, each verified)

Before each commit: `npm test`, `npm run typecheck`, `npm run lint`. Steps 1 and 2 don't depend on the sign-in choice, and only steps 3 and 5 change with it.

1. **Times on browser data and the merge functions.** Progress `at`, gradebook v2, `mergeProgress`, `mergeGradebooks`, stamping helper, tests. No server change.
   *Verify:* tests pass; open lessons and quizzes with old saved data and everything still shows; new answers carry `at` (browser devtools, Application tab).
2. **Shared cleanup and claim logic behind fakes.** `removePlayerName`, `forgetPlayerData`, `claimGuest` with the `ClaimStore` interface, tests. Use the cleanup in `saveRiotLink` replacement too.
   *Verify:* tests; relink a different Riot ID locally, then a read-only query shows orphan matches gone.
3. **Owner setup (no code).** Register the Google OAuth client. I put `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in `.env.local` and add them, empty, to `.env.example`.
   *Verify:* the variables are present (names only, never printed).
4. **Packages and schema.** `npm install next-auth@5.0.0-beta.32 @auth/prisma-adapter@2.11.3 --save-exact`. Schema from section 4, `npx prisma migrate dev --name accounts`.
   *Verify:* migration applies; typecheck passes with `PrismaAdapter(getPrisma())`. If not, write `lib/auth/adapter.ts` by hand and drop the adapter package. A read-only query shows the new tables and the old guest rows unchanged.
5. **Auth.js wired with no new UI.** `lib/auth/index.ts`, adapter wrapper, route handler, a bare `/sign-in` button, wrapper and callback tests.
   *Verify:* sign in on localhost; read-only queries show one `User` with an email, one `Account` with null tokens and one `Session`; signing out deletes the session row.
6. **Current player and guest claim.** `resolvePlayer`, the three entry points, the guest-only rule, `events.signIn` calling `claimGuest`, the `ltft_claim` note.
   *Verify:* as a guest, link a Riot ID and sync, then sign in; Profile shows the same games and grades; the guest row is gone; the `ltft_guest` cookie is cleared (or harmless). Test the different-Riot-ID case with a second account and see the note. `/matches/[id]` for someone else's game is still a 404.
7. **Header, sign-in page, sign out, Profile signed-in state.** `AccountSlot` and `AccountMenu`, the finished `/sign-in`, sign-out POST, the Profile line, the guest prompts. Read `docs/design-resources.md` and `docs/design-system.md` first, then run `/impeccable critique` on `/sign-in`, the header and Profile, and fix the top issues.
   *Verify:* 360 px and desktop, keyboard only, no layout shift in the header; `npm run build` shows the landing and lesson pages still prerendered; `check-pages` passes.
8. **Progress and gradebook on the server.** The API routes, `POST /api/account/import`, `AccountSync`, the hooks sending changes, "Start again" through the server, sign-out clearing the keys.
   *Verify:*
   - Profile A: finish 2 lessons and 7 quiz answers as a guest, then sign in.
   - Profile B: finish another lesson as a guest, then sign in as the same user; it shows all 3 lessons and the union of answers.
   - "Start again" on B, reload A: the lessons are cleared there too.
   - Go offline, finish a lesson, come back online: it reaches the server on the next load.
9. **Settings, sign out everywhere, delete account** (signed-in and guest).
   *Verify:* after delete, read-only queries show the user, Riot link, games, grades, progress, answers, accounts and sessions gone; orphan matches gone; shared matches without the name; `LeagueEntries` row gone; the old session cookie no longer works.
10. **Docs and final checks.**
    - Update `docs/technical-spec.md`: stack line, a decisions-table row for accounts, the data model (`Account`, `Session`, `LessonProgress`, `QuizAnswer`), the routes table, and privacy basics (drop "not built yet").
    - Update `README.md`, the "Accounts arrive in milestone 4" line in `PRODUCT.md`, `.env.example`, the CLAUDE.md commands if any change, and `docs/design-system.md` for the header menu.
    - Mark the nimbalyst draft as replaced.
    - Run `npm run build`, grep `.next` for `AUTH_SECRET`, `AUTH_GOOGLE_SECRET`, the Riot key and database addresses, and stop every process.
    - Write the plain-language summary for the owner.

## 10. Risks and open questions

- **Auth.js's future.** It is now part of Better Auth and v5 is still a beta. Mitigations: pin the exact version, keep the auth code small (one config file and a thin adapter), watch the GitHub advisories, and keep moving to Better Auth open later (Decision 5).
- **Prisma 7 and adapter types.** Checked first in step 4; the hand-written fallback is small.
- **Setting cookies inside Auth.js events.** Unconfirmed until it runs. The design doesn't depend on it: claim is idempotent and also runs from the import route, and the guest-only rule makes a leftover cookie harmless.
- **Google consent screen.** Testing versus published status, and who can sign in. Confirm at setup, and publish before other players arrive.
- **Every page reads the session.** The header asks the database for the session on each request (inside Suspense, so the shell stays static). That is fine at this scale on Neon's free tier. `use cache: private` can trim it later.
- **Shared computers.** Handled by sign-out clearing the browser keys. An expired session leaves the last user's lesson and quiz data visible to the next guest in that browser. That data is low-sensitivity, and the trade-off is accepted.
- **Guest rows pile up** (one per visitor who links a Riot ID). A cleanup policy for long-idle guests belongs to milestone 8.
- **Linked Riot IDs aren't proven** until RSO. Wording must never say "verified".
- **Phone testing over Tailscale** needs an https address registered with Google.
- **Open questions:**
  - Should the tips default (spec screen 13) wait for milestone 7? Assumed yes.
  - When Discord is added, should a second sign-in method be linkable from Settings? Not in this milestone.

## Owner decisions (answered 2026-11-13)
- Sign-in: **Google + Discord** (both free OAuth). This replaces the 2026-11-11 email + password choice. Update (owner, same day, after testing): the same email on Google and Discord joins one account (`allowDangerousEmailAccountLinking: true` on both providers). Safe because the signIn callback refuses unverified provider emails, and Auth.js runs that callback before linking. A Discord with a DIFFERENT email still makes its own account; linking that from Settings is out of scope for this milestone.
- No email service or cost; keep guest mode; delete-account basics now; install `next-auth@5.0.0-beta.32` and `@auth/prisma-adapter@2.11.3`, both pinned.
- Env for step 3: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET`.

## 11. OWNER DECISIONS NEEDED (original list)

1. **Sign-in method.** Recommended: **Google only** ("Continue with Google"). Other choices:
   - Google plus Discord (free, one more button);
   - **email + password, your 2026-11-11 choice**: free, but no password reset without an email service, and JWT sessions;
   - email magic link (needs an email service and a domain);
   - Riot Sign On later (needs a production Riot key).
   Please confirm you're happy to replace the earlier email + password decision.
2. **Email service or any cost.** Recommended: **none for now.** Google sign-in costs nothing. A magic link or password reset would need an email service (for example Resend's free tier, listed at 3,000 emails a month and 100 a day) **and a domain you own, which has a yearly fee**. Revisit before other players arrive.
3. **Guest mode.** Recommended: **keep it.** Learning needs no account; signing in is optional and brings this browser's data along. Matches your 2026-11-11 choice.
4. **Delete account basics now.** Recommended: **yes.** Settings gets delete account (and "delete my data" for guests) in this milestone. The privacy page and wording polish stay in milestone 8.
5. **Auth library and new packages.** Recommended: **Auth.js `next-auth@5.0.0-beta.32` plus `@auth/prisma-adapter@2.11.3`, both pinned**, as the spec names Auth.js. The alternative is Better Auth, which the Auth.js team now works on: a different package the spec doesn't name. Approving this plan approves installing these two packages; a test database or Playwright would be asked about separately.

## Sources
- Auth.js getting started ("now part of Better Auth"): https://authjs.dev/getting-started
- Auth.js WebAuthn / Passkeys (experimental): https://authjs.dev/getting-started/authentication/webauthn
- next-auth security advisories: https://github.com/nextauthjs/next-auth/security/advisories
- @auth/prisma-adapter 2.11.3 source and types: https://unpkg.com/@auth/prisma-adapter@2.11.3/
- Resend domains and pricing: https://resend.com/docs/dashboard/domains/introduction, https://resend.com/pricing
- Google OAuth production readiness: https://developers.google.com/identity/protocols/oauth2/production-readiness/overview
- npm registry (`npm view`): next-auth dist-tags and beta.32 peer dependencies; @auth/prisma-adapter 2.11.3; better-auth 1.7.22

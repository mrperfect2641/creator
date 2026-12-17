# Creators.app

The Next.js web app and mail worker share PostgreSQL and a single server-side `.env`. Use Node.js 22.22+ and PostgreSQL. Install dependencies with `npm ci`.

## Local setup

1. Only on a fresh checkout, run `npm run env:init`. This creates a new ignored `.env` with random credentials. Keep your existing file when upgrading. Set PG_BIN to the PostgreSQL binary directory if needed.
2. Run `npm run db:local` and `npm run db:migrate`. The local helper starts a dedicated loopback cluster on port 55432 under `.data/postgres`. It creates booking and booking_test. Restart it after reboot. Stop it with `npm run db:stop`.
3. Run `npm run mail:local`, `npm run mail:worker` and `npm run dev:local` in separate terminals. Open [the app](http://localhost:3000) using the exact address in APP_URL. The local SMTP server stores messages as private .eml files under `.data/mail`. Open these with a mail reader. Local mail stays on this computer.
4. Sign in or choose Join as a Creator. To reset a password, select Sign in, enter the email and select Forgot password. Only the latest link works, for 15 minutes. Resetting revokes existing sessions. Sign in again after changing the password.
5. To migrate a previous installation, stop the old web server, back up SQLite and run `npm run db:import` once against the intended database. This reads password-based accounts only, verifies the JSON and password hashes, and rolls back on conflicting data. Old sessions, demo identities and tokens stay behind. Preserve both .env and .data securely.

## Production deployment

Use an isolated production database and keep secrets out of source control, logs and archives. Generate a fresh configuration using `npm run env:init` on the destination or supply equivalent process environment variables. Keep NODE_ENV=production for the web process and mail worker. Never set BOOKING_TEST on a deployment.

- APP_URL must be the canonical HTTPS origin without a trailing slash. Configure a trusted HTTPS reverse proxy with request size limits and IP rate limits, including on authentication and guest requests. Restrict direct access to the application port.
- Point DATABASE_URL at the intended PostgreSQL database. URL-encode credentials. Set DATABASE_SSL=true for remote databases and DATABASE_CA_FILE to an absolute CA path if needed. Use a migration owner and a separate runtime role with only table access. Set DATABASE_POOL_SIZE to fit all instances including workers. Schedule encrypted backups and test restores.
- Keep RESET_SECRET random and private. Rotation invalidates outstanding links. Configure SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS and SMTP_FROM with a verified sender. Use false for STARTTLS on 587 or true for implicit TLS on 465. Quote special values in the file and escape literal dollar signs for Next.js. Use separate credentials and queues for development and production.
- Run `npm ci`, `npm run db:migrate`, `npm run production:check`, `npm run check`, `npm test` and `npm run build`. The production check verifies database and SMTP connectivity without sending mail. Verify real delivery with a controlled mailbox before accepting traffic.
- Supervise both `npm start` and `npm run mail:worker` with automatic restart. The worker sends welcome, password reset, password change and creator booking request emails. It retries failures up to six attempts. Monitor the worker, queue age, and rows with attempts >= 6 in mail_queue. Review failed jobs before replaying them. Delivery can repeat after a crash. Expired reset jobs are discarded.
- Email ownership verification at registration, live payments, refunds, video calls, outbound chat and AI services are outside this build. Keep the payment and call flows in demo mode until providers are integrated. Test-only phone and sample sign-in are disabled in normal use.

## Messages

Open Messages to search booking conversations by name, handle or message text. Filter pending requests, star important threads and select the booking card to review a request or manage a call. Each booking has its own thread.

Use **Private note** for reminders. Notes, stars and demo replies persist in the creator workspace and stay off the public calendar. Anyone with access to that workspace can see them. **Send demo** records a reply locally. For bookings with an email address, the envelope opens a draft in your mail app. You decide whether to send it there.

## Scheduling

The creator’s timezone determines weekly opening hours and blocked calendar dates. Sessions are stored as timestamps. An unanswered request expires at the earlier of 48 hours after submission and two hours before the call. Confirmed calls survive schedule edits. Pending requests may compete for a time, and final acceptance checks for conflicts inside a database transaction.

Advance reminders appear 30 minutes before a call, the lobby opens 10 minutes before it, and a live prompt appears at the start.

## Development

- `app/` contains the Next.js pages and the local API.
- `components/` contains onboarding, the dashboard, settings, public booking and shared controls.
- `lib/model.ts` contains the scheduling rules, schemas and sample data.
- `lib/client.ts` coordinates workspace state, navigation and server updates.
- `npm run check` runs TypeScript.
- `npm test` runs the scheduling and lifecycle tests.
- `npm run test:e2e` runs the browser workflows and captures desktop and mobile screens. It uses an installed Chrome browser, the dedicated local TEST_DATABASE_URL, a temporary SMTP receiver on 2527 and web port 3037. Run this separately from a build or type check.

## Assets

The sample portraits are stock photography from [Unsplash](https://unsplash.com/license). Names and booking scenarios are fictional. The website preview offers Geist, Figtree, DM Sans and Urbanist. Fonts are bundled locally through Fontsource. Icons are from Lucide.

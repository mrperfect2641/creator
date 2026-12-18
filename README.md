# Creators.app

Next.js app and mail worker. Both read the same `.env` and the same PostgreSQL database.

You need Node.js 22.22 or newer. Install dependencies once:

```bash
npm ci
```

## 1. Environment

Create `.env` in the project root. If the file is already there, edit it. `npm run env:init` only writes a new file and will not replace an existing one.

```env
APP_URL=http://localhost:3000
SITE_URL=https://creators.example.org
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
RESET_SECRET=at-least-48-random-characters
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USERNAME=
SMTP_PASSWORD=
EMAIL_FROM=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

| Variable | What it is |
| --- | --- |
| `APP_URL` | Local web app origin, usually `http://localhost:3000`. Also used as a fallback when no public site URL is configured. |
| `SITE_URL` | Public HTTPS origin for links in email and production web requests. Set it on both the web server and the mail worker. Lowercase `site_url` is accepted. |
| `DATABASE_URL` | Application database URL with the user, password, host, database name and TLS settings. |
| `RESET_SECRET` | Private key that signs password-reset links. At least 48 random characters. Changing it invalidates links that were already emailed. |
| `SMTP_HOST` | Mail server. Gmail is `smtp.gmail.com`. |
| `SMTP_PORT` | `465` for implicit TLS, `587` for STARTTLS. |
| `SMTP_USERNAME` | Mail account. |
| `SMTP_PASSWORD` | Mail password or app password. Quote it if it contains spaces. |
| `EMAIL_FROM` | Verified sender address, for example `you@gmail.com`. |
| `GOOGLE_CLIENT_ID` | OAuth client ID for a Web application. |
| `GOOGLE_CLIENT_SECRET` | Matching OAuth client secret. Keep this on the server. |

Quote values that contain spaces. If a value contains `$`, write `\$` so Next.js does not treat it as a variable.

### Google sign-in and sign-up

Open [Google Auth Platform](https://console.cloud.google.com/auth/clients) and configure the app branding and audience. Add test users if the app is in testing. Create an OAuth client of type **Web application**. Register the exact redirect URI for each environment.

- For local development use `http://localhost:3000/api/google/callback`.
- For production append `/api/google/callback` to your HTTPS `SITE_URL`.

Set both Google values in `.env`, run `npm run db:migrate` and restart the app. No Google API key is required. The server requests the email and identity scopes only.

Choose **Join as a Creator → Sign up with Google** for a new account. Returning users can choose **Sign in with Google**. To connect an existing password account, sign in with email, complete your profile if necessary and choose **Connect Google** in the account menu. The Google email must match. Signing in again does not send another welcome message.

Email sign-in distinguishes missing accounts from incorrect passwords. This reveals whether an email is registered. Keep request throttling enabled. Forgot password shows the same confirmation for every valid email. Each new reset link replaces the previous one and expires after 15 minutes.

## 2. Database

Use one hosted database, or the local cluster. Do not point both commands at the same URL.

### Hosted database (Neon and similar)

Put the provider URL in `DATABASE_URL`. A remote host needs `sslmode=require` on that URL:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
```

Create the tables:

```bash
npm run db:migrate
```

That applies `scripts/schema.sql`. Run it again after schema changes. It does not delete existing rows.

### Local database

`npm run db:local` starts PostgreSQL on this machine, port `55432`, and creates the `booking` and `booking_test` databases. It only runs when `DATABASE_URL` is the generated loopback URL:

```env
DATABASE_URL=postgresql://booking:LONG_RANDOM_PASSWORD@127.0.0.1:55432/booking
```

`npm run env:init` writes that URL for you when `.env` does not exist yet. `pg_ctl` must be on your PATH.

```bash
npm run db:local
npm run db:migrate
```

Start the cluster again after a reboot. Stop it with:

```bash
npm run db:stop
```

### Old SQLite accounts

If a previous install left `.data/creators.sqlite`, stop the app and import password accounts once:

```bash
npm run db:import
```

This copies email accounts only. Sessions, demo identities, and tokens stay behind. If an email already exists with different data, the import rolls back.

## 3. Run the app

In one terminal:

```bash
npm run dev
```

Open the address in `APP_URL` (`http://localhost:3000`).

In a second terminal, so welcome, booking, and password-reset mail can send:

```bash
npm run mail:worker
```

`npm run mail:local` is a separate loopback catcher. It only starts when `SMTP_HOST` is `127.0.0.1`, and it saves messages as `.eml` files under `.data/mail`. Leave it off when SMTP points at Gmail or another real server.

### Creator websites

Each creator has a profile at `/u/username` and a separate scheduler at `/book/username`. Both use the current profile username. Existing creators with bookings enabled start with a public page showing their public profile and enabled services. The website editor can unpublish that page without disabling the scheduler.

Choose **Customize website** in the sidebar to edit the cover, colors, font, bio, topics, booking button and up to eight HTTPS links. **Preview** opens an unsaved, live preview in another tab of the same browser. Keep the editor open to see changes there. **View website** opens the public version. Save before sharing. Call duration and pricing come from booking settings. Profile names and photos come from **Edit profile**.

Blank sites use the wellness template. Review the sample copy, event and prices before sharing. **Feed** supports seven gallery photos and ten ordered posts. Members-only entries are public teasers. Keep private material on your membership platform. **Offers** lets you link Connect, live events and up to five subscription tiers to external HTTPS pages. With no link, these actions open an enquiry form. The app does not process subscription payments or host streams.

**Inbox** in the website editor stores up to 200 enquiries per creator. Reply opens the local email app. Visitors supply their own reply addresses. Removing an enquiry deletes it from the workspace. Unpublishing blocks new enquiries.

## 4. Check the setup

```bash
npm run production:check
```

This connects to the database and the SMTP server. It does not send a message. It expects a real `EMAIL_FROM` and a non-local SMTP host.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run check` | Typecheck |
| `npm test` | Scheduling and lifecycle tests. These do not use the database. |
| `npm run test:e2e` | Browser tests on port 3037. With a hosted application database, set `TEST_DATABASE_URL` to a separate loopback PostgreSQL database ending in `_test`. Otherwise the local default uses the application database name plus `_test`. Tests simulate Google responses and capture mail locally. |
| `npm run build` | Production build |
| `npm start` | Run the production build |

## Production

Keep `.env` out of git, logs, and archives. Use a separate database and SMTP account from development. Set `NODE_ENV=production`. Do not set `BOOKING_TEST`.

Use the same public HTTPS origin for `SITE_URL` and `APP_URL` in production. Set the same `RESET_SECRET` on the web server and worker. Restart both after configuration changes. A worker using an external SMTP server refuses a loopback address. Keep local workers off production queues. Already delivered links cannot change, so request a new reset email after a URL correction.

Put the app behind a reverse proxy that limits request size and rate, including sign-in and guest booking.

```bash
npm ci
npm run db:migrate
npm run production:check
npm run check
npm test
npm run build
```

Run `npm start` and `npm run mail:worker` as separate services under a process manager so both restart on failure. Give both services the same database, mail settings and reset secret. After committing a request, the app schedules immediate delivery of its new messages. The worker handles pending messages and retries, up to six total attempts per message. Starting it also processes any existing backlog. Expired reset jobs are discarded. A crash after SMTP acceptance can cause a duplicate.

Run `npm run production:check` on the server to verify connectivity and inspect the queue. The report shows messages ready to send (`due`), unattempted messages overdue by more than a minute (`stalled`), and messages that reached the retry limit (`exhausted`). If messages stall, check the worker process and confirm both services use the same database. For delivery errors, check the app and worker logs for the SMTP error code. Review exhausted jobs before replaying them. If the queue clears but mail is missing, check the sender’s delivery logs and the recipient’s spam folder.

Registration does not verify that the person owns the email. Video calls, outbound chat and AI features stay in demo mode. Booking checkout uses Razorpay. Refunds are handled in the merchant dashboard.

## Using the app

**Messages.** Search by name, handle, or text. Filter pending threads, star a conversation, and open the booking card for the call. Private notes, stars, and demo replies stay in this workspace and off the public calendar. **Send demo** stores the reply here. The envelope opens a draft in your mail app when the booking has an email address.

**Scheduling.** Weekly hours and blocked days follow the creator timezone. A pending request expires at the earlier of 48 hours after it was sent and two hours before the call. Accepting a request checks for conflicts in the database. A reminder appears 30 minutes before a call, the lobby opens 10 minutes before, and a live prompt appears at the start.

## Project

- `app/` — pages and the API
- `components/` — onboarding, dashboard, settings, public booking
- `lib/model.ts` — scheduling rules and sample data
- `lib/client.ts` — workspace state and navigation
- `scripts/schema.sql` — database tables

Sample portraits are stock photos from [Unsplash](https://unsplash.com/license). Names and bookings are fictional. Icons are from Lucide. Fonts ship with the app through Fontsource.

### Analytics

Run `npm run db:migrate` before restarting the application and mail worker. The migration adds analytics tables and indexes. Historic visits and earlier registration dates cannot be reconstructed. Keep the mail worker running for scheduled cleanup of IPs after 30 days, activity after 180 days and expired sessions.

### Administrator settings

Set `MASTER_ADMIN_USERNAME` and `MASTER_ADMIN_PASSWORD` in the server environment. Use a unique random password of at least 16 characters. The setup script generates one for fresh installations. Keep both values server-side. Changing either value and restarting all instances invalidates existing administrator sessions. Sessions expire after one hour. Without a trusted IP header, unsuccessful login attempts share one rate limit.

Account activity covers signed-in workspace views, selected control clicks and completed actions. The last seen time reflects the latest recorded event. Browser events are best-effort and may be blocked or inaccurate. Page counts include returning to a visible tab. Dates use the administrator browser’s time zone. Registration dates and signup methods are recorded for new accounts only.

Run `npm run db:migrate` before releasing the guide analytics update. Guide views count chapter changes and initial visits. Sections within a chapter count as interactions. The report separates signed-in creator accounts from anonymous browser tab sessions. Guest events store a hashed session identifier, device category, browser family, timestamp, chapter and predefined event name. They omit IP addresses and search text. Both guide and workspace events expire after 180 days through the mail worker. The overview compares calendar periods including the current partial day. Account and booking lists cover all dates by default.

The app stores a random per-creator browser ID in local storage for 90 days. Unique counts estimate browsers, including repeat views once per period. Changing browser, clearing storage or blocking tracking affects those estimates. Signed-in owner visits and editor preview views are excluded. The public request count comes from successful booking transactions, including requests later declined or cancelled. Form conversion counts unique browsers with a form visit followed by a request in the selected period. The date range uses the creator’s calendar timezone. Percent changes compare with the preceding period. Exported CSV files contain only daily traffic aggregates.

Calls use existing booking records. Completed value sums booked prices by session start date, with no payment settlement verification. Joined counts creator lobby entries for calls that have started. Pending and upcoming counts are current snapshots.

`ANALYTICS_IP_HEADER` defaults to empty. Only enable it when the application is accessible exclusively through a trusted reverse proxy that overwrites the chosen header with a single client IP. Supported values are `x-real-ip`, `cf-connecting-ip` and `x-forwarded-for`. Lists and malformed addresses are ignored. For example, a single public-facing Nginx reverse proxy directly receiving visitor connections can use `proxy_set_header X-Real-IP $remote_addr;` with `ANALYTICS_IP_HEADER=x-real-ip`. If a CDN sits in front of that proxy, verify the real client address configuration first. Update your public privacy information and consent settings for the analytics you enable.

For Hostinger CDN, set `ANALYTICS_IP_HEADER=x-real-ip` in the server environment and restart the app. [Hostinger documents the forwarded visitor address](https://www.hostinger.com/support/hostinger-cdn-visitor-ip-addresses-in-logs-and-analytics/). If you manage an intermediate Nginx proxy, restrict origin access to trusted CDN connections and ensure it preserves the CDN's verified address. Overwriting it with an unadjusted CDN peer address will group visitors under the proxy's IP.

To verify capture, open a published page in a signed-out browser and check the new event under **Analytics → Visitor activity → Show IPs**. Compare it with the visitor's known address. A missing-header warning checks the current dashboard request. Earlier events without a stored IP cannot be backfilled.

### Razorpay booking payments

1. Run `npm run db:migrate` before deploying this branch. It creates `razorpay_orders`.
2. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in the server environment. Use a separate, randomly generated webhook secret. Use a separate database for test mode so test receipts stay out of live reports. Restart the application after changes. Missing configuration disables paid checkout.
3. In the [Razorpay dashboard](https://dashboard.razorpay.com/), enable automatic payment capture. In the matching mode, register `https://creators.myperfectsolutions.in/api/razorpay` (or your own HTTPS origin followed by `/api/razorpay`). Subscribe to `payment.captured` with the same webhook secret. The endpoint must be reachable without a login. Keep the raw request body and signature header intact.
4. Test a public booking using [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/). Verify the price in checkout, the payment ID in Wallet and a single pending request. Check webhook delivery before switching to live keys and a live webhook.

The server creates INR orders using the saved service price multiplied by 100 for paise. It verifies the checkout or webhook signature, fetches the payment and checks capture, order, amount and currency. Both paths reconcile the same order. A captured payment creates a request for creator approval. Checkout does not reserve a time. If the service or time becomes unavailable, the payment appears as **Refund due**. Pending checkout details are cleared on settlement or removed by the worker after seven days. Monitor failed webhook deliveries and reconcile unresolved orders in the merchant dashboard.

All payments go to the configured merchant account. Creator wallets are accounting records. There are no automatic transfers to creators. For declined, cancelled or expired paid requests, the merchant must issue the refund in Razorpay and record it in Wallet. Creator-entered bookings still use manual payments.

### Wallet & Earnings

The wallet uses booking records in the creator’s PostgreSQL workspace. Captured Razorpay payments appear automatically with their payment IDs and cannot be voided manually. Historical bookings retain their existing entries.

Open a booking in **Wallet & Earnings** and use **Record payment** or **Record refund** after money changes hands outside the app. Enter whole rupees, the date, method, payer or recipient and an optional reference. Keep account numbers and card details out of references. To correct an error, void the latest active record and re-enter it. Voided records stay in the booking history.

Net received subtracts logged refunds from logged payments. Paying clients are unique booking emails with a positive net balance. Uncollected compares completed session prices against recorded net receipts. Cancelled, expired, declined and missed calls with a positive balance appear under **Refund due**. Send the refund externally before logging it.

The date selector groups by session date in the creator’s time zone. Search and filters narrow the history and CSV export. Summary cards cover the selected date range. Exports include client contact information and payment references.

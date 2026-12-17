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
| `APP_URL` | Address you open in the browser. Locally this is `http://localhost:3000`, with no trailing slash. Production must be `https`. |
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
- For production append `/api/google/callback` to your HTTPS `APP_URL`.

Set both Google values in `.env`, run `npm run db:migrate` and restart the app. The callback URL is derived from APP_URL. No Google API key is required. The server requests the email and identity scopes only.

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

`APP_URL` must be the public `https` origin, with no trailing slash. Put the app behind a reverse proxy that limits request size and rate, including sign-in and guest booking.

```bash
npm ci
npm run db:migrate
npm run production:check
npm run check
npm test
npm run build
```

Run `npm start` and `npm run mail:worker` under a process manager so both restart on failure. The worker sends welcome, password reset, password change, and creator booking emails. It retries up to six times. Check `mail_queue` for rows with `attempts >= 6` before replaying them. A crash can send the same message twice. Expired reset jobs are discarded.

Registration does not verify that the person owns the email. Payments, refunds, video calls, outbound chat, and AI features stay in demo mode until those providers are connected.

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

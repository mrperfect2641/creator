# Creators.app

A local creator workspace for selling one-to-one video and voice calls. Creators set their schedule and review requests. Fans can pick an available time from a separate booking page.

## Run locally

Use Node.js 22.22 or a newer supported Node release with the built-in SQLite module. No service credentials are required.

```sh
npm ci
npm run dev
```

Open [Bookings](http://localhost:3000) in a fresh browser session to explore Aanya’s sample workspace. The [landing page](http://localhost:3000/?view=welcome) supports registration and sign-in. For a production build, run `npm run build` and then `npm start`.

## Walkthrough

1. Open **Manage availability & pricing**. Edit a time, copy hours to another day and switch tabs. Save the edits when prompted.
2. Open **Preview booking page** or visit [Aanya’s calendar](http://localhost:3000/book/aanya). Select a service and slot. Submit a request with fictional contact details.
3. Return to Bookings. Requests refresh on focus and every 12 seconds while the tab is visible. Open **View details** to accept or decline. A decline allows a short undo period.
4. Open the bottom-left account menu and choose **Demo scenarios**. Try competing requests, the lobby and a late call. Restore the sample account to bring back the original schedule and requests. These actions affect the shared example account.
5. For a clean start, choose **Landing page** from the account menu and register a separate email. Add a profile photo, personalize the website preview and set up bookings. This account has independent data.

## Messages

Open Messages to search booking conversations by name, handle or message text. Filter pending requests, star important threads and select the booking card to review a request or manage a call. Each booking has its own thread.

Use **Private note** for reminders. Notes, stars and demo replies persist in the creator workspace and stay off the public calendar. Anyone using the same sample account can see them. **Send demo** records a reply locally. For bookings with an email address, the envelope opens a draft in your mail app. You decide whether to send it there.

## Local behavior

- Email accounts use salted password hashes and HTTP-only session cookies. The local reset link is printed to the server console and expires after 15 minutes. Open that path on the running server.
- Phone verification uses the displayed sample code. Social buttons open a sample session. Calls, AI summaries, payment and refund statuses, and outbound communication are simulations. No money moves, invitations are not delivered, and devices are not accessed. Use fictional information and keep this app on localhost.
- The website editor previews sample content. The saved identity, font and accent are used on the public booking page. Social posting and DM automation require external accounts and are outside this workspace.
- The app creates its SQLite database under `.data/` on first use. Refreshes preserve profiles, schedules and bookings. No local data or generated build files are needed to run a fresh copy.

## Scheduling

The creator’s timezone determines weekly opening hours and blocked calendar dates. Sessions are stored as timestamps. An unanswered request expires at the earlier of 48 hours after submission and two hours before the call. Confirmed calls survive schedule edits. Pending requests may compete for a time, and final acceptance checks for conflicts inside a database transaction.

Advance reminders appear 30 minutes before a call, the lobby opens 10 minutes before it, and a live prompt appears at the start. Use the lobby scenario to replay the ten-minute reminder.

## Development

- `app/` contains the Next.js pages and the local API.
- `components/` contains onboarding, the dashboard, settings, public booking and shared controls.
- `lib/model.ts` contains the scheduling rules, schemas and sample data.
- `lib/client.ts` coordinates workspace state, navigation and server updates.
- `npm run check` runs TypeScript.
- `npm test` runs the scheduling and lifecycle tests.
- `npm run test:e2e` runs the browser workflows and captures desktop and mobile screens. It uses an installed Chrome browser, a separate test database and port 3037. Run this separately from a build or type check.

## Assets

The sample portraits are stock photography from [Unsplash](https://unsplash.com/license). Names and booking scenarios are fictional. The website preview offers Geist, Figtree, DM Sans and Urbanist. Fonts are bundled locally through Fontsource. Icons are from Lucide.

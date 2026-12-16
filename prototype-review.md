# Creators.app — prototype coverage review

Compared the local implementation with the [87-frame presentation](https://www.figma.com/proto/YdyFaMZAga19l4V4gWkBpF/Assignment?node-id=1-1604&scaling=scale-down&page-id=0%3A1). The presentation includes section titles, UX notes, and multiple states of individual screens. The review covers those requirements, with targeted browser checks. It does not certify a pixel-by-pixel match to the editable source.

| Frames | What to check | Result and limits |
|---|---|---|
| 1 | Landing page | Open `/?view=welcome`. Includes navigation, sign-in, join, Get started, Learn more, and a website preview. Written copy and imagery replace placeholders. A fresh visit to `/` goes straight to the sample dashboard. |
| 2–6, 12–15 | Login, registration, password recovery | Local email accounts, password visibility, existing/new email branching, reset and resend. The server prints the local reset link. The Google and Apple actions open a demo session. |
| 7–10, 20–22, 26 | Profile and photo | Name and username, public address, suggestions for taken names, required image, PNG/JPG limit, circular crop, zoom, replace, and retry. Retry selects a new image. No cloud image hosting. |
| 11 | Website customization | Four color choices and Geist, Figtree, DM Sans, Urbanist. The saved theme applies to the public booking page. Posts, highlights, and subscriptions illustrate a site preview. This is not a publishing or membership platform. |
| 16–19, 23–25, 27 | Mobile login and errors | Six digits, resend timer, incorrect OTP, incorrect or weak password, invalid email. Use the displayed sample code. No SMS is sent. |
| 28–38, 39 | Booking overview and first setup | The heading frames describe later states. Select First-time setup in Demo scenarios or register an account to see the setup hero, hours and prices, and optional AI preference. |
| 40–44 | Availability and save | Weekly ranges, time zone, unavailable dates, buffer, notice, advance window, reset rules, saving and saved feedback. Barter preference is local. Instagram eligibility is explained, with no external follower verification. |
| 45–49 | Requests, next call and details | Fan/brand filters, responses, due times, upcoming sessions, payment labels, drawer, request message, booking history, early and live join states. Sample live-stream figures and AI summaries are illustrative. |
| 50–57 | Decline and refund | Reason, optional note, rebooking preference, pending refund and Undo, completed refund message and dashboard summary. These are local status changes. No payment or outbound message is sent. |
| 58–62 | Bulk cancellation and notification notes | Confirm cancellation of future calls, with the affected calls and simulated refund total. A live session is excluded. |
| 63–75, 78–82 | Add and copy hours and unsaved changes | Select ranges, copy to multiple or disabled days, skip identical schedules, save or discard, and distinguish switching tabs from leaving. Native browser warnings handle closing the window. |
| 76–77, 83–84 | Global reminders | The notes specify both 30 and 10 minutes. The app uses an early notice at 30 minutes, opens the lobby at 10, allows a five-minute reminder, and shows a live prompt when the call begins. The lobby simulates media controls. |
| 85–87 | Block dates | Range selection, private notes, conflict warning and removal. Existing confirmed calls remain scheduled. |

## Where the prototype leaves room for interpretation

- The dedicated pricing form, public request page, acceptance outcome, confirmation dialog for bulk cancellation and narrow mobile layouts extend the shown flows.
- Requests expire at the earlier of 48 hours after submission or two hours before the session. The first accepted request reserves the time.
- The 10-second undo window precedes a simulated refund. The mockup displays Undo alongside a completed refund.
- Social automation, post scheduling, live calls and real payment processing would require separate integrations. Sidebar references do not specify complete workflows for them.

## Reproduce the main checks

Run `npm test` and `npm run test:e2e`. The browser suite uses its own database. To explore the sample scenarios manually, open the bottom-left account menu and select **Demo scenarios**. Restoring or clearing the sample account replaces its bookings.

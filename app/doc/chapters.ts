export type Section = {
  title: string;
  keywords?: string[];
  steps: string[];
  image?: [string, string];
  note?: string;
};
export type Chapter = {
  id: string;
  group: string;
  title: string;
  intro: string;
  view?: string;
  sections: Section[];
};
const start = "Getting started",
  work = "Managing calls",
  grow = "Your workspace",
  help = "Support";
export const chapters: Chapter[] = [
  {
    id: "start",
    group: start,
    title: "Your first booking",
    intro:
      "Just registered? Start with your profile, set times you can commit to, then check the booking page your guests will see.",
    view: "bookings",
    sections: [
      {
        title: "Open booking setup",
        steps: [
          "Complete your profile, then review or skip the website editor. Choose **Bookings** in the sidebar. On a phone, open the menu in the top right.",
          "Select **Set up bookings**. If you see **Manage availability & pricing**, your booking page is already enabled and you can edit its settings there.",
        ],
        image: [
          "setup",
          "Choose Set up bookings to open your weekly calendar.",
        ],
      },
      {
        title: "Before you share",
        steps: [
          "Check the **Timezone** and set at least one day with enough time for your longest call. Save your availability.",
          "Open **Pricing** and check the duration and price of every enabled service. Save your changes.",
          "Open **Preview booking page**. Check that the dates, times and prices are correct before copying the link.",
          "Look in **Bookings → Needs your response** for new requests. Review the details and choose **Accept** to confirm a time.",
        ],
        note: "Razorpay collects the listed price before a guest request appears. The call lobby is simulated. Arrange the meeting separately.",
      },
    ],
  },
  {
    id: "profile",
    group: start,
    title: "Account & profile",
    intro:
      "Set up the name, photo and public username guests will see on your website and booking page.",
    view: "profile",
    sections: [
      {
        title: "Create an account",
        keywords: ["registration", "signup", "register", "login"],
        steps: [
          "Choose **Join as a Creator** on the main page. If you already registered, select **Sign in** instead.",
          "For email signup, enter an address you can access and select **Continue with Email**. Use at least eight characters with a letter, number and symbol. Choose **Create account**.",
          "For Google signup, select **Sign up with Google** and choose your account. Use **Sign in with Google** on future visits.",
        ],
        image: [
          "signup",
          "The final step for email registration is Create account.",
        ],
      },
      {
        title: "Complete your profile",
        steps: [
          "Enter your first and last name. Choose a unique **Username** with 3–30 letters, numbers, dots or underscores. A dot cannot come first.",
          "Upload a JPG or PNG under 5 MB. Adjust the crop, then choose **Save photo**.",
          "Choose **Continue** to open the website editor. Later, open the account menu at the bottom of the sidebar and select **Edit profile**. Finish with **Save profile**.",
        ],
        image: [
          "profile",
          "Edit profile shows your public address beneath the username.",
        ],
        note: "Changing a username changes both public links. Update shared links in your social profiles, emails and posts.",
      },
    ],
  },
  {
    id: "website",
    group: start,
    title: "Build your website",
    intro:
      "Use the website editor to introduce yourself, showcase your work and give visitors a way to contact you.",
    view: "customize",
    sections: [
      {
        title: "Personalize the page",
        steps: [
          "Open **Customize website**. In **Design**, select a cover, accent color and font. For a custom cover, use a JPG, PNG or WebP up to 8 MB.",
          "In **Content**, write a headline and bio. Add topics separated by commas. For example, try “Portraits, Lighting, Editing”.",
          "Enable **Show booking options** and write a short **Booking button** label such as “Plan a shoot”. Call options appear once booking setup is complete.",
        ],
        image: [
          "editor",
          "Select Preview to inspect your changes in a new tab before saving.",
        ],
        note: "Blank fields can display sample wellness content. Read the entire preview and replace the example bio, posts and offers before publishing.",
      },
      {
        title: "Add links and posts",
        steps: [
          "In **Links**, select **Add link**. Enter a short title and an HTTPS address. Move the most important link to the top. You can add up to eight.",
          "In **Feed**, use **Upload photos** for up to seven gallery images. Use the arrows to change their order.",
          "Choose **Add post** to share an update. You can have up to ten posts. Check **Pinned** to include a post in the pinned filter. Treat **Members only teaser** as public preview text and keep private material elsewhere.",
        ],
      },
      {
        title: "Set up offers and enquiries",
        steps: [
          "In **Offers**, enter a **Connect URL** for your social profile. Enable **Show live event** to add an event and a registration link.",
          "Add subscription plans with names, monthly prices and external checkout links. Without a link, visitors can send an enquiry. Sending an enquiry does not start a subscription.",
          "Open **Inbox** in the website editor for website enquiries. Choose **Reply** to use your email app. Booking conversations live in **Messages**.",
        ],
      },
      {
        title: "Preview and publish",
        steps: [
          "Use the phone and desktop preview buttons, then select **Preview** for a separate tab. Keep the editor open as you review.",
          "Check **Public website** if you want visitors to see the page. During setup, choose **Complete building the website**. You can also choose **Skip to dashboard** and return later.",
          "For later updates, select **Save changes** or **Publish website**. Verify the result with **View website** in the sidebar.",
          "To take the website offline, clear **Public website** and choose **Unpublish website**. The direct booking link stays independent.",
        ],
      },
    ],
  },
  {
    id: "hours",
    group: start,
    title: "Set your availability",
    intro:
      "Choose when people can request calls. The booking calendar combines your weekly hours, blocked dates and booking rules.",
    view: "availability",
    sections: [
      {
        title: "Create your weekly schedule",
        keywords: ["working hours", "calendar", "time zone"],
        steps: [
          "Open **Bookings → Manage availability & pricing** or **Set up bookings** on your first visit. Check **Timezone** before editing any hours.",
          "In **Weekly hours**, check the days you work. Select a time range to edit its start and end. Choose the check mark (**Keep slot**) when done.",
          "Use **+** for a second range on the same day. For a lunch break, try 10 am–1 pm and 2–5 pm. Keep ranges separate.",
          "Choose **Copy** beside a day, select the destination days and confirm. This replaces their existing hours.",
        ],
        image: [
          "hours",
          "Weekly hours are on the left. Check your time zone and Save availability at the top.",
        ],
      },
      {
        title: "Allow time between calls",
        steps: [
          "Set **Break between calls** for preparation or rest. A 30-minute call at 10 am with a 15-minute break makes the next start 10:45 am in that range.",
          "Set **Notice before a booking** to control how soon a guest can request a call. Set **Book up to** for the number of days to show ahead.",
          "Choose **Save availability**. During the first setup, Pricing opens next. Check your rates immediately because saving settings can enable bookings.",
        ],
      },
      {
        title: "Block time off",
        steps: [
          "Under **Unavailable days**, choose **Add unavailable days**. Pick the dates and optionally add a note for yourself.",
          "Check any warning about calls on those dates. Confirm **Add unavailable days**, then choose **Save availability**.",
          "Review **Upcoming** and contact affected guests separately. Existing calls stay on the calendar until you change or cancel them.",
        ],
      },
    ],
  },
  {
    id: "pricing",
    group: start,
    title: "Call types & pricing",
    intro:
      "Decide which services guests can book and how much each session costs in rupees.",
    view: "pricing",
    sections: [
      {
        title: "Set a rate for each service",
        steps: [
          "Open the **Pricing** tab in **Availability & pricing**. Enable **Video call**, **Voice call** or both. Keep at least one service enabled.",
          "Choose a **Duration** of 15, 30, 45, 60 or 90 minutes. Enter a positive whole number in **Price (₹)**. A 30-minute video consultation might be ₹1,800.",
          "Choose **Save and finish** to return to Bookings, or **Save pricing** to save in place. If nothing changed, use **Go to bookings**.",
          "Choose **Preview booking page** and check each service. Existing requests keep their original prices.",
        ],
        image: [
          "pricing",
          "Save and finish appears once you change a price or duration.",
        ],
        note: "Razorpay charges the price of the selected service in rupees. In test mode, no money changes hands.",
      },
    ],
  },
  {
    id: "share",
    group: start,
    title: "Share & test your links",
    intro:
      "Share the website for people exploring your work, or send the direct booking link to guests ready to choose a time.",
    view: "bookings",
    sections: [
      {
        title: "Choose the right link",
        steps: [
          "Find **Your booking link** in **Bookings**. On a narrow screen, scroll below the requests. Select **Copy** beside /book/yourname to share the appointment form.",
          "Use **Copy** under **Your website** for /u/yourname. This section appears when the website is public.",
          "Use **Preview booking page** or **Preview website** to check the destination in another tab. Copy your own address from the app. Screenshots use example addresses.",
        ],
        image: [
          "links",
          "The upper Copy button shares the booking form. The lower one shares the website.",
        ],
      },
      {
        title: "Walk through a guest request",
        steps: [
          "Open the booking link in a private window. Pick a service, date and available time. Check the displayed time zone.",
          "Review the form. Guests enter a name and email and can add a message. For a company, select **I’m booking for a brand** and enter the brand details.",
          "Stop here to preview only. To test the full flow, use an email you control and choose **Request call**. This creates a real request in the workspace.",
          "After **Request sent**, return to **Bookings**. Decline the test request when finished so you can distinguish it from customer requests.",
        ],
        image: [
          "guest",
          "The guest reviews the chosen time and submits a request. Approval is still required.",
        ],
      },
    ],
  },
  {
    id: "requests",
    group: work,
    title: "Review booking requests",
    intro:
      "Use the request queue to decide which calls to confirm. A submitted request still needs your response.",
    view: "bookings",
    sections: [
      {
        title: "Accept or decline",
        steps: [
          "In **Bookings**, switch between **All**, **Fans** and **Brands**. Start with the closest deadline under **Needs your response**.",
          "Select **View details**. Check the guest’s message, service, price, date, time and time zone.",
          "Choose **Accept**. Verify the call appears in **Upcoming**. If two requests overlap, accepting one can prevent you from accepting the other.",
          "To decline, choose **Decline**, review the options and select **Decline request**. If you made a mistake, use **Undo** within ten seconds.",
        ],
        image: [
          "requests",
          "Open View details before deciding. Confirmed calls move to Upcoming.",
        ],
        note: "A request expires 48 hours after submission or two hours before the call, whichever comes first. A request sent Monday at noon for Tuesday at 10 am expires Tuesday at 8 am.",
      },
      {
        title: "Cancel or find a past booking",
        steps: [
          "To cancel one confirmed call, open **Details** in **Upcoming**, select **Cancel call** and check the name before **Confirm cancellation**. Avoid **Cancel all upcoming calls** unless you intend to cancel the entire list.",
          "Contact the guest and arrange any external refund. Record it under **Wallet & Earnings**.",
          "Choose **Past calls** to search by name or filter for Completed, Missed, Cancelled, Declined or Expired. Select a row for details.",
        ],
      },
    ],
  },
  {
    id: "brand",
    group: work,
    title: "Schedule a brand call",
    intro:
      "When a company has already agreed to a time, add it directly to Upcoming without asking the contact to submit a request.",
    view: "bookings",
    sections: [
      {
        title: "Add an agreed appointment",
        steps: [
          "Select **Schedule a brand call** in **Bookings**. Enter the brand name, contact email and optional contact name.",
          "Choose **Call type** and **Available times**. Confirm the displayed time zone with the contact. Add any call notes.",
          "Choose **Schedule call**. Check **Upcoming** and use the **Brands** filter to find it.",
          "Send the appointment details and meeting link yourself. Scheduling a brand call does not send an invitation.",
        ],
        image: [
          "brand",
          "Schedule call adds the agreed time directly to your calendar.",
        ],
        note: "The AI agent under Brands & Work is a demo preference. Handle discussions about budgets and timelines directly with the brand.",
      },
    ],
  },
  {
    id: "messages",
    group: work,
    title: "Messages & follow-ups",
    intro:
      "Use booking conversations to answer questions, share meeting details and follow up with guests.",
    view: "messages",
    sections: [
      {
        title: "Send a booking email",
        steps: [
          "In **Messages**, search by guest or message. Choose **Pending** to focus on open requests. Use the star icon to keep a conversation under **Starred**.",
          "Select a conversation and review the booking summary above the composer. Check the recipient before writing.",
          "Start with a template such as **Thank you**, **Call confirmed** or **Reminder**. Edit the subject and message, and add your meeting link when needed.",
          "Select **Send** once. Open **Emails sent** to review the saved history. An entry in this list does not guarantee inbox delivery.",
        ],
        image: [
          "messages",
          "Review the recipient, subject and draft before choosing Send.",
        ],
        note: "Templates only draft emails. A confirmation email does not accept a request, and a rescheduling email does not move a call.",
      },
      {
        title: "Arrange a new time",
        steps: [
          "Use **Reschedule** to propose a new time. Verify the original slot and wait for agreement.",
          "Cancel the original booking when appropriate. Share your **Booking link** for a fresh request, or schedule the agreed brand call directly.",
          "Check **Upcoming** for the replacement and send the final details. If the original booking lacks a valid email, contact the guest through another channel.",
        ],
      },
    ],
  },
  {
    id: "lobby",
    group: work,
    title: "Reminders & call lobby",
    intro:
      "The lobby simulates joining a session and updates the booking record. It does not connect cameras, microphones or another participant.",
    view: "bookings",
    sections: [
      {
        title: "Review the session flow",
        steps: [
          "Look at the next call in **Bookings**. Reminders can appear within 30 minutes of the start. Use **Remind me in 5 min** if you need more time.",
          "The lobby opens ten minutes before the scheduled time. Select **Open lobby**, **Join** or **Join now**, depending on the countdown.",
          "Check the guest and call type. **Join call** records a simulated join. The microphone and camera buttons change only the displayed state.",
          "Once the scheduled start has passed, choose **End call** to finish. **Leave** closes the window. Review the status in **Past calls**.",
        ],
        image: [
          "lobby",
          "Join call records a session action. No audio or video is captured.",
        ],
        note: "For a real meeting, create a link with your preferred meeting service and send it through Messages. Joining an outside meeting alone does not update the lobby record.",
      },
    ],
  },
  {
    id: "home",
    group: grow,
    title: "Your daily overview",
    intro:
      "Use Home to see what needs a decision, who you’re meeting next and how your website is performing.",
    view: "home",
    sections: [
      {
        title: "Plan your day",
        steps: [
          "Start with **Needs your response**. Open the pending requests and check their deadlines.",
          "Review **Up next** for the next calls. Check the date strip and the times listed beside each guest.",
          "Compare **Completed calls** with **Net received**. Open **Wallet & Earnings** to check external payments that still need recording.",
          "Review the last seven days of traffic, then open **Analytics** for the full trend.",
        ],
        image: [
          "home",
          "The highlighted card opens the next request waiting for a decision.",
        ],
        note: "Learn & Earn has short setup reminders. DM Automation and Scheduling Posts currently show unavailable social integrations.",
      },
    ],
  },
  {
    id: "analytics",
    group: grow,
    title: "Understand analytics",
    intro:
      "Follow the path from a website visit to a booking request and identify where guests may be dropping off.",
    view: "analytics",
    sections: [
      {
        title: "Read the traffic chart",
        steps: [
          "Choose **Analytics** and a range of 7, 30 or 90 days. Select a metric card to change the daily chart.",
          "Compare **Landing visitors** with **Booking clicks**. Visitors are estimated by browser. Repeated clicks can increase the click count.",
          "Check **Form visitors** and **Booking requests**. People who open your direct booking link can skip the landing page entirely.",
          "Read **Form conversion** as the share of form visitors who submitted a request. If 3 of 95 visitors requested a call, that is about 3.2%. It includes requests still awaiting approval.",
        ],
        image: [
          "analytics",
          "Change the reporting period at the top right. Choose a card to inspect its daily trend.",
        ],
      },
      {
        title: "Check outcomes and export",
        steps: [
          "Review **Call overview** for upcoming calls, pending decisions and recorded joins. A join reflects creator activity in the simulated lobby.",
          "Use **Call earnings** to see completed calls at their booked price. Use **Wallet & Earnings** for payments you actually recorded.",
          "Choose **Export CSV** for daily traffic counts. The activity list can show IPs when available for up to 30 days. Keep these details private and use aggregate counts for shared reports.",
        ],
      },
    ],
  },
  {
    id: "wallet",
    group: grow,
    title: "Wallet & earnings",
    intro:
      "Razorpay payments appear automatically. You can also log payments received elsewhere. Manual entries never transfer money.",
    view: "wallet",
    sections: [
      {
        title: "Find a client or company",
        steps: [
          "Open **Wallet & Earnings**. **Net received** is recorded payments minus recorded refunds. **Completed call value** is the booked price of completed sessions.",
          "Check **Uncollected** for outstanding amounts on completed calls. **Refund due** flags recorded funds on bookings that may need returning.",
          "Under **Payment history**, search for a name, company, email or reference. Filter the results and select a booking to see its details.",
        ],
        image: [
          "wallet",
          "Select a payment history row to inspect the client, service, date and records.",
        ],
      },
      {
        title: "Record an external payment",
        steps: [
          "Verify the payment in your bank or payment app. Open the matching booking and select **Record payment**.",
          "Enter the amount received, date, payer and method. Add a reference so you can reconcile it later. Avoid entering card numbers or banking credentials.",
          "Choose **Save payment**. For a ₹1,500 fee with a ₹500 deposit, the booking shows **Partial**. Record the remaining ₹1,000 only after it arrives.",
        ],
        image: [
          "payment",
          "Check the booking fee and net received before selecting Record payment.",
        ],
      },
      {
        title: "Refund or correct a record",
        steps: [
          "For an actual refund, return the funds through the original payment method first. Select **Record refund**, enter the amount, then **Save refund**.",
          "For a recording mistake, use **Void last entry** and **Confirm void** after checking the latest entry. Enter the corrected record and confirm the new balance.",
          "Use **Export CSV** to reconcile your records. Store the export privately because it may contain client details.",
        ],
      },
    ],
  },
  {
    id: "help",
    group: help,
    title: "Troubleshooting",
    intro:
      "Find quick checks for common sign-in, publishing, calendar and payment questions.",
    sections: [
      {
        title: "I forgot my password",
        keywords: [
          "change password",
          "forgotten",
          "login",
          "recover account",
          "reset email",
        ],
        steps: [
          "Select **Sign in**, enter your registered email and choose **Continue with Email**. Select **Forgot password?** and then **Send reset link**.",
          "Check spam and use the newest link within 15 minutes. A newer request replaces the previous link.",
          "Choose a new password and select **Save password**. Sign in again. If mail never arrives, verify the address and contact the site operator without sharing your link or password.",
        ],
      },
      {
        title: "Google sign-in cannot find my account",
        steps: [
          "Check which Google email you selected. For an existing email account, sign in with your password first.",
          "Open your account menu and choose **Connect Google**. Select the Google account with the same verified email. Look for **Google connected** in your account menu.",
        ],
      },
      {
        title: "My website or booking button is missing",
        steps: [
          "Open **Customize website** and verify **Public website** is checked. Save, then test **View website** in a private window.",
          "Under **Content**, check **Show booking options** and save. Make sure you have saved availability and enabled a call type.",
          "Copy the current link again if you changed your username. The website and booking form have different addresses.",
        ],
      },
      {
        title: "Guests cannot find an available time",
        steps: [
          "Check the time zone, selected day, unavailable dates and duration. A 60-minute call cannot fit into a 45-minute window.",
          "Review the minimum notice, booking horizon and breaks around confirmed calls. Start times must be more than two hours away, even with the shortest notice.",
          "Save the changes and preview the same service and date again. If another tab changed your settings, reload and reapply your edits.",
        ],
      },
      {
        title: "A completed call has no payment",
        steps: [
          "Look for the Razorpay payment reference in Wallet. For payments received elsewhere, check the original payment method.",
          "Open **Wallet & Earnings** and search the booking. Review previous entries before you record anything to avoid counting one payment twice.",
        ],
      },
    ],
  },
];

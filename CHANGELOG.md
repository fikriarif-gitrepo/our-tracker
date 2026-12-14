# Changelog

## 5.4.1 – 2026-12-14
- Money ▸ Spending: what "Other" is made of is now a tidy list (one line each, amount on the right) instead of one long sentence.
- Forms: pressing Enter on the keyboard no longer saves. Description and Notes are now multi-line boxes, so Enter starts a new line; in other boxes Enter just closes the keyboard. Save only with the Add / Save button.

## 5.4.0 – 2026-12-14
- Money ▸ Spending: new person tabs under the month – **Both** (as before), each person's name, and **Joint**. Picking a person shows only what they paid: their total (with "% of total for both"), their category bars and their transactions. Bills and car/home upkeep count for whoever paid / did them.

## 5.3.0 – 2026-12-12
- Spending: choosing the "Other" category now asks "What kind of Other?" (e.g. Haircut, Donation). It's required for Other, shown in the transaction list ("Other: Haircut"), and Money ▸ Spending lists what Other was made of under its bar (e.g. "Haircut RM 25 · Donation RM 50"). Older Other entries fall back to their description.

## 5.2.0 – 2026-12-09
- Calendar: Malaysian public holidays (red) and school holidays (light yellow) for 2026 and 2027, with the holiday name on the day. Home week strip shows them too.
- Settings ▸ Holidays: choose which states to follow (default Pulau Pinang & Perlis) and whether to show school holidays. Holiday data lives in `holidays.js` (add next year's dates there).
- Money ▸ Spending now includes bills you've paid (on the "Paid on" date) and car/home items marked done (actual cost, on the day it was done). Tagged "Bill paid" / "Upkeep done"; tap to open them. Home "Spent" card and 7-day bars include them as well.
- Marking a car/home item done now remembers the date and who did it.

## 5.1.0 – 2026-12-06
- Phone notifications (iPhone Home Screen app, iOS 16.4+): bill, to-do and renewal reminders at each person's chosen time, plus partner alerts when the other adds something, pays a bill or finishes a task.
- Settings ▸ Notifications: turn on per phone, send test, choose types, reminder time and days before.
- Tapping a notification opens the right tab.
- Bridge: sends notifications via Firebase Cloud Messaging and checks reminders hourly. Setup: docs/Notifications_Setup.md.

## 5.0.0 – 2026-12-05
- Code split into `index.html`, `app.js`, `styles.css`, `firebase.js`, `config.js` (your settings, never overwritten) and `version.js`.
- "A new version is available" banner; version number shown in Settings.
- Backend files (rules, Bridge.gs) and setup guide kept in the repo.

## 4.0.0
- Groceries and Meals removed; Lists tab is now To-do.
- LHDN tax relief list updated (25 reliefs in 5 groups) with automatic migration of existing entries.
- New Home dashboard: week strip, bills ring, 7-day spending bars, "Needs attention" with Pay/Done.

## 3.x
- Recurring bills: actual amount per month, monthly/quarterly/yearly, end date, receipt per payment.
- Receipts saved to each person's own Drive folder.
- ✕ / Cancel on every pop-up; phone Back closes pop-ups.
- Moved from Google Sheets to Firebase + GitHub Pages.

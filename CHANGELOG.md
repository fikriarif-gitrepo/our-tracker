# Changelog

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

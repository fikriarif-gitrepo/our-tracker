# Changelog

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

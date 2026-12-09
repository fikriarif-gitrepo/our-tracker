# Our Daily Tracker

A private household tracker for two: shared calendar, recurring bills, spending, LHDN tax relief, to-dos, and vehicle & home renewals.
Static web app on **GitHub Pages**, data in **Firebase (Firestore)**, sign-in with **Google**, receipts in **Google Drive**.

Live: https://fikriarif-gitrepo.github.io/our-tracker/  ·  Demo with sample data: add `?demo` to the link.

## Files

| File | What it is | Changes when… |
|---|---|---|
| `index.html` | Page shell – loads everything else | rarely |
| `config.js` | **Your Firebase settings** | never (keep it!) |
| `version.js` | Version number + date | every release |
| `app.js` | All app logic and screens | most updates |
| `styles.css` | Look & feel | design updates |
| `holidays.js` | Malaysian public & school holidays per state | once a year (add next year) |
| `firebase.js` | Firebase connection (sign-in, database) | rarely |
| `sw.js` | Offline support + "new version" banner | rarely |
| `manifest.webmanifest`, `icon-*.png` | Home-screen app icon | rarely |
| `backend/firestore.rules` | Who may read/write (template – real emails only in Firebase console) | rarely |
| `backend/Bridge.gs` | Apps Script for receipts → Google Drive and old-sheet import (template – real email only in Apps Script) | rarely |
| `docs/Setup_Guide.md` | Full setup from zero | – |
| `docs/Notifications_Setup.md` | One-time setup for phone notifications | – |
| `BACKLOG.md` | Ideas agreed for later | when planning |
| `CLAUDE.md` | Working notes for Claude (how we release, gotchas) | when the process changes |
| `CHANGELOG.md` | What changed in each version | every release |

> This repo is **public**. Never commit real email addresses, the bridge secret key, the bridge URL, or the Firebase **service-account key** (.json). Those live only in Firebase, Apps Script and the app's own settings (stored in Firestore). The Firebase values in `config.js` are designed to be public; access is controlled by the Firestore rules.

## Releasing an update

1. Claude edits the files in `Documents\GitHub\our-tracker`, bumps `version.js`, and adds a `CHANGELOG.md` entry.
2. Open **GitHub Desktop** → review the changes → write a short summary → **Commit to main** → **Push origin**.
3. GitHub Pages publishes in ~1 minute. Open apps show **"A new version is available – Update"**.

To undo a bad release: GitHub Desktop → **History** → right-click the commit → **Revert changes in commit** → Push.

## Backend changes (rare)

- **Firestore rules:** copy `backend/firestore.rules`, put in your two Gmail addresses, paste into Firebase console ▸ Firestore ▸ Rules ▸ Publish.
- **Bridge.gs:** paste into the tracker Google Sheet's Apps Script, keep your `WIFE_EMAIL`, then Deploy ▸ Manage deployments ▸ ✏️ ▸ **New version** (URL and key stay the same).

## Data model (Firestore)

`households/main/meta/settings` – names, emails, dropdown lists, tax limits, bridge URL/key, notification prefs (`notify`), phone tokens (`devices`), web-push key (`vapidKey`)
`households/main/{commitments|spending|planner|vehicles|home|todo}` – one document per entry
Bills keep payments per month in `pay["YYYY-MM"] = {amt, on, receipt, by}`.

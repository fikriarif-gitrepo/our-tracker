# Our Daily Tracker – notes for Claude

Private household tracker for Fikri and his wife (Malaysia, RM, Asia/Kuala_Lumpur). Both use iPhones with the app added to the Home Screen.
Live: https://fikriarif-gitrepo.github.io/our-tracker/ (GitHub Pages, **public repo**). Demo with sample data: add `?demo`.

## How we work
- Claude edits files in this folder and tests them; Fikri reviews in **GitHub Desktop** and does Commit + Push. Never ask him to copy-paste app code.
- Every release: bump `version.js` (APP_VERSION + APP_DATE), add a `CHANGELOG.md` entry, update `BACKLOG.md` (remove shipped items). The app shows "A new version is available" to both phones.
- Fikri is not a developer: give short numbered steps with exact menu paths. He sends screenshots when stuck.
- Backend (Apps Script bridge) changes are the only manual step: he pastes `backend/Bridge.gs` into Apps Script and does Deploy ▸ Manage deployments ▸ ✏️ ▸ **New version** (same URL and key). Keep these rare and say clearly when one is needed. Remind him to keep his `WIFE_EMAIL` line.
- Don't run git commands that write (commit, add, status refresh). They can leave `.git/index.lock`, which blocks GitHub Desktop. If one appears, delete it.

## Never commit (public repo)
Real email addresses, the bridge URL or secret key, the Firebase service-account key (.json). `config.js` holds the Firebase web config, which is designed to be public. Never overwrite `config.js`.

## Files
- `index.html` – shell. `app.js` – all logic and screens. `styles.css`. `firebase.js` – ES module, exposes `window.FB` (auth, Firestore, messaging). `sw.js` – offline cache, push display, update detection (imports `version.js`). `holidays.js` – Malaysian public & school holidays per state (2026–2027; add each new year from kalendar.ecentral.my).
- `backend/Bridge.gs` – Apps Script: receipts to Drive (per-person subfolders), old-sheet import, notifications (FCM v1 via service account in Script Properties, hourly `sendReminders` trigger). `backend/firestore.rules` – template; real emails only in the Firebase console.
- `docs/` – setup guides. `BACKLOG.md` – agreed next work.

## Data (Firestore, project our-tracker-7afb6)
`households/main/meta/settings`: people [{name,email}], lists, taxLimits, taxVersion, bridgeUrl/Key, notify[name] {bills,todos,renewals,partner,hour,daysBefore}, devices[name][id] {token}, vapidKey, lastReminder[name], holStates [state names], holSchool.
Collections under `households/main/`: commitments, spending, planner, vehicles, home, todo (groceries/meals exist but are hidden in the UI).
Bills: `amount`, `dueDay`, `freq` Monthly|Quarterly|Yearly, `dueMonth`, `from`/`end` "yyyy-mm", payments in `pay["YYYY-MM"] = {amt,on,receipt,by}` (older data: `paid[year][month]`). Spending view also shows paid bills and Done vehicle/home items (`doneOn`, `doneBy`, `actual`) – computed, not stored in `spending`.
Dates are "yyyy-mm-dd" strings. Tax reliefs: 25 LHDN categories "Group · Name" (groups Individual, Insurance, Medical, Lifestyle, Child).

## Gotchas
- Google sign-in must stay **popup only**. Redirect fails in iPhone Safari and WhatsApp's built-in browser.
- iPhone notifications only work in the Home Screen app (iOS 16.4+).
- Apps Script: paste multi-line secrets with `String.raw` backticks.
- Firebase free plan (Spark): no Cloud Functions; scheduled work goes in the bridge.
- Firebase console menus: Security ▸ Authentication, Databases & Storage ▸ Firestore, Settings ▸ Cloud Messaging / Service accounts.

## Testing
Before handing over, load the app headlessly (jsdom) in demo mode and with a fake Firebase layer, click through the changed screens, and check for zero console errors. Test bridge logic with mocked UrlFetchApp/PropertiesService.

# Our Daily Tracker – Firebase + GitHub Pages Setup

**What you end up with:** one link like `https://yourname.github.io/our-tracker/` that you both add to your home screens. Changes show on the other phone in about a second, the app works without signal, only your two Gmail accounts can get in, and receipts go to your Google Drive.

**Time:** about 30 minutes, best done on a laptop. Do Parts A–D yourself, then Part E brings your wife in.

**Files in this folder:**

| File | What it's for |
|---|---|
| `index.html` | the app |
| `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` | home-screen icon and offline support |
| `firestore.rules` | who's allowed in (you'll paste this into Firebase) |
| `Bridge.gs` | small Google Apps Script for receipts and the one-time import (paste into your Google Sheet) |

---

## Part A – Firebase (database and login), about 10 minutes

1. Go to **console.firebase.google.com** and sign in with your Gmail.
2. **Create a project:** click **Create a project** (or **Add project**), name it `our-tracker`, accept the terms, and turn **off** Google Analytics. Click **Create project**, then **Continue**.
3. **Turn on Google sign-in:** in the left menu, open **Build ▸ Authentication ▸ Get started**. Under **Sign-in method**, choose **Google**, switch it to **Enable**, pick your email as the support email, and click **Save**.
4. **Create the database:** open **Build ▸ Firestore Database ▸ Create database**.
   - If it asks for an edition, choose **Standard**.
   - **Location:** `asia-southeast1 (Singapore)`, the closest to Malaysia. This can't be changed later.
   - Choose **Start in production mode**, then **Create**.
5. **Lock it to the two of you:** in Firestore, open the **Rules** tab.
   - Delete what's there and paste in the contents of `firestore.rules`.
   - Replace `your.email@gmail.com` and `wife.email@gmail.com` with your two real Gmail addresses, in lowercase.
   - Click **Publish**.
6. **Get your config:** click ⚙️ next to "Project overview", then **Project settings**.
   - Under **Your apps**, click the **`</>`** (Web) icon.
   - Nickname: `tracker`. Leave "Firebase Hosting" unticked. Click **Register app**.
   - You'll see a block like `const firebaseConfig = { apiKey: "AIza…", authDomain: "…", … };`. Copy everything **between and including the `{ }`** and keep it for Part B.

> The config values aren't passwords. They're safe to have in a public website. What protects your data is the rules from step 5.

---

## Part B – Put the app online with GitHub Pages, about 10 minutes

1. **Paste your config into the app:** open `index.html` in Notepad.
   - Near the top, find `window.FIREBASE_CONFIG = {`.
   - Replace the whole `{ … }` block (from `{` to `};`) with the one you copied. Keep `window.FIREBASE_CONFIG =` in front and the `;` at the end.
   - Save.
2. **GitHub account:** go to **github.com** and sign up (free) if you don't have an account. Your username becomes part of the link.
3. **Create the repository:** click **+ ▸ New repository**.
   - Name: `our-tracker`
   - Visibility: **Public**. Free GitHub Pages needs public. People could see the app's code, but never your data.
   - Click **Create repository**.
4. **Upload the files:** on the new repo page, click **uploading an existing file**. Drag in `index.html`, `manifest.webmanifest`, `sw.js`, `icon-192.png` and `icon-512.png`. Click **Commit changes**.
   - Don't upload `Bridge.gs`, `firestore.rules` or this guide. They aren't needed online.
5. **Turn on Pages:** go to the repo's **Settings ▸ Pages**. Under "Build and deployment", set Source to **Deploy from a branch**, Branch to **main** and folder to **/(root)**, then **Save**. After a minute or two, the page shows **"Your site is live at https://yourname.github.io/our-tracker/"**. That's your app link.
6. **Allow the link in Firebase:** back in Firebase, open **Authentication ▸ Settings ▸ Authorized domains ▸ Add domain**. Enter `yourname.github.io` (just the domain, no `https://` and no `/our-tracker`). Click **Add**.
7. **First sign-in:** open your link, tap **Sign in with Google** and pick your Gmail.
   - You'll land on the Home screen with the same tabs as before, but now running on Firebase.
   - Tap your initial (top right) ▸ **Names**. Set both names and **both Gmail addresses**. The app uses the Gmail to know who's who.

---

## Part C – Receipts in Google Drive (the "bridge"), about 7 minutes

This reuses the Apps Script in your existing tracker Google Sheet.

1. Open your tracker **Google Sheet** and go to **Extensions ▸ Apps Script**.
2. Click `Code.gs`, select all, delete, and paste in all of **`Bridge.gs`**.
3. In the left file list, click ⋮ next to **`Index.html`** and choose **Delete**. It's not needed any more.
4. On the line `var WIFE_EMAIL = 'wife.email@gmail.com';`, put her real Gmail. This shares the receipts folder with her.
5. Click **💾 Save**.
6. **Run setup once:**
   - In the toolbar, pick **`setup`** from the function dropdown and click **▶ Run**.
   - Approve the permissions. If you see "Google hasn't verified this app", click **Advanced ▸ Go to … ▸ Allow**.
   - Open **Execution log** at the bottom. It shows your **secret key**. Copy it.
7. **Deploy the bridge:** click **Deploy ▸ New deployment ▸ ⚙️ ▸ Web app**.
   - **Execute as: Me**
   - **Who has access: Anyone**. This is safe because every request needs your secret key.
   - Click **Deploy** and copy the **Web app URL** (ends in `/exec`).
8. **Connect the app:** in the app, tap your initial ▸ **📎 Receipts & import**. Paste the **URL** and the **secret key**, tap **Test** (you should see "✅ Connected to Google Drive"), then **Save**.

Receipts now save to **Our Daily Tracker – Receipts** in your Drive, and your wife can open them too.

> Lost the key? In Apps Script, run `showKey` and check the log. Run `resetKey` to make a new one, then paste the new key into the app.

---

## Part D – Bring over your existing data (one time)

1. In the app, tap your initial ▸ **⬇️ Import from Google Sheet ▸ Read my sheet**. It shows how many entries it found in each section.
2. Tap **Import now**. Bills keep this year's ticks, and names, categories and tax limits come across too.
3. Do this **only once**, or you'll get duplicates. The Google Sheet stays as a backup.

---

## Part E – Your wife

1. Make sure her Gmail is in the **Firestore rules** (Part A, step 5).
2. Send her the `github.io` link. She signs in with **that** Gmail.
3. If you entered her Gmail under Names, the app knows it's her straight away. If not, it asks once.

### Add it to your home screens

- **iPhone (Safari):** open the link, tap **Share ▸ Add to Home Screen**.
- **Android (Chrome):** open the link, tap **⋮ ▸ Add to Home screen** (or **Install app**).

The house icon appears and the app opens full-screen.

---

## Everyday notes

- **Live and offline:** the pill at the top says **Live** when connected and **Offline · saved on phone** when there's no signal. Anything you add offline syncs on its own when you're back online.
- **Export:** tap your initial ▸ **📤 Export to Excel** any time for a full spreadsheet backup.
- **Bills now remember every year:** ticks are stored per year, so January next year starts fresh and the old year's ticks are kept for the Tax screen.
- **Free plan limits:** Firebase's free plan includes about 50,000 reads and 20,000 writes per day. Two people use a small fraction of that. The app only loads this year's and last year's spending to keep it light. No credit card is needed for this setup.

## Updating the app later

The repo is cloned on your laptop (`Documents\GitHub\our-tracker`) and connected to Claude. Claude edits the files there; you open **GitHub Desktop ▸ Commit to main ▸ Push origin**. Phones show "A new version is available" within a few minutes. Your `config.js` is never changed by updates.

## Troubleshooting

| You see | Fix |
|---|---|
| Yellow "Demo preview" banner | The config wasn't pasted, or still starts with `PASTE_`. Redo Part B step 1 and upload `index.html` again. |
| "Add this website in Firebase ▸ Authorized domains" | Part B step 6. Add `yourname.github.io`. |
| "This account isn't allowed" | That Gmail isn't in the Firestore rules, or the rules weren't **Published**. Check the spelling, in lowercase. |
| Sign-in popup does nothing on iPhone home-screen app | Open the link once in Safari, sign in there, then add it to the home screen again. |
| "Couldn't connect to Firebase" | The config block is incomplete. Copy it again from Project settings. |
| Receipt upload: "Wrong key" or "Could not reach the bridge" | Check ⚙️ ▸ Receipts & import. The URL must end in `/exec`, and the deployment must be **Execute as: Me** with access **Anyone**. |
| Dates or names look odd after import | Tap the entry and fix it. Import copies exactly what was in the sheet. |

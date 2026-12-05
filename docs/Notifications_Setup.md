# Turning on phone notifications

About **20 minutes, once**, on your laptop. Then each of you taps **Turn on** on your own iPhone.

What you get:

- **Bill reminders:** a few days before the due day, on the day, and if a bill is late.
- **To-do reminders:** the day before, on the day, and if a task is overdue.
- **Renewal reminders:** service, insurance, road tax and water filter, 14, 7 and 1 day before.
- **Partner alerts:** when one of you adds something, pays a bill or finishes a task.

Reminders arrive once a day at the time each of you picks (default 9 am). Several items are bundled into one notification.

> **Before you start:** commit and push the latest version in GitHub Desktop, then check that the bottom of Settings says **version 5.1.0**.

---

## Part A: Firebase: get the web-push key (3 min)

1. Go to **console.firebase.google.com** and open your project **our-tracker**.
2. In the left menu, click **⚙️ Settings ▸ Cloud Messaging**. (If you don't see it: Settings ▸ General, then the **Cloud Messaging** tab at the top.)
3. If you see **"Firebase Cloud Messaging API (V1): Enabled"**, good. If it says *Disabled*, click ⋮ ▸ **Manage API in Google Cloud Console** ▸ **Enable**, then come back.
4. Scroll down to **Web configuration ▸ Web Push certificates** and click **Generate key pair**.
5. Copy the long **Key pair** value. It starts with **B** and is about 88 characters.
6. In the app, tap your initial ▸ **🔔 Notifications** ▸ **Advanced**, paste the key, and tap **Save key**.

## Part B: Firebase: download a service-account key (3 min)

This lets the bridge read your due bills and send notifications. **Treat this file like a password.** Don't email it or put it in GitHub.

1. Still in Firebase, go to **⚙️ Settings ▸ General ▸ Service accounts** (the tab is at the top).
2. Click **Generate new private key** ▸ **Generate key**. A `.json` file downloads.

## Part C: Update the bridge (Apps Script) (8 min)

1. Open your tracker **Google Sheet** ▸ **Extensions ▸ Apps Script**.
2. In `Code.gs`, select all and paste in the new **`backend/Bridge.gs`** from your repo folder (`Documents\GitHub\our-tracker\backend\Bridge.gs`, which opens in Notepad).
3. On the `var WIFE_EMAIL = …` line, put her Gmail back in.
4. **Save the key into the bridge:**
   - Open the downloaded `.json` file in Notepad and copy everything (Ctrl+A, Ctrl+C).
   - In Apps Script, press **Ctrl+F**, search for `var json = String.raw`, and paste the key **between the two backticks** that follow it. Keep the words `String.raw` in front: they stop the key's `\n` characters from being changed.
   - Click 💾 **Save**. In the function dropdown, choose **`saveServiceAccount`** and click ▶ **Run**. Approve any permission prompt (Advanced ▸ Go to … ▸ Allow).
   - The log says **"✅ Key saved"**.
   - Now **delete the pasted key** again, so the line is back to ``var json = String.raw``;`` and click 💾 **Save**. The key stays stored privately inside the script.
   - Delete the downloaded `.json` file from your laptop (and empty the Recycle Bin).
5. Choose **`setupNotifications`** in the dropdown and click ▶ **Run**. Allow the new permissions if asked: it needs "connect to an external service" and "run when you're not present". The log says **"✅ Notifications ready"**.
6. **Publish the update:** click **Deploy ▸ Manage deployments** ▸ ✏️ (Edit) ▸ **Version: New version** ▸ **Deploy**. Use *Manage deployments*, not *New deployment*, so the link and key stay the same.

## Part D: Turn on each iPhone (2 min each)

Notifications only work in the **Home Screen app** on iPhone, with **iOS 16.4 or newer**.

1. If you haven't already: open the tracker in **Safari** ▸ **Share** ▸ **Add to Home Screen**.
2. Open the app **from the Home Screen icon** and sign in.
3. Tap your initial ▸ **🔔 Notifications** ▸ **Turn on notifications** ▸ **Allow**.
4. Tap **Send test**. A notification should arrive within a few seconds.
5. Choose what you want, your reminder time and days before for bills, then tap **Save**.

Your wife does steps 1–5 on her phone. When both are on, the Notifications screen shows "✅ notifications on" for the other person too.

---

## Good to know

- **Low Power Mode and Focus** can delay or hide notifications on iPhone. That's normal.
- **New phone, or reinstalled the app?** Just tap Turn on again. Phones that no longer exist are cleaned up automatically.
- **Change the reminder time** in the app any time. The bridge checks every hour and sends each person's reminders at their chosen hour.
- **Turn it all off:** in the app, tap Turn off on each phone. To stop reminders completely, go to Apps Script ▸ ⏰ **Triggers** (left menu) and delete the `sendReminders` trigger.
- **Free:** the bridge only reads your data once a day per person, which is far inside Firebase's free limits.

## If something doesn't work

| What you see | Fix |
|---|---|
| "Add to Home Screen first" | You're in a Safari tab. Open the app from the Home Screen icon. |
| "Blocked" | iPhone **Settings ▸ Notifications ▸ Our Tracker** ▸ Allow Notifications. |
| "Not supported" | Update iPhone to iOS 16.4 or newer. |
| Turn on fails with a key error | Re-copy the web-push key (Part A, step 5). It must start with B. |
| Test says "Notifications are not set up yet" | Run `setupNotifications` again (Part C, step 5) and redeploy a new version. |
| `saveServiceAccount` says "Bad control character in string literal" | `String.raw` is missing in front of the backtick. The line must read ``var json = String.raw`{…}`;`` |
| `setupNotifications` says "Google refused the service-account key" | Repeat Part B and Part C step 4 with a fresh key. |
| Test sent but nothing arrives | Check Focus or Do Not Disturb. Then Turn off ▸ Turn on again. |

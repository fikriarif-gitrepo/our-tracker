# Backlog

Ideas agreed for later. Move an item to CHANGELOG.md when it ships.
Suggested order: 1 → 2 → 3, then whatever is most useful.

## Recommended next

### 1. Automatic weekly backup to Google Drive
Data lives only in Firebase (free plan has no backups). The bridge saves a full Excel copy to Drive every Sunday and keeps the last 8 weeks. Uses the existing service account + an extra weekly trigger.

### 2. Monthly spending budgets
Limit per spending category (e.g. Food RM 600). Progress bars on Money ▸ Spending; notification to both at 80% and when over.

### 3. Monthly summary notification
On the 1st: last month's total spent (vs the month before), bills paid, tax relief so far. Sent by the bridge's reminder job.

### 4. Repeating work shifts / plans
Add a pattern once (e.g. "4 on, 2 off", "every weekday") and fill the calendar for the next few months.

## Nice to have

### 5. Repeating to-dos
"Every 3 months" etc. Ticking it off creates the next one.

### 6. Plans in the iPhone Calendar
Bridge publishes a private calendar (iCal) link to subscribe to once per phone: plans, bill due dates, renewals.

### 7. Malaysian public & school holidays on the calendar
Light background on those days.

### 8. Read receipts automatically
Drive text recognition reads total and date from an uploaded receipt and fills the amount.

### 9. Mileage-based service reminders
Log the odometer now and then; warn "service due in ~500 km".

### Small touches
- Search across spending, bills, plans and to-dos.
- Dark mode following the iPhone setting.
- Bahasa Melayu option.
- Settle-up for Joint spending ("Fikri paid RM 340 more this month").

## Receipts saved to each person's own Google Drive
Right now all receipts are owned by Fikri's Drive, because the bridge (Apps Script) runs under his account.

Plan:
- Wife deploys her own copy of `backend/Bridge.gs` under her Gmail (about 10 minutes).
- App: **Receipts & import** gets one bridge address + key per person; uploads go to the signed-in person's bridge, falling back to Fikri's if hers isn't set up.
- `Bridge.gs`: replace the hard-coded `WIFE_EMAIL` with a "partner email" setting so the same file works for both.
- Receipts already uploaded stay in Fikri's Drive (can be moved by hand; links keep working).

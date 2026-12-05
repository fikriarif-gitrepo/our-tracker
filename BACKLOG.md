# Backlog

Ideas agreed for later. Move an item to CHANGELOG.md when it ships.

## Receipts saved to each person's own Google Drive
Right now all receipts are owned by Fikri's Drive, because the bridge (Apps Script) runs under his account.

Plan:
- Wife deploys her own copy of `backend/Bridge.gs` under her Gmail (about 10 minutes).
- App: **Receipts & import** gets one bridge address + key per person; uploads go to the signed-in person's bridge, falling back to Fikri's if hers isn't set up.
- `Bridge.gs`: replace the hard-coded `WIFE_EMAIL` with a "partner email" setting so the same file works for both.
- Receipts already uploaded stay in Fikri's Drive (can be moved by hand; links keep working).

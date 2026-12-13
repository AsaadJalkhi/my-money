# My Money

Private personal finance for one iPhone, built as a **Scripting** (not Scriptable) project.
*Every dirham has a location, a purpose, and a history.*

Requires iOS 26+ (interactive snippets) and Scripting Pro.

## Install and update (from GitHub, no zip)

The phone reads the app straight from this repository: `https://github.com/AsaadJalkhi/my-money/tree/main/MyMoney`

**Once, on the iPhone**

1. Open this link in Safari (it hands the repository to Scripting):
   `scripting://import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2FAsaadJalkhi%2Fmy-money%2Ftree%2Fmain%2FMyMoney%22%5D`
   If the link does nothing, in Scripting use **+ → Import** and paste the repository address above.
2. If an older "My Money" is already there, let it be replaced. Your data is **not** inside the script, so nothing is lost.
3. In the script's settings, check the remote source is that address and set automatic update (hourly is fine).
   The app-wide automatic-update switch in Scripting's settings must be on too.

**After that:** changes are pushed to GitHub from the Mac (`git push`) and the phone picks them up by itself.
Updates never touch your data or your Shortcuts automations.

Fallback without GitHub: `zip -r MyMoney.zip MyMoney`, AirDrop it, and import the zip in Scripting.

## Automatic payment capture (one automation per bank app, built once)

1. Shortcuts → Automation → **+** → *Notification* (or *Message* for banks that text you). Pick the app (e.g. Wio) →
   **Run Immediately**, and switch off *Notify When Run*.
2. Add Scripting's **Show Snippet Intent** action → choose the script **My Money**.
3. Open the action's **Parameters** and add two text entries:
   - `text` = the notification's *Content* (pick it from the variables row)
   - `app` = the bank's name, typed by hand (e.g. `Wio`)
4. In the app: More → Accounts → edit each account → **Notification keywords** (e.g. `wio, 1234`).

**Is it working?** More → Setup shows a status card: grey until the first message arrives, red if the automation runs
but passes no text, green once messages are flowing. **Captured messages** lists every message that arrived and what
became of it, including the ones that were ignored.

What happens to a message:

- A payment is saved first, then the card appears; one tap categorises it. Dismissed cards wait in Activity → To review.
- Money moved between your own accounts, and ATM withdrawals (when a Cash account exists), are saved as transfers.
  If both banks announce the same transfer it is counted once.
- Declined payments, one-time codes, adverts and reminders record nothing (codes are masked in the log).
- An unrecognised account, a foreign currency without an AED amount, or unclear wording stays *unconfirmed* and
  changes no balance until you confirm it.
- If the message states your balance and it differs from the app, a yellow card offers to correct it.

## Backup

- **Automatic:** one copy a day, the last 14 kept, inside the app's own storage. Switch on **Also save to iCloud Drive**
  (More → Reports & backup) to keep the same copies, plus receipt photos, in iCloud Drive → Scripting → MyMoney backups.
  That is the only copy that survives a lost phone or deleting Scripting.
- **By hand:** *Save a backup file* writes one `.json` wherever you choose.
- **Restore** validates the file (format, version, checksum, row counts) before changing anything and keeps a safety
  copy of the current data first. A *report* (Markdown/CSV) is for reading; only a *backup* can restore the app.

## Reminders

Bills (Plan → Bills & subscriptions) and debts with a due date get a notification at 18:00 the day before and 09:00 on
the day. Switch off under More → Setup.

## Where data lives

`mymoney.db` (SQLite) in Scripting's App Group documents directory, on the device. Nothing is sent anywhere; the code
makes no network calls. The iCloud Drive backup is the only copy that leaves the phone, and only if you switch it on.

## Tests (Mac, no installs)

```bash
python3 tests/run.py
```

Runs 123 checks of the financial and capture logic against real SQLite with fictional data.
See `docs/HANDOVER.md` for what is and is not verified.

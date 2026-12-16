# Handover: architecture, decisions, status

## Layout

```
MyMoney/                 the Scripting project (this folder is what gets installed)
  index.tsx              app shell: tab bar, first-run setup, lock
  intent.tsx             Shortcuts entry: capture -> save -> return snippet
  app_intents.tsx        snippet UI + the AppIntents its buttons run
  core/                  all logic, no UI. Written as plain JavaScript in .ts files (// @ts-nocheck)
    money.ts             integer minor units, exact splitting, dates
    db.ts                SQLite open, schema + migrations, seed data
    ledger.ts            the only writer of financial records
    capture.ts           notification parser, dedupe, suggestions, sentence entry, receipt parsing
    insights.ts          analytics, insights, Markdown/CSV export, backup/restore
    backup.ts            daily automatic backup (local + optional iCloud Drive), bill reminders. Phone-only, not in the Mac tests
  ui/                    theme.tsx (design system), txn.tsx (entry + allocation), home.tsx (Home/Activity/Plan), more.tsx (everything else)
tests/                   run.py + tests.js (ledger tests on the Mac)
```

`core/` avoids TypeScript syntax on purpose so the same files run unmodified in the Mac test harness (macOS has a JS engine and sqlite3 built in; Node is not installed on this Mac).

## Financial model

- **Money is integers** (fils/cents). Percent splits use largest-remainder so parts always sum to the total.
- **Balances are never stored.** `balance = SUM(amount) of posted transactions`. One source of truth; nothing to drift. 20k transactions: dashboard + list + analytics queries ≈ 100 ms on the Mac harness.
- **`txns`**: one row per real-world event, `amount` signed in the account's currency, `aed` the AED value at the time. `status` = posted | pending | void. `reviewed=0` means "posted but not categorised yet" (inbox).
- **`splits`**: what an expense was (category + need/want + optional item). Must sum to the payment. Category = *what*; need/want = *why*; merchant decides neither.
- **Transfers** are two linked rows (out + `_in`, same AED value) and an optional `_fee` expense. Never income or spending.
- **Pillars / allocations (`allocs`)**: plan money, separate from real balances. Invariant (tested after every scenario):
  `money held = unassigned + left(needs, wants, debt, invest) + assigned(savings) − unclassified spending`
  - Needs/Wants used = classified splits. Debt used = repayments. Invest used = purchases. Savings used = reserved in goals.
  - "Unassigned" pool = opening balances + income + borrowed + investment proceeds/dividends + corrections − allocations.
  - **Safe to spend** = liquid − savings set aside − unspent debt and investment allocations.
- **Spending a reserve** (expense/debt payment/investment with `goal_id`): one transaction; the goal shrinks and the savings plan money moves to the pillar of the real purpose. One payment, one loss.
- **Debts**: `debt_events` (open, borrow, interest, payment). Registering changes no balance; `loan_in` raises cash and liability and is not income.
- **Investments**: `hold_events` (buy, sell, value, dividend). Average-cost basis; manual valuations with their date; gains affect net worth only. Realised vs unrealised reported separately. No time-weighted return is claimed.
- **Edits** go through the same `saveTxn` as creation: dependent rows are deleted and rebuilt inside one SQL transaction, so changing account/amount/category can't leave stale effects.
- **Strategy changes** affect future suggestions only; history is never rewritten.
- **Smart allocation** (offline rules): fund upcoming need-bills/budgets first, cap debt at what's owed, pull forward installments due within 35 days, then emergency fund, then investments/savings. Every adjustment returns a plain-language reason. Always editable.

## Storage and integrity

- SQLite via Scripting's `SQLite` API, WAL mode, 5 s busy wait, in `FileManager.appGroupDocumentsDirectory` (device-local; shared by app and intents).
- Every operation is one `db.transaction([...])` (atomic). App and snippet can write concurrently.
- Migrations: append to `MIGRATIONS` in `db.ts`; the version is the `schema` row in `settings`; the db file is copied before an upgrade. Restoring an older backup sets `schema` to the current version (tables are already current).
- Backups: versioned JSON of all tables + counts + checksum; restore is validate → safety copy → single transaction.
- Automatic backup (`backup.ts`): at most once per 20 h, from app open and from the Shortcuts intent. `backups/auto-YYYY-MM-DD.json` in the app group (14 kept); the same plus `receipts/` in `iCloudDocumentsDirectory/MyMoney backups` when the `icloud_backup` setting is on (off by default: iCloud was a deliberate opt-in).

## Payment capture

`intent.tsx` reads the Shortcuts input (Parameters dict `{text, app}`, plain text, JSON, or `App | text`), calls `capture()`, then exits with `Intent.snippetIntent(PaymentSnippet({id,state}))`. Snippet buttons are AppIntents (`CategorizeIntent`, `ConvertIntent`, `MergeIntent`, `LaterIntent`, `AgainIntent`, `UndoIntent`, `VoidIntent`); iOS re-renders the snippet after each.

`capture()` in `capture.ts`:
1. `parseNotification` classifies the text (order: one-time code → declined → reminder → refund → income/expense; both income and expense words = decided by stronger phrases, else `unknown`; advert wording with no payment verb = ignored, with one = `unknown`). It reads every amount (first = the payment, others = `alts`, a stated balance = `balance`), the merchant, last 4 digits, and an ATM flag. Basic Arabic is handled. Patterns are the constants at the top of the file.
2. Duplicate = same text + app within 10 min ("It's a second payment" adds it deliberately).
3. `place()` picks the account (keywords, last 4, name; for "to X"/"from X" wording only the part before to/from is used), prefers the amount in the account's currency, then: second message about an already-captured transfer → `paired`; another own account named after to/from, or an ATM withdrawal with a spending Cash account → a `transfer`; otherwise a posted payment (certain) or `pending` (unknown account/currency/type).
4. Every call is written to the `captures` table (state new | duplicate | paired | ignored | declined | empty | error, last 500 kept; digits of one-time codes masked). More → Setup → Captured messages shows it, can record an ignored message by hand (`captureForce`), and copies the log so real wording can be added to the parser.
5. A stated balance is compared with the ledger (`bank_bal_<account>` setting); `balanceChecks()` lists mismatches until anything in that account changes. `bank_bal_off_<account>` disables it (credit cards).

An unreviewed captured payment and an unreviewed captured income of the same value in two of my accounts within a day are offered as one transfer (`transferPeer` / `mergeTransfer`).

## Design system (`ui/theme.tsx`, v1.3 "glass")

Chosen by Asaad on 14 Dec 2026 after rejecting v1.2 (too plain) and a cream mix (too cartoonish). Near-black ground `#08080A` with soft fixed colour light behind (`Ambient`), frosted glass cards (`glass()`: white sheen gradient + thin bright edge), off-white text `#F5F5F7`. The five pillar colours stay but softened: Needs `#5E8BD6`, Wants `#D9776A`, Savings `#5FB68A`, Debt `#C9A46B`, Investments `#9D7FD0` (each with a `light` variant for text, bars, icons). `Card tint=… icon=…` washes a card in a pillar colour and puts a large faint "crystal" symbol behind its content. Primary buttons are off-white with dark text (like the + button); secondary ones are glass; destructive is soft red. Tab bar: Liquid Glass capsule (`glassEffect`, `UIGlass.regular().interactive()`, falls back to `true`), four tabs with the open one lit, separate off-white + circle. Home: centred safe-to-spend with per-day figure, pace chart (`dailySpend`), plan as pillar cards (Needs wide, then 2×2), To review, alerts, coming up, accounts, net worth / debt. Mock-up: https://claude.ai/artifact/RRu7FAWgjDhSFekRtBgeFs (board "Home v3").

## Status

**Verified by automated tests on the Mac (real SQLite, fictional data, 123 checks):** money maths, accounts, emergency spend from savings, income + fixed/smart allocation, reallocation, split transactions, transfers (incl. fee and cross-currency), edit/delete/void, debts, investments, notification parsing (incl. the v1.1 wording rules), capture/pending/duplicate/declined flows, own-account transfers and pairing, ATM, foreign-currency amounts, bank balance check, capture log, record-by-hand, sentence entry, receipts, commitments, expected income, reconcile, insights, reports, CSV, backup/restore incl. corrupted files and a backup from schema 1, snapshot, 20k-row performance.

**v1.3 glass UI (2026-12-14) is untested on a device**: `Bar` uses `GeometryReader`, the tab bar uses `glassEffect`, `Segments` uses a segmented `Picker`. **On the iPhone:** v1.0 was installed and opened (Asaad, Dec 2026) but not used day to day, and the Shortcuts automations were never confirmed working. **Everything added in v1.1 that is not core logic is untested on a device:** `core/backup.ts` (FileManager sync calls, iCloud directory, `Notification.schedule` with `CalendarNotificationTrigger` + `DateComponents.fromDate`), the new Setup / Captured messages / backup screens, the Home cards, the transfer card and `MergeIntent` in the snippet. They were type-checked on the Mac against a stub of the Scripting module (syntax and names only, not real prop types). Expect a fix pass after the first run.

**The parser has never seen a real bank message.** All patterns come from invented examples. The capture log exists to fix that: copy it from the phone and add the real wording.

## Known limitations / decisions

- All currencies are treated as 2-decimal. Debts and goals are tracked in AED.
- Deleting a debt repayment does not restore the installment counter (the balance is correct).
- Net-worth history is one snapshot per day the app is opened; nothing is back-filled.
- PDF export, encrypted backups and dictation-specific UI are not built (keyboard dictation works in the "Say it" field).
- A transfer is only recognised automatically when the message names the other account (full account name, or a keyword of 4+ characters) or both halves arrive as notifications. Otherwise it is an expense/income to review.
- The bank balance check is wrong for credit cards whose messages show the available limit as a balance; switch it off per account.
- Private GitHub repositories as a Scripting remote source are not confirmed by the docs.
- No bank statement import, by design.

## Log

- 2026-11-13: Initial build. Read Scripting docs (SQLite, SnippetIntent, AppIntents, Vision, FileManager). Chose native Scripting UI + SQLite in the app group. Wrote core, tests (92 passing), full UI, snippet, docs.
- 2026-12-13: v1.1.0. Review found the parser dropping or misreading common wording, backups manual-only, no trace of ignored messages. Rewrote classification, added own-account transfers + pairing, FX amount choice, balance check, capture log (schema v2), daily automatic backup with optional iCloud Drive copy incl. receipts, bill reminders, Setup status card. Moved delivery from zip/AirDrop to a GitHub remote source. Tests 92 → 123.
- 2026-12-14: v1.2.0. UI redesign after research on finance apps and Apple's iOS 26 guidelines: new palette and components, Home and Activity rebuilt, keypad entry, calmer snippet and widget. Added `dailySpend` (tests 123 → 125).
- 2026-12-14: v1.3.0. Glass design across the app; More → Reports & backup → Start over (`eraseAll` in db.ts, keeps a `before-erase` copy first). Tests 131.
- 2026-12-14: v1.4.0. Parser tuned on real Mashreq / Botim / Wio SMS wording (tests use invented look-alikes): fund-transfer requests = out, Wio local transfers = out, PayBy friend transfers = in, pre-auth and approval requests ignored (`hold`), Botim ATM withdrawals → Cash, card payment at an own account (BOTIM MONEY) = top-up, transfer out + deposit of the same amount on another account within 2 days auto-merge into one transfer, shop names lose city / L.L.C. Tests 148.
- 2026-12-14: v1.5.0. Apple Pay capture via the Wallet "Transaction" automation (text "Paid [Amount] at [Merchant] with Apple Pay", app = card name). The same purchase arriving from Wallet and from the bank's SMS within 30 min is counted once (`duplicate`); a bank "declined" text voids a matching Apple Pay entry. Message automation can't take senders with spaces (Botim), so Botim purchases rely on Apple Pay. Tests 153.
- 2026-12-14: v1.6.0. Widget redesign. Small: safe to spend, month budget bar with today tick, AED per day left. Medium adds spent today + 7-day bars, next bill, last captured payment. Data comes from `widgetData` (insights.ts), saved to shared Storage `mm_w` by Home and by every capture in intent.tsx. Tests 157.
- 2026-12-16: v1.6.2. Medium widget right column is now the 3 latest entries (newest added first, any source, pending shown in yellow); spent today, 7-day bars and next bill removed. `widgetData` returns `recent` instead of `today`/`week`/`bill`/`last`. Tests 158.

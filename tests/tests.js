// Ledger tests with fictional data. Run with: python3 tests/run.py
// ---- a stand-in for Scripting's SQLite API, backed by the real sqlite3 command line tool ----
ObjC.import("Foundation"); var app = Application.currentApplication(); app.includeStandardAdditions = true
var DBF = TMP + "/test.db", SQLF = TMP + "/q.sql"
function lit(v) { return v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'" }
function bind(sql, args) { var i = 0; return sql.replace(/\?/g, function () { return lit((args || [])[i++]) }) }
function sh(sql) {
  $(sql).writeToFileAtomicallyEncodingError(SQLF, true, $.NSUTF8StringEncoding, null)
  return app.doShellScript("/usr/bin/sqlite3 -bail -json '" + DBF + "' < '" + SQLF + "'", { alteringLineEndings: false })
}
var mock = {
  fetchAll: function (sql, args) { var o = sh(bind(sql, args) + ";"); return Promise.resolve(o.trim() ? JSON.parse(o) : []) },
  execute: function (sql, args) { sh(bind(sql, args) + ";"); return Promise.resolve() },
  transaction: function (steps) { try { sh("BEGIN IMMEDIATE;\n" + steps.map(function (s) { return bind(s.sql, s.args) + ";" }).join("\n") + "\nCOMMIT;"); return Promise.resolve() } catch (e) { return Promise.reject(e) } },
}
var FileManager = { appGroupDocumentsDirectory: TMP, copyFileSync: function () {} }
setDB(mock)

var passed = 0, failed = 0
function eq(a, b, msg) { if (JSON.stringify(a) === JSON.stringify(b)) passed++; else { failed++; console.log("FAIL " + msg + ": got " + JSON.stringify(a) + " expected " + JSON.stringify(b)) } }
function ok(c, msg) { eq(!!c, true, msg) }
async function throws(fn, msg) { try { await fn(); failed++; console.log("FAIL (no error) " + msg) } catch (e) { passed++ } }
async function bal(id) { return (await accounts(true)).find(function (a) { return a.id === id }).bal }
// Every dirham has a purpose: money held == unassigned + what is left in each pillar (+ savings still held) - unclassified spending.
async function identity(label) {
  var p = await pillarState()
  eq(p.book, p.toAssign + p.left.needs + p.left.wants + p.left.debt + p.left.invest + p.assigned.savings - p.unclassified, "identity " + label)
}

;(async function () {
  try {
    // --- money maths
    eq(splitByWeights(300000, [50, 10, 15, 15, 10]), [150000, 30000, 45000, 45000, 30000], "balanced split of 3000")
    eq(splitByWeights(10001, [1, 1, 1]).reduce(function (a, b) { return a + b }, 0), 10001, "split always reconciles")
    eq(toMinor("1,234.56"), 123456, "toMinor"); eq(fmt(123456), "1,234.56", "fmt"); eq(toMinor(0.1 + 0.2), 30, "no float drift")

    // --- accounts
    var wio = await saveAccount({ name: "Wio Main", type: "bank", match: "wio,1234", opening: 500000 })
    var mash = await saveAccount({ name: "Mashreq", type: "bank", match: "mashreq,neo", opening: 100000 })
    var cashS = await saveAccount({ name: "Cash Savings", type: "cash", purpose: "save", opening: 200000 })
    var pp = await saveAccount({ name: "PayPal", type: "wallet", currency: "USD", match: "paypal", opening: 10000 })
    var o = await overview()
    eq(o.liquid, 500000 + 100000 + 200000 + 36725, "liquid incl. USD at manual rate")
    await identity("after openings")

    // --- goal + emergency spend straight from Cash Savings
    var goal = await saveGoal({ name: "Emergency fund", target: 500000, account_id: cashS, emergency: 1 })
    await goalMove(goal, 200000)
    eq((await goals())[0].saved, 200000, "goal reserved")
    eq((await pillarState()).assigned.savings, 200000, "reserving auto-assigns to savings")
    var med = await saveTxn({ kind: "expense", account_id: cashS, amount: 35000, merchant: "Clinic", goal_id: goal, splits: [{ amount: 35000, category_id: "c_health_medical", cls: "need" }] })
    eq(await bal(cashS), 165000, "cash savings 2000 -> 1650")
    eq((await goals())[0].saved, 165000, "goal follows")
    o = await overview()
    eq(o.liquid, 500000 + 100000 + 165000 + 36725, "only one loss of 350")
    var ps = await pillarState()
    eq([ps.assigned.savings, ps.assigned.needs, ps.used.needs, ps.left.needs], [165000, 35000, 35000, 0], "savings plan money followed the expense")
    await identity("after savings spend")

    // --- income + allocation (plan only; no balances move)
    var inc = await saveTxn({ kind: "income", account_id: wio, amount: 300000, merchant: "Client A" })
    await setStrategy("balanced")
    var sug = await suggestAllocation(300000, "fixed")
    eq(sug.amounts, { needs: 150000, wants: 30000, savings: 45000, debt: 45000, invest: 30000 }, "balanced suggestion")
    var before = (await pillarState()).toAssign
    await allocate(sug.amounts, inc)
    eq(await bal(wio), 800000, "allocation does not move money")
    eq((await pillarState()).toAssign, before - 300000, "to-assign drops by allocated")
    eq(await incomeAllocated(inc), 300000, "income fully allocated")
    await throws(function () { return saveStrategy({ name: "Bad", needs: 50, wants: 50, savings: 10, debt: 0, invest: 0 }) }, "strategy must total 100")
    await movePillar("invest", "needs", 10000)
    ps = await pillarState()
    eq([ps.assigned.invest, ps.assigned.needs], [20000, 195000], "reallocate between pillars")
    await identity("after allocation")

    // --- split transaction + validation
    var car = await saveTxn({ kind: "expense", account_id: wio, amount: 6500, merchant: "Carrefour", splits: [
      { amount: 1000, category_id: "c_food_groceries", cls: "need", item: "Apples" }, { amount: 3000, category_id: "c_household_cleaning", cls: "need", item: "Washing powder" },
      { amount: 1500, category_id: "c_food_snacks", cls: "want", item: "Ice cream" }, { amount: 1000, category_id: "c_food_snacks", cls: "want", item: "Chocolate" }] })
    eq(await bal(wio), 793500, "one payment of 65 deducted once")
    var pf = await periodFlow(0, Date.now() + 1000)
    eq([pf.needs, pf.wants], [35000 + 4000, 2500], "40 need + 25 want")
    await throws(function () { return saveTxn({ kind: "expense", account_id: wio, amount: 6500, splits: [{ amount: 1000, cls: "need" }] }) }, "splits must reconcile")

    // --- transfer with fee: total money only drops by the fee
    var liq0 = (await overview()).liquid
    await saveTxn({ kind: "transfer", account_id: wio, to_account_id: cashS, amount: 100000, fee: 500 })
    eq([await bal(wio), await bal(cashS)], [793500 - 100000 - 500, 265000], "transfer legs")
    eq((await overview()).liquid, liq0 - 500, "transfer is not spending")
    eq((await periodFlow(0, Date.now() + 1000)).income, 300000, "transfer is not income")
    // cross-currency transfer keeps AED book value
    await saveTxn({ kind: "transfer", account_id: pp, to_account_id: wio, amount: 10000, to_amount: 36000 })
    eq([await bal(pp), await bal(wio)], [0, 693000 + 36000], "USD -> AED transfer")
    await identity("after transfers")

    // --- edit funding account, amount; delete
    var e1 = await saveTxn({ kind: "expense", account_id: mash, amount: 10000, merchant: "Noon", splits: [{ amount: 10000, category_id: "c_shopping", cls: "want" }] })
    eq(await bal(mash), 90000, "expense on mashreq")
    var t = await getTxn(e1), s = specOf(t); s.account_id = wio
    await saveTxn(s)
    eq([await bal(mash), await bal(wio)], [100000, 719000], "funding account corrected")
    s.amount = 12000; s.splits = [{ amount: 12000, category_id: "c_shopping", cls: "want" }]
    await saveTxn(s)
    eq(await bal(wio), 717000, "amount corrected")
    await deleteTxn(e1)
    eq(await bal(wio), 729000, "deleted expense restored")
    eq((await all("SELECT COUNT(*) n FROM splits WHERE txn_id=?", [e1]))[0].n, 0, "splits removed with txn")
    await identity("after edits")

    // --- debts
    var tabby = await saveDebt({ name: "Tabby", balance: 600000, inst_amount: 150000, inst_left: 4, next_due: Date.now() + 5 * DAY })
    eq(await bal(wio), 729000, "registering a debt moves no money")
    o = await overview(); eq(o.debt, 600000, "debt outstanding")
    var dp = await saveTxn({ kind: "debt_payment", account_id: wio, amount: 45000, debt_id: tabby, extra: 2000 })
    var d = (await debtList())[0]
    eq([d.balance, d.inst_left, await bal(wio)], [600000 - 45000 + 2000, 3, 684000], "repayment with 20 fee")
    ps = await pillarState(); eq(ps.left.debt, 0, "repayment fulfils the 450 debt allocation")
    var friend = await saveDebt({ name: "Loan from Sam", balance: 0 })
    await saveTxn({ kind: "loan_in", account_id: wio, amount: 100000, debt_id: friend, merchant: "Sam" })
    eq((await periodFlow(0, Date.now() + 1000)).income, 300000, "borrowed money is not income")
    eq((await overview()).debt, 557000 + 100000, "new loan raises liabilities")
    // paying debt straight from savings
    await saveTxn({ kind: "debt_payment", account_id: cashS, amount: 10000, debt_id: friend, goal_id: goal })
    eq((await goals())[0].saved, 155000, "debt paid from savings reduces the reserve")
    await identity("after debts")

    // --- investments
    var nw0 = (await overview()).netWorth
    var etf = await saveHolding({ name: "World ETF", type: "ETF" })
    await saveTxn({ kind: "invest_buy", account_id: wio, amount: 100000, holding_id: etf, units: 10 })
    o = await overview()
    eq([o.invest, o.netWorth], [100000, nw0], "buying converts cash into an asset")
    ok((await periodFlow(0, Date.now() + 1000)).spent < 60000, "investing is not consumer spending")
    await setValuation(etf, 120000)
    var liq1 = o.liquid; o = await overview()
    eq([o.netWorth, o.liquid], [nw0 + 20000, liq1], "gain raises net worth, not cash")
    await saveTxn({ kind: "invest_sell", account_id: wio, amount: 60000, holding_id: etf, units: 5 })
    var h = (await holdings())[0]
    eq([h.basis, h.value, h.realized, h.unrealized, h.units], [50000, 60000, 10000, 10000, 5], "partial sale: realised 100, unrealised 100")
    eq((await periodFlow(0, Date.now() + 1000)).income, 300000, "sale proceeds are not earned income")
    eq((await overview()).netWorth, nw0 + 20000, "no double counting after sale")
    await identity("after investments")

    // --- automatic capture
    eq(parseNotification("Your card ending 1234 was used for AED 45.50 at CARREFOUR CITY CENTRE on 12/11. Avl Bal AED 1,200.00").amount, 4550, "parse amount, not balance")
    eq(parseNotification("Purchase of AED 23.00 at STARBUCKS with card xx1234").merchant, "STARBUCKS", "parse merchant")
    eq(parseNotification("Transaction declined: AED 99 at NOON, insufficient funds").type, "declined", "declined")
    eq(parseNotification("Your OTP is 445566 for AED 45 at X. Do not share").type, "ignore", "otp ignored")
    eq(parseNotification("AED 3,000.00 has been credited to your account from ACME LLC").type, "income", "incoming")
    eq(parseNotification("Refund of USD 12.00 from AMAZON").currency, "USD", "currency")
    var w0 = await bal(wio)
    var c1 = await capture("Purchase of AED 23.00 at STARBUCKS with card xx1234", "Wio")
    eq(c1.state, "new", "captured"); eq(await bal(wio), w0 - 2300, "known payment hits the balance before categorising")
    eq(await inboxCount(), 1, "sits in inbox")
    var c2 = await capture("Purchase of AED 23.00 at STARBUCKS with card xx1234", "Wio")
    eq([c2.state, c2.id], ["duplicate", c1.id], "repeat automation is not a second payment")
    eq(await bal(wio), w0 - 2300, "duplicate not deducted")
    await categorize(c1.id, [{ amount: 2300, category_id: "c_food_coffee", cls: "want" }])
    eq([await bal(wio), await inboxCount()], [w0 - 2300, 0], "categorising does not deduct again")
    var again = await captureAgain(c1.id)
    eq(await bal(wio), w0 - 4600, "identical legitimate purchase can be added")
    eq((await suggest("STARBUCKS"))[0].category_id, "c_food_coffee", "merchant suggestion learned")
    var c3 = await capture("Transaction declined: AED 99 at NOON, insufficient funds", "Wio")
    eq([c3.state, await bal(wio)], ["declined", w0 - 4600], "declined records nothing")
    var c4 = await capture("You paid AED 80.00 to SOME SHOP", "UnknownBank")
    var t4 = await getTxn(c4.id)
    eq([t4.status, t4.account_id], ["pending", null], "unknown account stays pending")
    var liq2 = (await overview()).liquid
    await convert(c4.id, { account_id: mash, splits: [{ amount: 8000, category_id: "c_shopping", cls: "want" }] })
    eq((await overview()).liquid, liq2 - 8000, "confirming a pending payment posts it once")
    var c5 = await capture("AED 450.00 paid to TABBY from card 1234", "Wio")
    ok(await matchDebt((await getTxn(c5.id)).merchant), "repayment recognised as a known debt")
    await convert(c5.id, { kind: "debt_payment", debt_id: tabby })
    eq((await debtList()).find(function (x) { return x.id === tabby }).balance, 557000 - 45000, "captured payment converted to repayment")
    await setStatus(again, "void")
    eq(await bal(wio), w0 - 2300 - 45000, "voided entry no longer counts")
    await identity("after capture")

    // --- natural language + receipts
    var ne = await parseEntry("I spent 15 dirhams cash on coffee")
    eq([ne.amount, ne.category_id, ne.cls], [1500, "c_food_coffee", "want"], "sentence -> draft")
    eq((await parseEntry("I used 350 dirhams from my cash savings for a medical expense")).account_id, cashS, "sentence finds the account")
    var rc = parseReceipt("CARREFOUR\nAPPLE ROYAL GALA 10.00\nARIEL POWDER 2KG 30.00\nMAGNUM VANILLA 15.00\nCHOC BAR 10.00\nTOTAL 65.00\nCARD 65.00")
    eq([rc.items.length, rc.total, rc.mismatch], [4, 6500, 0], "receipt lines")
    await saveTxn({ kind: "expense", account_id: wio, amount: 1500, merchant: "Spinneys", splits: [{ amount: 1500, category_id: "c_food_snacks", cls: "want", item: "MAGNUM VANILLA" }] })
    var rec = await recognise([{ name: "MAGNUM VANILLA", amount: 1500 }, { name: "Magnum Vanilla 3pk", amount: 3000 }])
    eq([rec[0].cls, rec[0].known, rec[1].category_id], ["want", true, "c_food_snacks"], "product remembered, similar name matched")
    ok((await receiptMatches(6500, Date.now())).some(function (x) { return x.id === car }), "receipt matched to existing payment")

    // --- smart allocation, commitments, expected income
    await saveCommitment({ name: "Rent", amount: 400000, category_id: "c_rent", cls: "need", cadence: "monthly", next_due: Date.now() + 10 * DAY })
    var sm = await suggestAllocation(300000, "smart")
    eq(PILLARS.reduce(function (a, p) { return a + sm.amounts[p] }, 0), 300000, "smart allocation reconciles")
    ok(sm.amounts.needs > 150000 && sm.reasons.length > 0, "smart: unfunded rent pulls money into needs, with a reason")
    await saveExpected({ source: "Client B", amount: 200000 })
    var wb = await bal(wio)
    eq(await bal(wio), wb, "expected income is not money yet")
    await receiveExpected((await expectedIncome())[0], wio)
    eq([await bal(wio), (await expectedIncome()).length], [wb + 200000, 0], "expected -> received")
    var cm = (await commitments())[0]; var due0 = cm.next_due
    await payCommitment(cm, wio)
    ok((await commitments())[0].next_due > due0, "paid bill rolls forward only when paid")
    await reconcile(mash, 50000)
    eq(await bal(mash), 50000, "reconcile to real balance")
    await throws(function () { return deleteAccount(wio) }, "account with history cannot be deleted")
    await identity("final")

    // --- insights / report / backup
    var now = Date.now()
    ok((await insights(startOfMonth(now), now + 1000)).length > 0, "insights generated")
    var md = await reportMarkdown(startOfMonth(now), now + 1000, true)
    ok(md.indexOf("Tabby") < 0 && md.indexOf("Net worth") > 0, "private report hides lender names")
    ok((await exportCSV(0, now + 1000)).split("\n").length > 10, "csv")
    var snap = await overview()
    var bk = await backupJSON()
    await throws(function () { return restoreBackup(bk.slice(0, bk.length - 40)) }, "truncated backup rejected")
    await throws(function () { return restoreBackup(bk.replace('"amount":-2300', '"amount":-9900')) }, "tampered backup rejected")
    await saveTxn({ kind: "expense", account_id: wio, amount: 99900, merchant: "After backup" })
    await restoreBackup(bk)
    var after = await overview()
    eq([after.liquid, after.netWorth, after.debt], [snap.liquid, snap.netWorth, snap.debt], "restore brings back the exact position")
    await snapshot(); eq((await snapshots()).length, 1, "net worth snapshot")

    // --- capture v2: wording, own-account transfers, balance check, capture log
    eq(parseNotification("Your card ending 1234 was used for AED 120.00 at Special Offer Store. Avl bal AED 3,400.10").type, "unknown", "advert wording with a real payment is kept to confirm, not dropped")
    eq(parseNotification("Enjoy exclusive offers this weekend, up to AED 500 back").type, "ignore", "plain advert ignored")
    eq(parseNotification("Your payment of AED 350.00 to DEWA has been received. Thank you").type, "expense", "a bill I paid is not income")
    eq(parseNotification("Payment of AED 1,500.00 received towards your credit card ending 5678").type, "unknown", "ambiguous direction must be confirmed")
    eq(parseNotification("Your Tabby payment of AED 125.00 is due tomorrow").type, "ignore", "a reminder is not a payment")
    var fx = parseNotification("Purchase of USD 20.00 (AED 73.45) at OPENAI with card xx1234")
    eq([fx.amount, fx.currency, fx.alts[0].amount, fx.merchant], [2000, "USD", 7345, "OPENAI"], "both currencies read")
    eq(parseNotification("Thank you for using your Mashreq card ending 1234 for AED 89.00 at TALABAT on 13-Dec").type, "expense", "thank-you wording")
    var ar = parseNotification("تم خصم ٤٥٫٠٠ درهم من بطاقتك لدى كارفور")
    eq([ar.type, ar.amount, ar.merchant], ["expense", 4500, "كارفور"], "basic Arabic")
    var lu = parseNotification("Avl bal AED 3,400.10 after purchase at LULU for 60 AED")
    eq([lu.merchant, lu.amount, lu.balance.amount], ["LULU", 6000, 340010], "merchant, amount and stated balance")
    eq(parseNotification("Purchase at AL BALAD for AED 20.00").amount, 2000, "'bal' inside a name is not a balance")
    eq(parseNotification("ATM cash withdrawal of AED 1,000.00 from card ending 1234").merchant, "ATM withdrawal", "ATM")

    var wsav = await saveAccount({ name: "Wio Savings", type: "bank", purpose: "save" })
    var fl0 = await periodFlow(0, Date.now() + 1000), b0 = await bal(wio)
    var x1 = await capture("AED 2,000.00 has been transferred to your Wio Savings Space", "Wio")
    var tx1 = await getTxn(x1.id)
    eq([tx1.kind, tx1.to_account_id, await bal(wio), await bal(wsav)], ["transfer", wsav, b0 - 200000, 200000], "move between my accounts is a transfer")
    var x2 = await capture("AED 2,000.00 received in your Wio Savings from Wio Main", "Wio")
    eq([x2.state, x2.id, await bal(wsav)], ["paired", x1.id, 200000], "the other bank's message is not counted again")
    var x3 = await capture("AED 2,000.00 has been transferred to your Wio Savings Space today", "Wio")
    eq([x3.state, await bal(wsav)], ["new", 400000], "a second real transfer of the same amount still counts")
    var x4 = await capture("AED 2,000.00 received in your Wio Savings from Wio Main today", "Wio")
    eq([x4.state, x4.id, await bal(wsav)], ["paired", x3.id, 400000], "and pairs with its own other half")
    var fl1 = await periodFlow(0, Date.now() + 1000)
    eq([fl1.income, fl1.spent], [fl0.income, fl0.spent], "transfers are neither income nor spending")

    var a1 = await capture("ATM cash withdrawal of AED 300.00 from card ending 1234", "Wio")
    eq((await getTxn(a1.id)).kind, "expense", "ATM without a cash account stays a payment to review")
    await deleteTxn(a1.id)
    var cash = await saveAccount({ name: "Cash", type: "cash" })
    var a2 = await capture("ATM cash withdrawal of AED 300.00 from your card ending 1234", "Wio")
    eq([(await getTxn(a2.id)).kind, await bal(cash)], ["transfer", 30000], "ATM withdrawal moves money into Cash")

    var m0 = await bal(mash), w1 = await bal(wio)
    var h1 = await capture("AED 700.00 debited from your account", "Mashreq")
    var h2 = await capture("AED 700.00 credited to your account", "Wio")
    var peer = await transferPeer(await getTxn(h2.id))
    eq(peer && peer.id, h1.id, "two halves of a transfer are recognised")
    var mg = await mergeTransfer(h2.id, peer.id)
    eq([mg, (await getTxn(h1.id)).kind, await getTxn(h2.id), await bal(mash), await bal(wio)], [h1.id, "transfer", null, m0 - 70000, w1 + 70000], "merged into one transfer")
    eq((await periodFlow(0, Date.now() + 1000)).income, fl0.income, "merged transfer leaves no income behind")

    var f1 = await capture("Purchase of USD 20.00 (AED 73.45) at OPENAI with card xx1234", "Wio")
    var tf = await getTxn(f1.id)
    eq([tf.amount, tf.currency, tf.status], [-7345, "AED", "posted"], "foreign purchase uses the AED amount the bank charged")

    var wb = await bal(wio)
    await capture("Purchase of AED 10.00 at SHOP with card xx1234. Avl Bal AED " + ((wb - 1000 - 5000) / 100).toFixed(2), "Wio")
    var bc = await balanceChecks()
    eq([bc.length, bc[0].account.id, bc[0].diff], [1, wio, -5000], "bank balance differs from the ledger by 50")
    await reconcile(wio, bc[0].bank)
    eq((await balanceChecks()).length, 0, "reconciling clears the warning")
    await capture("Purchase of AED 5.00 at SHOP2 with card xx1234. Avl Bal AED " + ((bc[0].bank - 500) / 100).toFixed(2), "Wio")
    eq((await balanceChecks()).length, 0, "matching balance raises nothing")

    await capture("Your OTP is 445566 for AED 45 at X. Do not share", "Wio")
    await capture("", "", "keys: foo")
    var pr = await capture("Exclusive offer: AED 99.00 dinner at NOBU", "Wio")
    var log = await captureLog(5)
    eq([pr.state, log[0].state, log[1].state, log[1].info, log[2].text.indexOf("445566")], ["ignored", "ignored", "empty", "keys: foo", -1], "everything is logged; one-time codes are masked")
    var fid = await captureForce(log[0].id)
    var ft = await getTxn(fid)
    eq([ft.status, ft.amount, (await captureLog(1))[0].txn_id], ["pending", -9900, fid], "an ignored message can be recorded by hand, unconfirmed")
    eq((await captureStats()).n > 10, true, "capture stats")
    await identity("after capture v2")

    var old = JSON.parse(await backupJSON())
    delete old.tables.captures; delete old.counts.captures; old.schema = 1; old.checksum = hash(JSON.stringify(old.tables))
    old.tables.settings.forEach(function (r) { if (r.key === "schema") r.value = "1" }); old.checksum = hash(JSON.stringify(old.tables))
    await restoreBackup(JSON.stringify(old))
    eq([(await one("SELECT value FROM settings WHERE key='schema'")).value, (await captureLog(5)).length], [String(SCHEMA_VERSION), 0], "a backup from the previous version restores cleanly")
    await identity("after old-backup restore")

    // --- daily spend for the pacing chart
    var ds0 = startOfMonth(Date.now()), dsl = await dailySpend(ds0, startOfMonth(Date.now(), 1))
    eq(dsl.length, Math.round((startOfMonth(Date.now(), 1) - ds0) / DAY), "one entry per day of the month")
    eq(dsl.reduce(function (a, d) { return a + d.v }, 0), (await periodFlow(ds0, startOfMonth(Date.now(), 1))).spent, "daily spend adds up to the month's spending")

    // --- home-screen widget data
    var wd = await widgetData()
    eq([wd.safe, wd.week.length, wd.today], [(await overview()).spendable, 7, Math.max(0, Math.round((await dailySpend(startOfDay(Date.now()), startOfDay(Date.now()) + DAY))[0].v))], "widget: safe to spend, 7 days, today matches daily spend")
    ok(wd.monthFrac > 0 && wd.monthFrac < 1 && wd.perDay >= 0 && wd.perDay <= Math.max(0, wd.safe), "widget: month share and per-day amount in range")
    var ld = await one("SELECT merchant FROM txns WHERE status='posted' AND source<>'manual' ORDER BY ts DESC LIMIT 1", [])
    eq(wd.last ? wd.last.name : null, ld ? (ld.merchant || "Unknown") : null, "widget: last captured payment")
    var nb = (await upcoming(31))[0]
    eq(wd.bill ? wd.bill.name : null, nb ? nb.name : null, "widget: next bill")

    // --- real UAE bank message formats (wording copied, every number and name invented)
    var bot = await saveAccount({ name: "BOTIM Money", type: "wallet", match: "botim,payby", opening: 50000 })
    var pn = function (x) { return parseNotification(x) }
    eq(pn("Mashreq Debit Card ending 1111 was used for a transaction of AED 12.50 at SAMPLE GROCERY L.L. on Friday, 21 August 2026, 8:59 pm. Available balance: AED 197.14").merchant, "SAMPLE GROCERY", "mashreq card: shop name without L.L.")
    eq(pn("Mashreq Debit Card ending 1111 was used for a transaction of USD 20.00 at EXAMPLE* AI SUB on <DayDdMmYYYY><HH:MM am/pm>. Available balance: AED 3,300.10").currency, "USD", "mashreq card in USD")
    eq(pn("Request received for fund transfer of AED 300 (excl. applicable charges) with ref. no. MLC0000000000000. Contact +971 4 000 0000 if you haven't initiated this.").type, "expense", "mashreq fund transfer request is money going out")
    eq(pn("Dear Customer, your authorization code for cardless cash withdrawal with Transaction Reference number MBX000001, has been redeemed at Mashreq ATM SDU0000").type, "ignore", "cardless cash: no amount, ignored")
    eq(pn("Important reminder. Our systems in the UAE will be under maintenance from 2:15 to 10:30 am (UAE time) on Monday, 7 December 2026. During this period, transactions on your cards may not be available.").type, "ignore", "maintenance notice ignored")
    eq(pn("You have made a purchase of AED 20.50 on 27/10/2026 11:40 with your card ending 3333 at DUBAI TAXI             DUBAI. Available balance is AED 610.74").merchant, "DUBAI TAXI", "botim purchase: city removed")
    eq(pn("You have made a Pre-auth Purchase of USD 1.10 on 10/11/2026 04:23 with your card ending 3333 at EXAMPLE SINGAPORE. Available balance is AED 18.55").reason, "hold", "pre-auth hold not counted")
    eq(pn("A payment of USD 1.10 to Example with card ending XXX3333, needs your confirmation. Please log in to your BOTIM app to authorize").reason, "hold", "approval request not counted")
    eq(pn("Transaction of AED 16.99 declined due to insufficient funds at SAMPLE DEPT. DUBAI . Required: 16.99 AED, Available: 2.73 AED. Load your wallet in the APP.").type, "declined", "botim declined")
    var fr = pn("Your friend [+971-500000000] has transferred [AED 100.00] to your PayBy wallet. Check your balance on PayBy: https://example.com/launch")
    eq([fr.type, fr.amount, fr.merchant], ["income", 10000, "Friend +971-500000000"], "botim: money from a friend is income")
    eq(pn("Your local transfer of AED 150 to Sam Example from your account number 66XXXX4444 was processed.").type, "expense", "wio local transfer is money going out")
    eq(pn("Verification of your Wio Personal card ending with 5555 performed by Shopify was successful.").type, "ignore", "card verification ignored")
    // ATM at another bank from the wallet card -> moved to Cash
    var cashAcct = (await accounts(false)).find(function (a) { return a.type === "cash" && a.purpose === "spend" })
    var cb0 = await bal(cashAcct.id)
    await capture("You have withdrawn AED 60.00 on 13/12/2026 19:34 with your card ending 3333 at SAMPLE BANK DUBAI UAE. Available balance is AED 5.64", "botim money")
    eq([await bal(cashAcct.id) - cb0, await bal(bot)], [6000, 44000], "botim ATM withdrawal moves money to Cash")
    // a Mashreq card payment at BOTIM MONEY is a wallet top-up
    var mb0 = await bal(mash), bb0 = await bal(bot)
    await capture("Mashreq Debit Card ending 1111 was used for a transaction of AED 100.00 at BOTIM MONEY on Thursday, 20 August 2026, 10:32 pm. Available balance: AED 485.14", "Mashreq")
    eq([await bal(mash) - mb0, await bal(bot) - bb0], [-10000, 10000], "card payment to my own wallet is a top-up, not spending")
    // Wio transfer to myself + Mashreq deposit of the same amount = one transfer
    var wb0 = await bal(wio), mb1 = await bal(mash), sp0 = (await periodFlow(startOfMonth(Date.now()), Date.now() + DAY)).spent
    await capture("Your local transfer of AED 270 to Sam Example from your account number 66XXXX4444 was processed.", "WioPersonal")
    var dep = await capture("AED 270.00 has been deposited to your account no. XXXXXXXX2222. Login to Mobile or Online Banking for details.", "Mashreq")
    eq(dep.state, "paired", "deposit pairs with the transfer sent a moment ago")
    eq([await bal(wio) - wb0, await bal(mash) - mb1], [-27000, 27000], "transfer between my accounts moves the money")
    eq((await periodFlow(startOfMonth(Date.now()), Date.now() + DAY)).spent, sp0, "a transfer to myself is not spending")

    // --- Apple Pay (Wallet automation) + the bank's own text for the same purchase = one payment
    var mA = await bal(mash)
    var ap1 = await capture("Paid AED 33.00 at SAMPLE CAFE with Apple Pay", "Mashreq Debit")
    eq([ap1.state, await bal(mash) - mA], ["new", -3300], "Apple Pay purchase recorded on the right card")
    var sm1 = await capture("Mashreq Debit Card ending 1111 was used for a transaction of AED 33.00 at SAMPLE CAFE on Friday, 21 August 2026, 8:59 pm. Available balance: AED 197.14", "Mashreq")
    eq([sm1.state, sm1.id, await bal(mash) - mA], ["duplicate", ap1.id, -3300], "the bank's text for the same purchase is not counted again")
    var sm2 = await capture("Mashreq Debit Card ending 1111 was used for a transaction of AED 33.00 at SAMPLE CAFE L.L. on Friday, 21 August 2026, 9:20 pm. Available balance: AED 164.14", "Mashreq")
    eq([sm2.state, await bal(mash) - mA], ["new", -6600], "a second real purchase of the same amount still counts")
    eq(parseNotification("Paid 12.5 at SAMPLE SHOP with Apple Pay").amount, 1250, "bare number from Wallet read as AED")
    var ap2 = await capture("Paid AED 41.00 at SAMPLE STORE with Apple Pay", "Mashreq Debit")
    await capture("Insufficient funds: Your transaction of AED 41.00 at SAMPLE STORE on 11-DEC-2026 07:17 PM using card ending 1111 was declined.", "Mashreq")
    eq([(await getTxn(ap2.id)).status, await bal(mash) - mA], ["void", -6600], "a declined text cancels the Apple Pay entry")

    // --- performance with a large fictional history (inserted directly, then queried through the ledger)
    var big = ["BEGIN;"]
    for (var i = 0; i < 20000; i++) big.push("INSERT INTO txns(id,ts,kind,status,reviewed,account_id,amount,currency,rate,aed,merchant,source,created) VALUES('p" + i + "'," + (now - i * 3600000) + ",'expense','posted',1,'" + wio + "',-" + (500 + (i % 90) * 37) + ",'AED',1,-" + (500 + (i % 90) * 37) + ",'Shop " + (i % 40) + "','manual'," + now + ");INSERT INTO splits(id,txn_id,amount,category_id,cls) VALUES('ps" + i + "','p" + i + "'," + (500 + (i % 90) * 37) + ",'c_food_groceries','need');")
    big.push("COMMIT;"); sh(big.join("\n"))
    var t0 = Date.now(); await overview(); await listTxns({ limit: 50 }); await byCategory(startOfMonth(now), now)
    var ms = Date.now() - t0
    ok(ms < 3000, "20k transactions: dashboard + list + analytics in " + ms + "ms (includes ~25 process launches of the test harness)")
    console.log("perf: " + ms + "ms for overview+list+analytics over 20k txns")

    // --- start over: everything gone, defaults back, welcome screen next time
    var cats0 = (await all("SELECT COUNT(*) n FROM categories WHERE id LIKE 'c_%'", []))[0].n
    await eraseAll()
    eq((await all("SELECT COUNT(*) n FROM txns", []))[0].n, 0, "erase: no transactions left")
    eq((await all("SELECT COUNT(*) n FROM accounts", []))[0].n, 0, "erase: no accounts left")
    eq((await all("SELECT COUNT(*) n FROM captures", []))[0].n, 0, "erase: capture log emptied")
    ok((await all("SELECT COUNT(*) n FROM categories", []))[0].n > 0 && (await all("SELECT COUNT(*) n FROM strategies", []))[0].n > 0, "erase: default categories and strategies back")
    eq(await getSetting("onboarded", false), false, "erase: welcome screen shows again")
    eq(String(await getSetting("schema", 0)), String(SCHEMA_VERSION), "erase: schema number kept")
    console.log(failed ? "FAILED " + failed + " (passed " + passed + ")" : "ALL PASSED (" + passed + " checks)")
  } catch (e) { console.log("FAIL crashed: " + e + "\n" + (e.stack || "")) }
})()

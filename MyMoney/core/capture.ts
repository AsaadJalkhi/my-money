// @ts-nocheck
// Turning text (bank notifications, typed sentences, receipts) into ledger entries.
import { all, one, tx, step, ins, getSetting, setSetting } from "./db"
import { toMinor, norm, hash, fmt, uid, DAY } from "./money"
import { saveTxn, getTxn, specOf, deleteTxn, setStatus, accounts, categories, debtList } from "./ledger"

const CUR = { aed: "AED", dhs: "AED", dh: "AED", dirham: "AED", dirhams: "AED", "د.إ": "AED", "درهم": "AED", "دراهم": "AED", usd: "USD", $: "USD", dollars: "USD", dollar: "USD", eur: "EUR", "€": "EUR", gbp: "GBP", "£": "GBP", sar: "SAR" }
const AMT = /(aed|dhs?\.?|usd|eur|gbp|sar|د\.إ|درهم|\$|€|£)\s*(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)\s*(?:(aed|dhs?|dirhams?|usd|dollars?|eur|gbp|sar)\b|(درهم|دراهم|د\.إ))/gi

// What kind of message is it? Checked in this order. Add bank-specific wording here as real formats are seen
// (More → Setup → Captured messages shows every message exactly as it arrived).
const OTP = /\b(otp|one[- ]time|verification code|passcode|do not share|don'?t share|login attempt|logged in|statement is ready|e-?statement)\b|رمز التحقق|كلمة المرور/i
const DECLINED = /\b(declined|failed|unsuccessful|not successful|insufficient|rejected|could ?n[o']t be (completed|processed)|blocked)\b|مرفوض|رفض|فشل/i
const REMIND = /\b(is due|are due|due (on|by|in|tomorrow|today)|will be (debited|deducted|charged|collected)|upcoming (payment|installment)|payment reminder)\b/i
const REFUND = /\b(refund(ed)?|reversal|reversed|returned to your)\b|استرداد|استرجاع/i
const INCOME = /\b(credited|received|deposit(ed)?|salary|incoming|has been added|sent you|paid you|cash ?in)\b|\bhas transferred\b[\s\S]{0,40}?\bto your\b|إيداع|ايداع|راتب|استلام|استلمت/i
const EXPENSE = /\b(purchase|spent|debited|paid|payment|pos|used (for|at)|for using|charged|withdraw(n|al)|deducted|you sent|transfer(red)? to|sent to|bought)\b|\byour (?:local |international |own )?transfer of\b|خصم|شراء|سحب|دفع/i
const STRONG_IN = /\b(credited|received from|you(?:'ve| have)? received|salary|deposit(ed)?|sent you|paid you)\b|\bhas transferred\b[\s\S]{0,40}?\bto your\b/i
const PAY_TO = /\b(payment|paid|purchase|sent|transfer(red)?)\b[\s\S]{0,60}?\b(to|at)\b/i
const PROMO = /\b(offers?|% off|discount|cashback on|win|apply now|pre-?approved|eligible)\b/i
// Messages built by the Wallet "Transaction" automation: "Paid AED 25.50 at SHOP with Apple Pay"
const APPLE = /\bapple ?pay\b/i
const ATM = /\b(atm|cash withdrawal|cash wdl|you have withdrawn)\b/i
// Holds and approval requests: the real payment arrives in its own message, so these must not count.
const HOLD = /\bpre-?auth(ori[sz]ation|ori[sz]ed)?\b|\bneeds your (confirmation|approval)\b|\bto authori[sz]e\b/i
// The bank confirms a transfer I asked for ("Request received for fund transfer of AED 300"): money going out.
const OUT_REQ = /\brequest received for (?:a |your )?(?:fund |funds |local |international )?transfer\b/i
const PLACE = /\s+(dubai|abu dhabi|sharjah|ajman|al ain|ras al khaimah|fujairah|umm al quwain|uae|ae|are|singapore|usa|us|gbr|irl|nld)$/i
// "SAMPLE ZONE SUPERMAR    Dubai" -> "SAMPLE ZONE SUPERMAR"; "SHOP L.L." -> "SHOP"
function cleanMerchant(m) {
  if (!m) return m
  let x = m.replace(/\s+/g, " ").trim()
  for (let i = 0; i < 3; i++) x = x.replace(PLACE, "").replace(/\s+(l\.?\s?l\.?\s?c?\.?|llc|l)$/i, "").trim()
  return x || m.trim()
}
const MOVE = /\b(transfer(red)?|moved|sent|received)\b/i

function latin(s) { return s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".").replace(/٬/g, ",") }

export function parseNotification(text) {
  const t = latin(String(text || "")).replace(/\s+/g, " ").trim()
  const out = { type: "unknown", reason: null, amount: 0, currency: "AED", alts: [], balance: null, merchant: null, last4: null, atm: false, text: t }
  if (!t) { out.type = "ignore"; out.reason = "empty"; return out }
  if (OTP.test(t)) { out.type = "ignore"; out.reason = "otp" }
  else if (DECLINED.test(t)) out.type = "declined"
  else if (HOLD.test(t)) { out.type = "ignore"; out.reason = "hold" }
  else if (OUT_REQ.test(t)) { out.type = "expense"; out.move = true }
  else if (REMIND.test(t)) { out.type = "ignore"; out.reason = "reminder" }
  else if (REFUND.test(t)) out.type = "refund"
  else {
    const inc = INCOME.test(t), exp = EXPENSE.test(t)
    if (inc && exp) out.type = STRONG_IN.test(t) ? "income" : PAY_TO.test(t) ? "expense" : "unknown"
    else if (inc) out.type = "income"
    else if (exp) out.type = "expense"
    // advert wording: with no payment verb it is dropped; with one it is kept but must be confirmed by hand
    if (PROMO.test(t)) { if (out.type === "unknown") { out.type = "ignore"; out.reason = "promo" } else out.type = "unknown" }
  }
  out.atm = ATM.test(t)
  if (out.atm && out.type === "unknown") out.type = "expense"
  let m
  const found = []
  AMT.lastIndex = 0
  while ((m = AMT.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 28), m.index).toLowerCase()
    const cur = (m[1] || m[4] || m[5] || "aed").toLowerCase().replace(/\.$/, "")
    const a = { amount: toMinor(m[2] || m[3]), currency: CUR[cur] || "AED" }
    if (/\b(limit|remaining)\b[a-z. :]*$/.test(before)) continue
    if (/\b(bal|balance|avail|available|avl)\b[a-z. :]*$/.test(before) || /الرصيد[^0-9]*$/.test(before)) { if (!out.balance) out.balance = a; continue }
    if (a.amount > 0) found.push(a)
  }
  // Wallet's Apple Pay automation may hand over a bare number ("Paid 25.5 at SHOP with Apple Pay")
  if (!found.length && APPLE.test(t)) { const n = /\b(?:paid|pay)\s+[^\d]{0,4}(\d[\d,]*(?:\.\d{1,2})?)/i.exec(t); if (n) found.push({ amount: toMinor(n[1]), currency: "AED" }) }
  if (found.length) { out.amount = found[0].amount; out.currency = found[0].currency; out.alts = found.slice(1) }
  const stop = "(?=\\s+(?:on|with|using|via|card|ending|avl|available|bal|ref|dated?|at \\d|is|has|was|from|for)\\b|[.,;:(]|$)"
  const pick = (words) => { const r = new RegExp("\\b(?:" + words + ")\\s+([A-Za-z0-9&'*\\-][A-Za-z0-9&'*\\- ]{1,38}?)" + stop, "i").exec(t); return r ? r[1].trim() : null }
  out.merchant = out.type === "income" || out.type === "refund" ? pick("from|by") || pick("at|to") : pick("at|@") || pick("to") || pick("from")
  const friend = /\byour friend\s*\[?\s*([+\d][\d\- ]{5,})\]?/i.exec(t)
  if (friend) out.merchant = "Friend " + friend[1].trim()
  if (OUT_REQ.test(t)) out.merchant = "Transfer out"
  out.merchant = cleanMerchant(out.merchant)
  if (out.type === "expense" || out.type === "income") out.move = out.move || /\btransfer(red)?\b|\bdeposited\b/i.test(t)
  if (out.merchant && /^(your|the|my|a|an|card|account|acct|you)\b/i.test(out.merchant)) out.merchant = null
  if (!out.merchant) { const ar = /(?:لدى|عند)\s+([^\d.,،]{2,40}?)(?=\s+(?:بتاريخ|الرصيد|رصيد)|[.,،]|$)/.exec(t); if (ar) out.merchant = ar[1].trim() }
  if (out.atm && out.type === "expense") out.merchant = "ATM withdrawal"
  const c = /(?:ending|card|a\/c|account|acct)[^0-9]{0,12}(\d{4})\b|[x*]{2,}(\d{4})\b/i.exec(t)
  if (c) out.last4 = c[1] || c[2]
  if (!out.amount && out.type !== "ignore") { if (out.type !== "declined") { out.type = "ignore"; out.reason = "no amount" } }
  return out
}

function kind0(p) { return p.type === "income" ? "income" : p.type === "refund" ? "refund" : p.type === "unknown" ? "unknown" : "expense" }
function keysOf(a) { return String(a.match || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean) }
function matchAccount(accts, hay, last4) {
  const h = hay.toLowerCase()
  let best = null, score = 0
  for (const a of accts) {
    let s = 0
    for (const k of keysOf(a)) if (h.indexOf(k) >= 0 || k === last4) s += k === last4 ? 5 : 3
    const first = a.name.toLowerCase().split(" ")[0]
    if (first.length > 2 && h.indexOf(first) >= 0) s += 2
    if (a.name.indexOf(" ") > 0 && h.indexOf(a.name.toLowerCase()) >= 0) s += 4 // the full name is the strongest hint
    if (a.purpose === "spend") s += 0.5
    if (s > score) { score = s; best = a }
  }
  return score >= 2 ? best : null
}
// Another of my own accounts named in a piece of the message ("... to your Wio Savings").
function ownAccountIn(accts, except, part) {
  const h = " " + norm(part) + " "
  let best = null, hit = 0
  for (const a of accts) {
    if (a.id === except.id || a.currency !== except.currency) continue
    const n = norm(a.name)
    let s = n && h.indexOf(" " + n + " ") >= 0 ? n.length : 0
    for (const k of keysOf(a)) if (k.length >= 4 && h.indexOf(norm(k)) >= 0) s = Math.max(s, k.length)
    if (s > hit) { hit = s; best = a }
  }
  return best
}

/* Save a captured notification BEFORE any UI is shown. Returns { id, state } where state is
   'new' | 'duplicate' | 'paired' | 'declined' | 'ignored'. Certain payments post to the account immediately
   (uncategorised); anything uncertain stays 'pending' and touches no balance until confirmed.
   Every message, including ignored ones, is kept in the capture log so nothing disappears silently. */
export async function capture(text, app, meta) {
  const p = parseNotification(text)
  let r
  try { r = await captureCore(p, app) } catch (e) { await logCapture(p, app, "error", null, String(e && e.message ? e.message : e)); throw e }
  await logCapture(p, app, p.reason === "empty" ? "empty" : r.state, r.id, p.reason === "empty" ? meta : p.reason)
  return r
}
async function captureCore(p, app) {
  if (p.type === "ignore") return { state: "ignored", parsed: p }
  if (p.type === "declined") {
    // Wallet may report the tap before the bank declines it: the bank's "declined" text cancels that entry
    if (p.amount) {
      const ap = await one("SELECT id FROM txns WHERE source='notif' AND kind='expense' AND reviewed=0 AND status!='void' AND raw LIKE '%Apple Pay%' AND ABS(amount)=? AND created>? ORDER BY created DESC LIMIT 1", [p.amount, Date.now() - 30 * 60000])
      if (ap) { await setStatus(ap.id, "void"); return { state: "declined", id: ap.id, parsed: p } }
    }
    return { state: "declined", parsed: p }
  }
  const key = hash(norm(p.text) + "|" + norm(app))
  const dup = await one("SELECT id FROM txns WHERE dedupe=? AND created>? ORDER BY created DESC LIMIT 1", [key, Date.now() - 10 * 60000])
  if (dup) return { state: "duplicate", id: dup.id, parsed: p }
  const r = await place(p, app, key)
  return { state: r.state, id: r.id, parsed: p }
}
export async function captureSave(p, app, key) { return (await place(p, app, key)).id }
async function place(p, app, key) {
  const now = Date.now()
  const accts = await accounts(false)
  // "sent to X" / "received from X": the part after to/from names the other side, so it must not pick my account
  let head = p.text, tail = ""
  if (MOVE.test(p.text) && (p.type === "expense" || p.type === "income")) { const i = p.text.search(p.type === "expense" ? /\bto\b/i : /\bfrom\b/i); if (i > 0) { head = p.text.slice(0, i); tail = p.text.slice(i) } }
  // the shop name must not pick the account ("at BOTIM MONEY" paid from the Mashreq card)
  if (p.merchant && p.type === "expense") { const i = head.toLowerCase().indexOf(p.merchant.toLowerCase()); if (i >= 0) head = head.slice(0, i) + head.slice(i + p.merchant.length) }
  let acct = matchAccount(accts, (app || "") + " " + head, p.last4)
  if (!acct && tail) { acct = matchAccount(accts, (app || "") + " " + p.text, p.last4); tail = "" }
  let amount = p.amount, currency = p.currency, note = null
  if (acct && acct.currency !== currency) {
    // "USD 20.00 (AED 73.45)": use the amount that is in the account's own currency
    const alt = (p.alts || []).find((a) => a.currency === acct.currency)
    if (alt) { note = "Original amount " + fmt(amount) + " " + currency; amount = alt.amount; currency = alt.currency }
    else note = "Charged in " + currency + " — check the amount"
  }
  // One Apple Pay purchase arrives twice: from Wallet and from the bank's text. Count it once.
  if (kind0(p) === "expense" && amount) {
    const ap = APPLE.test(p.text) ? 1 : 0
    const twin = await one("SELECT id, account_id FROM txns t WHERE source='notif' AND kind='expense' AND status!='void' AND ABS(amount)=? AND created>? AND (account_id=? OR account_id IS NULL) AND (CASE WHEN raw LIKE '%Apple Pay%' THEN 1 ELSE 0 END)=? AND NOT EXISTS (SELECT 1 FROM captures c WHERE c.txn_id=t.id AND c.state='duplicate') ORDER BY created DESC LIMIT 1",
      [amount, now - 30 * 60000, acct ? acct.id : "", ap ? 0 : 1])
    if (twin && twin.account_id) { if (acct) await noteBankBalance(acct, p); return { id: twin.id, state: "duplicate" } }
    if (twin && acct) await setStatus(twin.id, "void") // the unplaced copy gives way to the one with a known account
  }
  const sure = acct && p.type !== "unknown" && acct.currency === currency
  const kind = p.type === "income" ? "income" : p.type === "refund" ? "refund" : "expense"
  const raw = (app ? "[" + app + "] " : "") + p.text
  if (sure && (kind === "expense" || kind === "income")) {
    // the other bank's message about a transfer that is already recorded: count it once
    const half = await one("SELECT t.id FROM txns t WHERE t.kind='transfer' AND t.group_id IS NULL AND t.status='posted' AND t.source='notif' AND t.created>? AND " +
      (kind === "expense" ? "t.account_id=? AND ABS(t.amount)=?" : "t.peer_id=? AND (SELECT ABS(x.amount) FROM txns x WHERE x.id=t.id||'_in')=?") +
      " AND NOT EXISTS (SELECT 1 FROM captures c WHERE c.txn_id=t.id AND (c.state='paired' OR c.type=?)) ORDER BY t.created DESC LIMIT 1", [now - 2 * DAY, acct.id, amount, p.type])
    if (half) { await noteBankBalance(acct, p); return { id: half.id, state: "paired" } }
    // money moving between my own accounts (or to cash from an ATM) is a transfer, never spending or income
    let other = null
    if (p.atm && kind === "expense") other = accts.find((a) => a.type === "cash" && a.purpose === "spend" && a.currency === acct.currency && a.id !== acct.id) || null
    else if (tail) other = ownAccountIn(accts, acct, tail)
    // a card payment "at BOTIM MONEY" when BOTIM Money is one of my accounts: a top-up, not spending
    if (!other && kind === "expense" && p.merchant) other = ownAccountIn(accts, acct, p.merchant)
    if (other) {
      const from = kind === "expense" ? acct : other, to = kind === "expense" ? other : acct
      const id = await saveTxn({ kind: "transfer", account_id: from.id, to_account_id: to.id, amount, ts: now, merchant: p.atm ? "ATM withdrawal" : null, status: "posted", reviewed: 1, source: "notif", raw, dedupe: key })
      await noteBankBalance(acct, p)
      return { id, state: "new" }
    }
  }
  const id = await saveTxn({ kind, account_id: acct ? acct.id : null, currency, amount, merchant: p.merchant, ts: now, status: sure ? "posted" : "pending", reviewed: 0, source: "notif", raw, dedupe: key, note })
  if (sure) await noteBankBalance(acct, p)
  // one bank says "transfer of 300 sent", another says "300 deposited": the same money moving between my accounts
  if (sure && p.move && (kind === "expense" || kind === "income")) {
    const peer = await one("SELECT id FROM txns WHERE source='notif' AND reviewed=0 AND status='posted' AND group_id IS NULL AND kind=? AND account_id!=? AND currency=? AND ABS(amount)=? AND created>? AND (raw LIKE '%transfer%' OR raw LIKE '%deposited%') ORDER BY created DESC LIMIT 1",
      [kind === "expense" ? "income" : "expense", acct.id, currency, amount, now - 2 * DAY])
    if (peer) return { id: await mergeTransfer(id, peer.id), state: "paired" }
  }
  return { id, state: "new" }
}
// "Add again": the same text really was a second, separate payment.
export async function captureAgain(id) {
  const t = await getTxn(id)
  if (!t) return null
  return saveTxn({ kind: t.kind, account_id: t.account_id, currency: t.currency, amount: Math.abs(t.amount), merchant: t.merchant, ts: Date.now(), status: t.status === "void" ? "pending" : t.status, reviewed: 0, source: "notif", raw: t.raw, dedupe: t.dedupe + "+" })
}

// ---------- capture log: every message the automation delivered, and what happened to it ----------
async function logCapture(p, app, state, txnId, info) {
  try {
    const text = p.reason === "otp" ? p.text.replace(/\d{4,}/g, "••••") : p.text // never keep a one-time code
    await tx([ins("captures", { id: "n_" + uid(), ts: Date.now(), app: app || null, text: text.slice(0, 600), state, type: p.type, txn_id: txnId || null, info: info ? String(info).slice(0, 300) : null }),
      step("DELETE FROM captures WHERE id NOT IN (SELECT id FROM captures ORDER BY ts DESC LIMIT 500)")])
  } catch (e) {}
}
export async function captureLog(limit) { return all("SELECT * FROM captures ORDER BY ts DESC LIMIT ?", [limit || 100]) }
export async function captureStats() {
  const r = await one("SELECT COUNT(*) n, MAX(ts) last, SUM(CASE WHEN state='empty' THEN 1 ELSE 0 END) empty FROM captures")
  return { n: r ? r.n || 0 : 0, last: r ? r.last || 0 : 0, empty: r ? r.empty || 0 : 0, latest: await one("SELECT * FROM captures ORDER BY ts DESC LIMIT 1") }
}
// An ignored message that really was a payment: record it as unconfirmed so I can check it.
export async function captureForce(logId) {
  const row = await one("SELECT * FROM captures WHERE id=?", [logId])
  if (!row) throw new Error("Message not found")
  if (row.txn_id) throw new Error("This message is already recorded.")
  const p = parseNotification(row.text)
  if (!p.amount) throw new Error("No amount was found in this message. Add it by hand with +.")
  p.type = "unknown"
  const r = await place(p, row.app, hash(norm(p.text) + "|" + norm(row.app)) + "!")
  await tx([step("UPDATE captures SET state='new', txn_id=?, info='recorded by hand' WHERE id=?", [r.id, logId])])
  return r.id
}

// ---------- bank balance check: when a message states the balance, compare it with the ledger ----------
async function noteBankBalance(acct, p) {
  try {
    if (!p.balance || p.balance.currency !== acct.currency) return
    const a = (await accounts(true)).find((x) => x.id === acct.id)
    await setSetting("bank_bal_" + acct.id, { bank: p.balance.amount, diff: p.balance.amount - a.bal, ts: Date.now() })
  } catch (e) {}
}
// Accounts where the bank's last stated balance differs from the ledger and nothing has changed since.
export async function balanceChecks() {
  const out = []
  for (const a of await accounts(false)) {
    const s = await getSetting("bank_bal_" + a.id, null)
    if (!s || !s.diff || (await getSetting("bank_bal_off_" + a.id, false))) continue
    const newer = await one("SELECT COUNT(*) n FROM txns WHERE account_id=? AND (created>? OR updated>?)", [a.id, s.ts, s.ts])
    if (newer && newer.n) continue
    out.push({ account: a, bank: s.bank, diff: s.diff, ts: s.ts })
  }
  return out
}

// ---------- two halves of one transfer captured as a payment and an income ----------
export async function transferPeer(t) {
  if (!t || t.source !== "notif" || t.reviewed || t.status !== "posted" || !t.account_id || (t.kind !== "expense" && t.kind !== "income")) return null
  return one("SELECT t.id, t.account_id, a.name account FROM txns t JOIN accounts a ON a.id=t.account_id WHERE t.source='notif' AND t.reviewed=0 AND t.status='posted' AND t.group_id IS NULL AND t.kind=? AND t.account_id!=? AND ABS(t.aed)=? AND ABS(t.created-?)<? ORDER BY ABS(t.created-?) LIMIT 1",
    [t.kind === "expense" ? "income" : "expense", t.account_id, Math.abs(t.aed), t.created, DAY, t.created])
}
export async function mergeTransfer(id, peerId) {
  const a = await getTxn(id), b = await getTxn(peerId)
  if (!a || !b) throw new Error("Transaction not found")
  const out = a.kind === "expense" ? a : b, inn = out === a ? b : a
  await saveTxn(Object.assign(specOf(out), { kind: "transfer", to_account_id: inn.account_id, to_amount: Math.abs(inn.amount), merchant: null, splits: [], reviewed: 1 }))
  await deleteTxn(inn.id)
  return out.id
}

// Quick choices for one payment: learned from this merchant first, then keywords, then favourites.
export async function suggest(merchant, limit) {
  const cats = await categories(false)
  const byId = {}
  for (const c of cats) byId[c.id] = c
  const out = [], seen = {}
  const push = (id, cls, why) => {
    const c = byId[id]
    if (!c) return
    const k = id + "|" + (cls || "")
    if (seen[k] || out.length >= (limit || 4)) return
    seen[k] = 1
    out.push({ category_id: id, name: c.name, icon: c.icon, cls: cls || c.cls || "need", why })
  }
  const m = norm(merchant)
  if (m) {
    for (const r of await all("SELECT * FROM merchant_cats WHERE merchant=? ORDER BY n DESC, last_ts DESC LIMIT 4", [m])) push(r.category_id, r.cls, "learned")
    for (const c of cats) if (c.keywords && c.keywords.split(" ").some((k) => k.length > 2 && m.indexOf(k) >= 0)) push(c.id, c.cls, "keyword")
    // a supermarket sells needs and wants: offer both sides
    if (out.length && out[0].category_id === "c_food_groceries") push("c_food_snacks", "want", "keyword"), push("c_household_supplies", "need", "keyword")
  }
  for (const r of await all("SELECT s.category_id, s.cls, COUNT(*) n FROM splits s JOIN txns t ON t.id=s.txn_id WHERE t.ts>? AND s.category_id IS NOT NULL GROUP BY s.category_id, s.cls ORDER BY n DESC LIMIT 6", [Date.now() - 60 * 86400000])) push(r.category_id, r.cls, "frequent")
  for (const id of ["c_food_groceries", "c_food_restaurants", "c_transport_taxi", "c_shopping", "c_bills"]) push(id, null, "default")
  return out
}
export async function matchDebt(merchant) {
  const m = norm(merchant)
  if (!m) return null
  for (const d of await debtList()) { const n = norm(d.name); if (n && d.balance > 0 && (m.indexOf(n) >= 0 || n.indexOf(m) >= 0)) return d }
  return null
}
// Change what an entry means (expense -> debt repayment, income -> refund ...) without duplicating it.
export async function convert(id, patch) {
  const t = await getTxn(id)
  if (!t) throw new Error("Transaction not found")
  const s = Object.assign(specOf(t), { reviewed: 1 }, patch)
  if (patch.kind && patch.kind !== "expense" && patch.kind !== "refund") s.splits = []
  if (s.status === "pending" && s.account_id) s.status = "posted"
  return saveTxn(s)
}

// "I spent 15 dirhams cash on coffee" -> a draft the form shows for confirmation.
export async function parseEntry(text) {
  const t = " " + String(text || "").toLowerCase() + " "
  const d = { kind: "expense", amount: 0, account_id: null, category_id: null, cls: null, merchant: null }
  const m = /([\d,]+(?:\.\d{1,2})?)/.exec(t)
  if (m) d.amount = toMinor(m[1])
  if (/\b(received|got paid|earned|income|salary|client paid|invoice paid)\b/.test(t)) d.kind = "income"
  else if (/\b(transferred|moved|transfer)\b/.test(t)) d.kind = "transfer"
  else if (/\b(repaid|paid off|repayment|installment)\b/.test(t)) d.kind = "debt_payment"
  const accts = await accounts(false)
  let score = 0
  for (const a of accts) {
    const words = a.name.toLowerCase().split(/\s+/)
    const hit = words.filter((w) => w.length > 2 && t.indexOf(" " + w) >= 0).length
    const s = hit / words.length + (hit === words.length ? 1 : 0)
    if (hit && s > score) { score = s; d.account_id = a.id }
  }
  const cats = await categories(false)
  let cs = 0
  for (const c of cats) {
    const names = [c.name.toLowerCase()].concat(c.keywords ? c.keywords.split(" ") : [])
    for (const n of names) if (n.length > 2 && t.indexOf(n.replace(/s$/, "")) >= 0) { const s = n.length + (c.parent_id ? 1 : 0); if (s > cs) { cs = s; d.category_id = c.id; d.cls = c.cls } }
  }
  const on = /\b(?:on|for|at)\s+(?:an?\s+|the\s+|my\s+)?([a-z0-9&' ]{2,30}?)(?=\s+(?:from|using|with|in|today|yesterday)\b|[.,]|\s*$)/.exec(t.trim())
  if (on) d.merchant = on[1].trim().replace(/\b\w/g, (x) => x.toUpperCase())
  if (/\byesterday\b/.test(t)) d.ts = Date.now() - 86400000
  return d
}

// ---------- receipts ----------
const SKIP = /\b(sub ?total|total|vat|tax|trn|cash|change|card|visa|master|tender|balance|rounding|amount due|paid|invoice|receipt|tel|phone|thank|qty|items?:)\b/i
export function parseReceipt(text) {
  const lines = String(text || "").split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
  const price = /(-?\d{1,5}[.,]\d{2})\s*[A-Za-z]?$/
  const items = []
  let total = 0, names = [], prices = []
  for (const l of lines) {
    const m = price.exec(l)
    const amt = m ? toMinor(m[1].replace(",", ".")) : 0
    if (/\btotal\b/i.test(l) && !/sub ?total/i.test(l) && m) { total = Math.max(total, amt); continue }
    if (SKIP.test(l)) continue
    const name = m ? l.slice(0, m.index).replace(/^\d+\s*[xX*]?\s*/, "").replace(/[\s.:x*@]+$/, "").trim() : l
    if (m && name.length >= 2 && /[a-zA-Z]/.test(name)) {
      if (amt < 0 && items.length) items[items.length - 1].amount += amt
      else if (amt > 0) items.push({ name, amount: amt })
    } else if (m && !name) prices.push(amt)
    else if (!m && /[a-zA-Z]{3}/.test(l) && l.length < 40) names.push(l)
  }
  // OCR sometimes reads the name column and the price column separately: pair them up in order
  if (items.length < 2 && prices.length >= 2 && names.length >= prices.length) {
    const ns = names.slice(names.length - prices.length)
    prices.forEach((p, i) => p > 0 && items.push({ name: ns[i], amount: p }))
  }
  const sum = items.reduce((a, i) => a + i.amount, 0)
  return { merchant: lines.length ? lines[0].slice(0, 40) : null, items, total: total || sum, sum, mismatch: total > 0 && total !== sum ? total - sum : 0 }
}
// Attach what I decided last time for each product (exact name first, then similar wording).
export async function recognise(items) {
  const prods = await all("SELECT * FROM products")
  const cats = await categories(false)
  for (const it of items) {
    const k = norm(it.name)
    let p = prods.find((x) => x.key === k)
    if (!p) {
      const tk = k.split(" ").filter((w) => w.length > 2 && !/^\d/.test(w))
      let best = 0
      for (const x of prods) {
        const xt = x.key.split(" ")
        const hit = tk.filter((w) => xt.indexOf(w) >= 0).length
        const s = tk.length ? hit / Math.max(tk.length, xt.length) : 0
        if (s > best && s >= 0.6) { best = s; p = x }
      }
    }
    if (p) { it.category_id = p.category_id; it.cls = p.cls; it.known = true }
    else {
      const c = cats.find((c) => c.keywords && c.keywords.split(" ").some((w) => w.length > 3 && k.indexOf(w) >= 0))
      if (c) { it.category_id = c.id; it.cls = c.cls }
    }
  }
  return items
}
// Find an already-recorded payment this receipt probably belongs to, so it enriches instead of deducting again.
export async function receiptMatches(total, ts) {
  return all("SELECT t.*, a.name account FROM txns t LEFT JOIN accounts a ON a.id=t.account_id WHERE t.kind='expense' AND t.status!='void' AND t.group_id IS NULL AND ABS(ABS(t.amount)-?)<=5 AND t.ts BETWEEN ? AND ? ORDER BY ABS(t.ts-?) LIMIT 5", [total, (ts || Date.now()) - 4 * 86400000, (ts || Date.now()) + 86400000, ts || Date.now()])
}

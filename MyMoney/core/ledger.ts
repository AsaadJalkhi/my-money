// @ts-nocheck
// The ledger: the only code that writes financial records. Balances are never stored — they are always
// summed from posted transactions, so every screen, report and snippet sees the same numbers.
import { all, one, tx, step, ins, getSetting, setSettingStep } from "./db"
import { uid, toAED, norm, splitByWeights, PILLARS, startOfMonth, addCadence, isoDate, DAY } from "./money"

const SIGN = { expense: -1, income: 1, refund: 1, transfer: -1, debt_payment: -1, loan_in: 1, invest_buy: -1, invest_sell: 1, dividend: 1 }
// Money entering the pool that can be given a purpose (earned or not). Refunds reduce spending instead.
const INFLOW = "('opening','income','loan_in','dividend','invest_sell','adjust')"

export async function rateOf(cur) {
  if (!cur || cur === "AED") return 1
  const r = await getSetting("rate_" + cur, null)
  return r && r.rate ? r.rate : 1
}

// ---------- accounts ----------
export async function saveAccount(a) {
  const id = a.id || "a_" + uid()
  const steps = []
  if (a.id) steps.push(step("UPDATE accounts SET name=?,type=?,currency=?,purpose=?,color=?,match=?,sort=? WHERE id=?", [a.name, a.type, a.currency || "AED", a.purpose || "spend", a.color || null, a.match || null, a.sort || 0, id]))
  else steps.push(ins("accounts", { id, name: a.name, type: a.type || "bank", currency: a.currency || "AED", purpose: a.purpose || "spend", color: a.color || null, match: a.match || null, sort: a.sort || 0, created: Date.now() }))
  await tx(steps)
  if (!a.id && a.opening) await saveTxn({ kind: "opening", account_id: id, amount: a.opening, ts: Date.now(), note: "Starting balance" })
  return id
}
export async function setArchived(id, flag) { return tx([step("UPDATE accounts SET archived=? WHERE id=?", [flag ? 1 : 0, id])]) }
// Deleting only works for accounts with no real history; otherwise archive (history is never destroyed silently).
export async function deleteAccount(id) {
  const n = await one("SELECT COUNT(*) n FROM txns WHERE account_id=? AND kind!='opening'", [id])
  if (n && n.n > 0) throw new Error("This account has transactions. Archive it instead so history stays intact.")
  return tx([step("DELETE FROM txns WHERE account_id=?", [id]), step("DELETE FROM accounts WHERE id=?", [id])])
}
export async function accounts(includeArchived) {
  const rows = await all(
    "SELECT a.*, COALESCE((SELECT SUM(amount) FROM txns t WHERE t.account_id=a.id AND t.status='posted'),0) bal FROM accounts a " +
    (includeArchived ? "" : "WHERE a.archived=0 ") + "ORDER BY a.archived, a.sort, a.created")
  for (const r of rows) { r.rate = await rateOf(r.currency); r.balAED = toAED(r.bal, r.rate) }
  return rows
}
// Make the app balance match reality without inventing income or spending.
export async function reconcile(accountId, actual) {
  const a = (await accounts(true)).find((x) => x.id === accountId)
  const diff = actual - a.bal
  if (diff === 0) return null
  return saveTxn({ kind: "adjust", account_id: accountId, amount: diff, ts: Date.now(), note: "Balance correction" })
}

// ---------- transactions ----------
function depCleanup(id) {
  return ["splits", "debt_events", "goal_moves", "allocs", "hold_events"].map((t) => step("DELETE FROM " + t + " WHERE txn_id=?", [id]))
    .concat([step("DELETE FROM splits WHERE txn_id IN (SELECT id FROM txns WHERE group_id=?)", [id]), step("DELETE FROM txns WHERE group_id=?", [id])])
}

/* spec: { id?, kind, account_id, amount (magnitude; signed only for opening/adjust), ts, merchant, note, status, reviewed, source, raw, dedupe,
   rate?, splits:[{amount,category_id,cls,item}], goal_id, debt_id, extra (interest/fee part), holding_id, units,
   to_account_id, to_amount, fee, receipt } */
export async function saveTxn(spec) {
  const now = Date.now()
  const existing = spec.id ? await one("SELECT * FROM txns WHERE id=?", [spec.id]) : null
  const id = spec.id || "t_" + uid()
  const kind = spec.kind
  const acct = spec.account_id ? await one("SELECT * FROM accounts WHERE id=?", [spec.account_id]) : null
  const status = spec.status || "posted"
  if (!acct && status === "posted") throw new Error("Choose an account")
  const cur = acct ? acct.currency : spec.currency || "AED"
  const rate = spec.rate || (await rateOf(cur))
  const mag = Math.abs(Math.round(spec.amount || 0))
  const signed = kind === "opening" || kind === "adjust" ? Math.round(spec.amount || 0) : (SIGN[kind] || 0) * mag
  if (SIGN[kind] === undefined && kind !== "opening" && kind !== "adjust") throw new Error("Unknown transaction type")
  if (mag === 0 && kind !== "opening") throw new Error("Enter an amount")
  const aed = toAED(signed, rate)
  const A = Math.abs(aed)
  const splits = (spec.splits || []).filter((s) => s.amount > 0)
  if (splits.length) {
    const sum = splits.reduce((a, s) => a + Math.round(s.amount), 0)
    if (sum !== mag) throw new Error("The split parts add up to " + sum / 100 + " but the payment is " + mag / 100)
  }
  const steps = existing ? depCleanup(id) : []
  const row = {
    id, ts: spec.ts || now, kind, status, reviewed: spec.reviewed === undefined ? 1 : spec.reviewed ? 1 : 0, account_id: spec.account_id || null,
    amount: signed, currency: cur, rate, aed, merchant: spec.merchant || null, note: spec.note || null, group_id: null, peer_id: spec.to_account_id || null,
    debt_id: spec.debt_id || null, goal_id: spec.goal_id || null, holding_id: spec.holding_id || null, units: spec.units || null, extra: spec.extra || spec.fee || null,
    receipt: spec.receipt || (existing ? existing.receipt : null), updated: now,
  }
  if (existing) {
    const k = Object.keys(row).filter((x) => x !== "id")
    steps.push(step("UPDATE txns SET " + k.map((x) => x + "=?").join(",") + " WHERE id=?", k.map((x) => row[x]).concat([id])))
  } else {
    steps.push(ins("txns", Object.assign(row, { source: spec.source || "manual", raw: spec.raw || null, dedupe: spec.dedupe || null, created: now })))
  }
  for (const s of splits) steps.push(ins("splits", { id: "s_" + uid(), txn_id: id, amount: Math.round(s.amount), category_id: s.category_id || null, cls: s.cls || null, item: s.item || null }))

  if (status === "posted") {
    const ts = row.ts
    if (kind === "transfer") {
      const to = await one("SELECT * FROM accounts WHERE id=?", [spec.to_account_id])
      if (!to) throw new Error("Choose where the money went")
      if (to.id === spec.account_id) throw new Error("Pick two different accounts")
      const toRate = await rateOf(to.currency)
      const toAmt = spec.to_amount ? Math.abs(Math.round(spec.to_amount)) : to.currency === cur ? mag : Math.round(A / toRate)
      // the incoming leg mirrors the outgoing AED value, so a transfer never changes total money
      steps.push(ins("txns", { id: id + "_in", ts, kind: "transfer", status, reviewed: 1, account_id: to.id, amount: toAmt, currency: to.currency, rate: toAmt ? A / toAmt : 1, aed: A, merchant: row.merchant, note: row.note, group_id: id, peer_id: spec.account_id, source: "manual", created: now, updated: now }))
      if (spec.fee > 0) {
        const fee = Math.round(spec.fee)
        steps.push(ins("txns", { id: id + "_fee", ts, kind: "expense", status, reviewed: 1, account_id: spec.account_id, amount: -fee, currency: cur, rate, aed: -toAED(fee, rate), merchant: "Transfer fee", group_id: id, source: "manual", created: now, updated: now }))
        steps.push(ins("splits", { id: "s_" + uid(), txn_id: id + "_fee", amount: fee, category_id: "c_fees", cls: "need", item: null }))
      }
    }
    if (kind === "debt_payment" && spec.debt_id) {
      const extra = Math.min(A, Math.max(0, Math.round(spec.extra || 0)))
      if (extra > 0) steps.push(ins("debt_events", { id: "e_" + uid(), debt_id: spec.debt_id, ts, kind: "interest", amount: extra, txn_id: id }))
      steps.push(ins("debt_events", { id: "e_" + uid(), debt_id: spec.debt_id, ts, kind: "payment", amount: -A, txn_id: id }))
      if (!existing) steps.push(step("UPDATE debts SET inst_left = CASE WHEN inst_left > 0 THEN inst_left - 1 ELSE inst_left END, next_due = CASE WHEN next_due IS NOT NULL AND inst_amount > 0 THEN next_due + 2629800000 ELSE next_due END WHERE id=?", [spec.debt_id]))
    }
    if (kind === "loan_in" && spec.debt_id) steps.push(ins("debt_events", { id: "e_" + uid(), debt_id: spec.debt_id, ts, kind: "borrow", amount: A, txn_id: id }))
    if ((kind === "invest_buy" || kind === "invest_sell" || kind === "dividend") && spec.holding_id)
      steps.push(ins("hold_events", { id: "e_" + uid(), holding_id: spec.holding_id, ts, kind: kind === "invest_buy" ? "buy" : kind === "invest_sell" ? "sell" : "dividend", amount: A, units: spec.units || null, txn_id: id }))
    if (spec.goal_id && (kind === "expense" || kind === "debt_payment" || kind === "invest_buy")) {
      // Spending a reserve: the reserve shrinks and its plan money follows the real purpose. One payment, one loss.
      steps.push(ins("goal_moves", { id: "g_" + uid(), goal_id: spec.goal_id, ts, amount: -A, txn_id: id, note: row.merchant || kind }))
      steps.push(ins("allocs", { id: "l_" + uid(), ts, pillar: "savings", amount: -A, txn_id: id, note: "Used savings" }))
      let parts = { needs: 0, wants: 0, debt: 0, invest: 0 }
      if (kind === "debt_payment") parts.debt = A
      else if (kind === "invest_buy") parts.invest = A
      else {
        const w = splits.reduce((a, s) => a + (s.cls === "want" ? s.amount : 0), 0)
        const sp = splitByWeights(A, [mag - w, w])
        parts.needs = sp[0]; parts.wants = sp[1]
      }
      for (const p in parts) if (parts[p]) steps.push(ins("allocs", { id: "l_" + uid(), ts, pillar: p, amount: parts[p], txn_id: id, note: "From savings" }))
    }
    // learn (suggestions only — never auto-classifies a merchant)
    if (kind === "expense" && row.reviewed) {
      const m = norm(row.merchant)
      for (const s of splits) {
        if (m && s.category_id) steps.push(step("INSERT INTO merchant_cats(merchant,category_id,cls,n,last_ts) VALUES(?,?,?,1,?) ON CONFLICT(merchant,category_id,cls) DO UPDATE SET n=n+1,last_ts=excluded.last_ts", [m, s.category_id, s.cls || "", now]))
        const k = norm(s.item)
        if (k && s.category_id) steps.push(step("INSERT INTO products(key,name,category_id,cls,n,last_price,last_ts) VALUES(?,?,?,?,1,?,?) ON CONFLICT(key) DO UPDATE SET category_id=excluded.category_id,cls=excluded.cls,n=n+1,last_price=excluded.last_price,last_ts=excluded.last_ts", [k, s.item, s.category_id, s.cls || null, Math.round(s.amount), now]))
      }
    }
  }
  await tx(steps)
  return id
}

export async function getTxn(id) {
  const t = await one("SELECT * FROM txns WHERE id=?", [id])
  if (!t) return null
  t.splits = await all("SELECT s.*, c.name cat FROM splits s LEFT JOIN categories c ON c.id=s.category_id WHERE s.txn_id=?", [id])
  if (t.kind === "transfer") { const p = await one("SELECT * FROM txns WHERE id=?", [id + "_in"]); if (p) { t.to_account_id = p.account_id; t.to_amount = p.amount } const f = await one("SELECT * FROM txns WHERE id=?", [id + "_fee"]); if (f) t.fee = -f.amount }
  return t
}
// Rebuild a saveTxn spec from a stored row (used by edit screens and by categorise).
export function specOf(t) {
  return { id: t.id, kind: t.kind, account_id: t.account_id, amount: t.kind === "opening" || t.kind === "adjust" ? t.amount : Math.abs(t.amount), ts: t.ts, merchant: t.merchant, note: t.note, status: t.status, reviewed: t.reviewed, rate: t.rate, splits: (t.splits || []).map((s) => ({ amount: s.amount, category_id: s.category_id, cls: s.cls, item: s.item })), goal_id: t.goal_id, debt_id: t.debt_id, extra: t.extra, holding_id: t.holding_id, units: t.units, to_account_id: t.to_account_id, to_amount: t.to_amount, fee: t.fee, receipt: t.receipt }
}
// Categorising never changes the amount or re-deducts anything: same row, new splits.
export async function categorize(id, splits, extra) {
  const t = await getTxn(id)
  if (!t) throw new Error("Transaction not found")
  const s = specOf(t)
  s.splits = splits
  s.reviewed = 1
  if (s.status === "pending" && t.account_id) s.status = "posted"
  return saveTxn(Object.assign(s, extra || {}))
}
export async function setStatus(id, status) {
  const t = await getTxn(id)
  const s = specOf(t)
  s.status = status
  if (status !== "posted") { s.goal_id = t.goal_id }
  return saveTxn(s)
}
export async function deleteTxn(id) {
  const steps = depCleanup(id)
  steps.push(step("DELETE FROM allocs WHERE income_id=?", [id]))
  steps.push(step("UPDATE expected SET txn_id=NULL WHERE txn_id=?", [id]))
  steps.push(step("DELETE FROM txns WHERE id=?", [id]))
  return tx(steps)
}

// q: { accountId, from, to, limit, offset, search, inbox, kinds }
export async function listTxns(q) {
  const o = q || {}
  const w = [], a = []
  if (o.accountId) { w.push("t.account_id=?"); a.push(o.accountId) } else w.push("t.group_id IS NULL")
  if (o.from) { w.push("t.ts>=?"); a.push(o.from) }
  if (o.to) { w.push("t.ts<?"); a.push(o.to) }
  if (o.inbox) w.push("(t.status='pending' OR (t.reviewed=0 AND t.status='posted'))")
  else if (!o.withVoid) w.push("t.status!='void'")
  if (o.kinds) w.push("t.kind IN (" + o.kinds.map((k) => "'" + k + "'").join(",") + ")")
  if (o.cls) { w.push("t.id IN (SELECT txn_id FROM splits WHERE cls=?)"); a.push(o.cls) }
  if (o.search) { w.push("(t.merchant LIKE ? OR t.note LIKE ?)"); a.push("%" + o.search + "%", "%" + o.search + "%") }
  const rows = await all("SELECT t.*, a.name account FROM txns t LEFT JOIN accounts a ON a.id=t.account_id WHERE " + w.join(" AND ") + " ORDER BY t.ts DESC, t.created DESC LIMIT ? OFFSET ?", a.concat([o.limit || 50, o.offset || 0]))
  if (rows.length) {
    const sp = await all("SELECT s.txn_id, s.amount, s.cls, s.item, s.category_id, c.name cat, c.icon icon FROM splits s LEFT JOIN categories c ON c.id=s.category_id WHERE s.txn_id IN (" + rows.map(() => "?").join(",") + ")", rows.map((r) => r.id))
    const by = {}
    for (const s of sp) (by[s.txn_id] = by[s.txn_id] || []).push(s)
    for (const r of rows) r.splits = by[r.id] || []
  }
  return rows
}
export async function inboxCount() { const r = await one("SELECT COUNT(*) n FROM txns WHERE group_id IS NULL AND (status='pending' OR (reviewed=0 AND status='posted'))"); return r ? r.n : 0 }

// ---------- categories ----------
export async function categories(includeArchived) { return all("SELECT * FROM categories " + (includeArchived ? "" : "WHERE archived=0 ") + "ORDER BY sort, name") }
export async function saveCategory(c) {
  if (c.id) return tx([step("UPDATE categories SET name=?,parent_id=?,cls=?,icon=?,keywords=?,archived=?,sort=? WHERE id=?", [c.name, c.parent_id || null, c.cls || null, c.icon || null, c.keywords || null, c.archived ? 1 : 0, c.sort || 0, c.id])])
  const id = "c_" + uid()
  await tx([ins("categories", { id, name: c.name, parent_id: c.parent_id || null, cls: c.cls || null, icon: c.icon || "circle.fill", keywords: c.keywords || null, sort: c.sort || 999 })])
  return id
}
// Used categories are archived (history keeps its labels); unused ones are removed.
export async function removeCategory(id) {
  const n = await one("SELECT COUNT(*) n FROM splits WHERE category_id=? OR category_id IN (SELECT id FROM categories WHERE parent_id=?)", [id, id])
  if (n && n.n > 0) return tx([step("UPDATE categories SET archived=1 WHERE id=? OR parent_id=?", [id, id])])
  return tx([step("DELETE FROM categories WHERE id=? OR parent_id=?", [id, id]), step("DELETE FROM budgets WHERE category_id=?", [id])])
}

// ---------- the five pillars ----------
export async function pillarState() {
  const assigned = { needs: 0, wants: 0, savings: 0, debt: 0, invest: 0 }
  for (const r of await all("SELECT pillar, SUM(amount) s FROM allocs GROUP BY pillar")) assigned[r.pillar] = r.s || 0
  const used = { needs: 0, wants: 0, savings: 0, debt: 0, invest: 0 }
  for (const r of await all("SELECT s.cls cls, SUM((CASE WHEN t.kind='refund' THEN -1 ELSE 1 END) * s.amount * t.rate) v FROM splits s JOIN txns t ON t.id=s.txn_id WHERE t.status='posted' AND t.kind IN ('expense','refund') GROUP BY s.cls")) {
    if (r.cls === "need") used.needs = Math.round(r.v || 0)
    if (r.cls === "want") used.wants = Math.round(r.v || 0)
  }
  const k = {}
  for (const r of await all("SELECT kind, SUM(aed) s FROM txns WHERE status='posted' GROUP BY kind")) k[r.kind] = r.s || 0
  const spendNet = -((k.expense || 0) + (k.refund || 0))
  used.debt = -(k.debt_payment || 0)
  used.invest = -(k.invest_buy || 0)
  const g = await one("SELECT COALESCE(SUM(amount),0) s FROM goal_moves")
  used.savings = g ? g.s : 0 // reserved inside goals
  const inflow = (k.opening || 0) + (k.income || 0) + (k.loan_in || 0) + (k.dividend || 0) + (k.invest_sell || 0) + (k.adjust || 0)
  const totalAssigned = PILLARS.reduce((a, p) => a + assigned[p], 0)
  const left = {}
  for (const p of PILLARS) left[p] = assigned[p] - used[p]
  const book = Object.keys(k).reduce((a, x) => a + k[x], 0)
  return { assigned, used, left, toAssign: inflow - totalAssigned, unclassified: spendNet - used.needs - used.wants, inflow, book, income: k.income || 0 }
}

// Give money a purpose. Nothing moves between real accounts here.
export async function allocate(amounts, incomeId, note) {
  const now = Date.now(), steps = []
  for (const p of PILLARS) if (amounts[p]) steps.push(ins("allocs", { id: "l_" + uid(), ts: now, pillar: p, amount: Math.round(amounts[p]), income_id: incomeId || null, note: note || null }))
  return tx(steps)
}
export async function movePillar(from, to, amount, note) {
  const now = Date.now(), steps = []
  if (from && from !== "none") steps.push(ins("allocs", { id: "l_" + uid(), ts: now, pillar: from, amount: -amount, note: note || "Reallocated" }))
  if (to && to !== "none") steps.push(ins("allocs", { id: "l_" + uid(), ts: now, pillar: to, amount: amount, note: note || "Reallocated" }))
  return tx(steps)
}
export async function allocHistory(limit) { return all("SELECT l.*, t.merchant source FROM allocs l LEFT JOIN txns t ON t.id=l.income_id ORDER BY l.ts DESC LIMIT ?", [limit || 60]) }
export async function pillarHistory(pillar, limit) { return all("SELECT l.*, t.merchant source FROM allocs l LEFT JOIN txns t ON t.id=l.income_id WHERE l.pillar=? ORDER BY l.ts DESC LIMIT ?", [pillar, limit || 40]) }
export async function incomeAllocated(incomeId) { const r = await one("SELECT COALESCE(SUM(amount),0) s FROM allocs WHERE income_id=?", [incomeId]); return r ? r.s : 0 }

export async function strategies() { return all("SELECT * FROM strategies ORDER BY sort, name") }
export async function activeStrategy() {
  const id = await getSetting("strategy", "debt_recovery")
  const s = await strategies()
  return s.find((x) => x.id === id) || s[0]
}
export async function saveStrategy(s) {
  const sum = PILLARS.reduce((a, p) => a + (Number(s[p]) || 0), 0)
  if (sum !== 100) throw new Error("Percentages add up to " + sum + "%. They need to total 100%.")
  if (s.id) return tx([step("UPDATE strategies SET name=?,needs=?,wants=?,savings=?,debt=?,invest=?,note=? WHERE id=?", [s.name, s.needs, s.wants, s.savings, s.debt, s.invest, s.note || null, s.id])])
  return tx([ins("strategies", { id: "st_" + uid(), name: s.name, needs: s.needs, wants: s.wants, savings: s.savings, debt: s.debt, invest: s.invest, note: s.note || null, sort: 99 })])
}
export async function setStrategy(id) { return tx([setSettingStep("strategy", id)]) }
export async function deleteStrategy(id) { return tx([step("DELETE FROM strategies WHERE id=?", [id])]) }

// Suggest how to divide new money. mode 'fixed' = strategy percentages; 'smart' = adjusted to the current situation.
export async function suggestAllocation(amount, mode, strategy) {
  const st = strategy || (await activeStrategy())
  const parts = splitByWeights(amount, PILLARS.map((p) => st[p] || 0))
  const out = {}
  PILLARS.forEach((p, i) => (out[p] = parts[i]))
  const reasons = []
  if (mode !== "smart") return { amounts: out, reasons: [st.name + " split: " + PILLARS.map((p) => st[p] + "%").join(" / ")], strategy: st }
  const ps = await pillarState()
  const horizon = Date.now() + 35 * DAY
  const cm = await one("SELECT COALESCE(SUM(amount),0) s FROM commitments WHERE active=1 AND cls='need' AND next_due IS NOT NULL AND next_due<?", [horizon])
  const bg = await one("SELECT COALESCE(SUM(b.amount),0) s FROM budgets b JOIN categories c ON c.id=b.category_id WHERE c.cls='need'")
  const required = (cm ? cm.s : 0) + (bg ? bg.s : 0)
  const debts = await debtList()
  const owed = debts.reduce((a, d) => a + Math.max(0, d.balance), 0)
  const dueSoon = debts.reduce((a, d) => a + (d.balance > 0 && d.inst_amount && d.next_due && d.next_due < horizon ? Math.min(d.inst_amount, d.balance) : 0), 0)
  const take = (from, n) => { const x = Math.max(0, Math.min(out[from], n)); out[from] -= x; return x }
  // 1. essentials
  if (required > 0) {
    const gap = Math.max(0, required - Math.max(0, ps.left.needs))
    if (gap < out.needs) {
      const keep = Math.max(gap, Math.round(out.needs / 2))
      const freed = out.needs - keep
      if (freed > 0) { out.needs = keep; out._free = freed; reasons.push("Essentials for the next month are " + (gap === 0 ? "already funded" : "mostly funded") + ", so " + freed / 100 + " AED is freed from Needs.") }
    } else if (gap > out.needs) {
      let need = gap - out.needs, got = 0
      for (const p of ["wants", "invest", "savings"]) { const x = take(p, need - got); got += x }
      out.needs += got
      if (got > 0) reasons.push("Upcoming essentials need about " + gap / 100 + " AED, so " + got / 100 + " AED moves into Needs.")
    }
  }
  // 2. debt
  let free = out._free || 0
  delete out._free
  if (owed <= 0 && out.debt > 0) { free += out.debt; out.debt = 0; reasons.push("No outstanding debt, so the Debt share is redirected.") }
  if (owed > 0) {
    const cap = Math.max(0, owed - Math.max(0, ps.left.debt))
    if (out.debt > cap) { free += out.debt - cap; out.debt = cap; reasons.push("Debt only needs " + cap / 100 + " AED more to be fully covered.") }
    const room = cap - out.debt
    const x = Math.min(free, room)
    if (x > 0) { out.debt += x; free -= x; reasons.push("Extra " + x / 100 + " AED goes to debt (" + owed / 100 + " AED still owed).") }
    const short = dueSoon - Math.max(0, ps.left.debt) - out.debt
    if (short > 0) { let got = 0; for (const p of ["wants", "invest"]) got += take(p, short - got); out.debt += got; if (got > 0) reasons.push("Installments due soon total " + dueSoon / 100 + " AED, so " + got / 100 + " AED is pulled into Debt.") }
  }
  // 3. safety cushion, then growth
  if (free > 0) {
    const em = await one("SELECT g.target, COALESCE((SELECT SUM(amount) FROM goal_moves m WHERE m.goal_id=g.id),0) have FROM goals g WHERE g.emergency=1 AND g.archived=0 LIMIT 1")
    const gapE = em ? Math.max(0, em.target - em.have - Math.max(0, ps.left.savings) - out.savings) : 0
    if (em && gapE > 0) { const x = Math.min(free, gapE); out.savings += x; free -= x; reasons.push(x / 100 + " AED goes to your emergency fund (" + gapE / 100 + " AED from its target).") }
    if (free > 0) { const p = st.invest > 0 ? "invest" : "savings"; out[p] += free; reasons.push("The remaining " + free / 100 + " AED goes to " + (p === "invest" ? "Investments" : "Savings") + ".") }
  }
  if (!reasons.length) reasons.push("Nothing unusual right now, so this follows your " + st.name + " percentages.")
  return { amounts: out, reasons, strategy: st }
}

// ---------- savings goals ----------
export async function goals(includeArchived) {
  return all("SELECT g.*, COALESCE((SELECT SUM(amount) FROM goal_moves m WHERE m.goal_id=g.id),0) saved, a.name account FROM goals g LEFT JOIN accounts a ON a.id=g.account_id " + (includeArchived ? "" : "WHERE g.archived=0 ") + "ORDER BY g.emergency DESC, g.created")
}
export async function saveGoal(g) {
  if (g.id) return tx([step("UPDATE goals SET name=?,target=?,account_id=?,emergency=?,archived=? WHERE id=?", [g.name, g.target || 0, g.account_id || null, g.emergency ? 1 : 0, g.archived ? 1 : 0, g.id])])
  const id = "g_" + uid()
  await tx([ins("goals", { id, name: g.name, target: g.target || 0, account_id: g.account_id || null, emergency: g.emergency ? 1 : 0, created: Date.now() })])
  return id
}
// Reserve (+) or release (-) money for a goal. The money stays in the same real account.
export async function goalMove(goalId, amount, note) {
  const now = Date.now()
  const steps = [ins("goal_moves", { id: "g_" + uid(), goal_id: goalId, ts: now, amount, note: note || (amount > 0 ? "Reserved" : "Released") })]
  if (amount > 0) {
    const ps = await pillarState()
    const short = amount - Math.max(0, ps.left.savings)
    if (short > 0) steps.push(ins("allocs", { id: "l_" + uid(), ts: now, pillar: "savings", amount: short, note: "Reserved for goal" }))
  }
  return tx(steps)
}
export async function goalHistory(goalId) { return all("SELECT * FROM goal_moves WHERE goal_id=? ORDER BY ts DESC LIMIT 100", [goalId]) }

// ---------- debts ----------
export async function debtList(includeClosed) {
  return all("SELECT d.*, COALESCE((SELECT SUM(amount) FROM debt_events e WHERE e.debt_id=d.id),0) balance, COALESCE((SELECT -SUM(amount) FROM debt_events e WHERE e.debt_id=d.id AND e.kind='payment'),0) paid FROM debts d " + (includeClosed ? "" : "WHERE d.closed=0 ") + "ORDER BY d.closed, d.next_due IS NULL, d.next_due, d.created")
}
// Registering an existing debt changes no account balance. Use borrow() when cash was actually received.
export async function saveDebt(d) {
  if (d.id) return tx([step("UPDATE debts SET name=?,kind=?,inst_amount=?,inst_left=?,next_due=?,apr=?,note=?,closed=? WHERE id=?", [d.name, d.kind || null, d.inst_amount || null, d.inst_left || null, d.next_due || null, d.apr || null, d.note || null, d.closed ? 1 : 0, d.id])])
  const id = "d_" + uid(), now = Date.now()
  // if only installments were entered, what is owed is amount x installments left
  if (!(d.balance > 0) && d.inst_amount > 0 && d.inst_left > 0) d.balance = d.inst_amount * d.inst_left
  const steps = [ins("debts", { id, name: d.name, kind: d.kind || null, original: d.original || d.balance || 0, inst_amount: d.inst_amount || null, inst_left: d.inst_left || null, next_due: d.next_due || null, apr: d.apr || null, note: d.note || null, created: now })]
  if (d.balance > 0) steps.push(ins("debt_events", { id: "e_" + uid(), debt_id: id, ts: now, kind: "open", amount: d.balance }))
  await tx(steps)
  return id
}
export async function debtAdjust(debtId, amount, kind, note) { return tx([ins("debt_events", { id: "e_" + uid(), debt_id: debtId, ts: Date.now(), kind: kind || "adjust", amount, note: note || null })]) }
export async function debtHistory(debtId) { return all("SELECT * FROM debt_events WHERE debt_id=? ORDER BY ts DESC LIMIT 200", [debtId]) }
export async function deleteDebt(id) {
  const n = await one("SELECT COUNT(*) n FROM debt_events WHERE debt_id=? AND txn_id IS NOT NULL", [id])
  if (n && n.n > 0) return tx([step("UPDATE debts SET closed=1 WHERE id=?", [id])])
  return tx([step("DELETE FROM debt_events WHERE debt_id=?", [id]), step("DELETE FROM debts WHERE id=?", [id])])
}

// ---------- investments ----------
export function holdingStats(events) {
  let basis = 0, units = 0, value = null, valueTs = null, realized = 0, contributed = 0, proceeds = 0, dividends = 0
  for (const e of events.slice().sort((a, b) => a.ts - b.ts)) {
    if (e.kind === "buy") { basis += e.amount; contributed += e.amount; units += e.units || 0; if (value !== null) value += e.amount }
    else if (e.kind === "sell") {
      const cur = value !== null ? value : basis
      const frac = units > 0 && e.units > 0 ? Math.min(1, e.units / units) : cur > 0 ? Math.min(1, e.amount / cur) : 1
      const cost = Math.round(basis * frac)
      realized += e.amount - cost; basis -= cost; proceeds += e.amount
      units = Math.max(0, units - (e.units || 0))
      if (value !== null) value = Math.round(value * (1 - frac))
    } else if (e.kind === "value") { value = e.amount; valueTs = e.ts }
    else if (e.kind === "dividend") dividends += e.amount
  }
  const current = value !== null ? value : basis
  return { basis, units, value: current, valueTs, valued: value !== null, unrealized: current - basis, realized, contributed, proceeds, dividends }
}
export async function holdings(includeClosed) {
  const hs = await all("SELECT * FROM holdings " + (includeClosed ? "" : "WHERE closed=0 ") + "ORDER BY created")
  if (!hs.length) return hs
  const ev = await all("SELECT * FROM hold_events ORDER BY ts")
  for (const h of hs) { h.events = ev.filter((e) => e.holding_id === h.id); Object.assign(h, holdingStats(h.events)) }
  return hs
}
export async function saveHolding(h) {
  if (h.id) return tx([step("UPDATE holdings SET name=?,type=?,note=?,closed=? WHERE id=?", [h.name, h.type || null, h.note || null, h.closed ? 1 : 0, h.id])])
  const id = "h_" + uid(), now = Date.now()
  const steps = [ins("holdings", { id, name: h.name, type: h.type || "Other", note: h.note || null, created: now })]
  // an investment I already own: recorded as cost basis without touching any account
  if (h.existing > 0) steps.push(ins("hold_events", { id: "e_" + uid(), holding_id: id, ts: now, kind: "buy", amount: h.existing, units: h.units || null, note: "Already owned" }))
  await tx(steps)
  return id
}
export async function setValuation(holdingId, value, ts) { return tx([ins("hold_events", { id: "e_" + uid(), holding_id: holdingId, ts: ts || Date.now(), kind: "value", amount: value })]) }
export async function deleteHolding(id) {
  const n = await one("SELECT COUNT(*) n FROM hold_events WHERE holding_id=? AND txn_id IS NOT NULL", [id])
  if (n && n.n > 0) return tx([step("UPDATE holdings SET closed=1 WHERE id=?", [id])])
  return tx([step("DELETE FROM hold_events WHERE holding_id=?", [id]), step("DELETE FROM holdings WHERE id=?", [id])])
}

// ---------- commitments, budgets, expected income ----------
export async function commitments() { return all("SELECT m.*, c.name cat FROM commitments m LEFT JOIN categories c ON c.id=m.category_id WHERE m.active=1 ORDER BY m.next_due IS NULL, m.next_due") }
export async function saveCommitment(c) {
  if (c.id) return tx([step("UPDATE commitments SET name=?,amount=?,category_id=?,cls=?,cadence=?,next_due=?,account_id=?,active=? WHERE id=?", [c.name, c.amount, c.category_id || null, c.cls || "need", c.cadence || "monthly", c.next_due || null, c.account_id || null, c.active === 0 ? 0 : 1, c.id])])
  return tx([ins("commitments", { id: "m_" + uid(), name: c.name, amount: c.amount, category_id: c.category_id || null, cls: c.cls || "need", cadence: c.cadence || "monthly", next_due: c.next_due || null, account_id: c.account_id || null })])
}
export async function deleteCommitment(id) { return tx([step("DELETE FROM commitments WHERE id=?", [id])]) }
// A bill is only ever recorded as paid when I say so.
export async function payCommitment(c, accountId, amount) {
  const id = await saveTxn({ kind: "expense", account_id: accountId, amount: amount || c.amount, merchant: c.name, ts: Date.now(), splits: [{ amount: amount || c.amount, category_id: c.category_id, cls: c.cls }] })
  if (c.cadence === "once") await tx([step("UPDATE commitments SET active=0 WHERE id=?", [c.id])])
  else await tx([step("UPDATE commitments SET next_due=? WHERE id=?", [addCadence(c.next_due || Date.now(), c.cadence), c.id])])
  return id
}
export async function budgets(from, to) {
  return all("SELECT b.category_id, b.amount, c.name, c.cls, c.icon, COALESCE((SELECT SUM(s.amount*t.rate) FROM splits s JOIN txns t ON t.id=s.txn_id WHERE t.status='posted' AND t.kind='expense' AND t.ts>=? AND t.ts<? AND (s.category_id=c.id OR s.category_id IN (SELECT id FROM categories WHERE parent_id=c.id))),0) spent FROM budgets b JOIN categories c ON c.id=b.category_id ORDER BY c.sort", [from, to])
}
export async function setBudget(categoryId, amount) {
  if (!amount) return tx([step("DELETE FROM budgets WHERE category_id=?", [categoryId])])
  return tx([step("INSERT INTO budgets(category_id,amount) VALUES(?,?) ON CONFLICT(category_id) DO UPDATE SET amount=excluded.amount", [categoryId, amount])])
}
export async function expectedIncome() { return all("SELECT * FROM expected WHERE txn_id IS NULL ORDER BY due IS NULL, due") }
export async function saveExpected(e) { return tx([ins("expected", { id: "x_" + uid(), source: e.source, amount: e.amount, currency: e.currency || "AED", due: e.due || null, account_id: e.account_id || null })]) }
export async function deleteExpected(id) { return tx([step("DELETE FROM expected WHERE id=?", [id])]) }
// Expected money only becomes real when it arrives.
export async function receiveExpected(e, accountId, amount) {
  const id = await saveTxn({ kind: "income", account_id: accountId, amount: amount || e.amount, merchant: e.source, ts: Date.now() })
  await tx([step("UPDATE expected SET txn_id=? WHERE id=?", [id, e.id])])
  return id
}

// ---------- the big picture ----------
export async function overview() {
  const accts = await accounts(false)
  const liquid = accts.reduce((a, x) => a + x.balAED, 0)
  const fx = accts.some((x) => x.currency !== "AED" && x.bal !== 0)
  const ps = await pillarState()
  const d = await one("SELECT COALESCE(SUM(amount),0) s FROM debt_events")
  const debt = Math.max(0, d ? d.s : 0)
  const hs = await holdings(false)
  const invest = hs.reduce((a, h) => a + h.value, 0)
  const reserved = ps.used.savings
  const protectedAmt = Math.max(ps.assigned.savings, reserved) + Math.max(0, ps.left.debt) + Math.max(0, ps.left.invest)
  return { accounts: accts, liquid, fx, pillars: ps, debt, invest, reserved, spendable: liquid - protectedAmt, protectedAmt, netWorth: liquid + invest - debt, inbox: await inboxCount() }
}
export async function periodFlow(from, to) {
  const k = {}
  for (const r of await all("SELECT kind, SUM(aed) s, COUNT(*) n FROM txns WHERE status='posted' AND ts>=? AND ts<? GROUP BY kind", [from, to])) k[r.kind] = r.s || 0
  const cls = { need: 0, want: 0 }
  for (const r of await all("SELECT s.cls cls, SUM((CASE WHEN t.kind='refund' THEN -1 ELSE 1 END)*s.amount*t.rate) v FROM splits s JOIN txns t ON t.id=s.txn_id WHERE t.status='posted' AND t.kind IN ('expense','refund') AND t.ts>=? AND t.ts<? GROUP BY s.cls", [from, to])) if (r.cls) cls[r.cls] = Math.round(r.v || 0)
  const spent = -((k.expense || 0) + (k.refund || 0))
  const al = {}
  for (const r of await all("SELECT pillar, SUM(amount) s FROM allocs WHERE ts>=? AND ts<? GROUP BY pillar", [from, to])) al[r.pillar] = r.s || 0
  const gm = await one("SELECT COALESCE(SUM(CASE WHEN amount>0 THEN amount ELSE 0 END),0) i, COALESCE(SUM(CASE WHEN amount<0 THEN -amount ELSE 0 END),0) o FROM goal_moves WHERE ts>=? AND ts<?", [from, to])
  return { income: k.income || 0, spent, needs: cls.need, wants: cls.want, unclassified: spent - cls.need - cls.want, debtPaid: -(k.debt_payment || 0), invested: -(k.invest_buy || 0), borrowed: k.loan_in || 0, allocated: al, savedIn: gm ? gm.i : 0, savedOut: gm ? gm.o : 0 }
}
export async function snapshot() {
  const o = await overview()
  await tx([step("INSERT INTO snapshots(day,liquid,reserved,invest,debt) VALUES(?,?,?,?,?) ON CONFLICT(day) DO UPDATE SET liquid=excluded.liquid,reserved=excluded.reserved,invest=excluded.invest,debt=excluded.debt", [isoDate(Date.now()), o.liquid, o.reserved, o.invest, o.debt])])
  return o
}
export async function snapshots(limit) { return (await all("SELECT * FROM snapshots ORDER BY day DESC LIMIT ?", [limit || 180])).reverse() }
export async function upcoming(days) {
  const horizon = Date.now() + (days || 30) * DAY
  const out = []
  for (const c of await commitments()) if (c.next_due && c.next_due < horizon) out.push({ type: "bill", id: c.id, name: c.name, amount: c.amount, due: c.next_due, ref: c })
  for (const d of await debtList()) if (d.balance > 0 && d.next_due && d.next_due < horizon) out.push({ type: "debt", id: d.id, name: d.name, amount: Math.min(d.inst_amount || d.balance, d.balance), due: d.next_due, ref: d })
  return out.sort((a, b) => a.due - b.due)
}
export { startOfMonth }

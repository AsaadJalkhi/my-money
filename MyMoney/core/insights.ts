// @ts-nocheck
// Analytics, plain-language insights, reports, exports, backup and restore. All local, all derived from the ledger.
import { all, one, tx, step, ins, TABLES, SCHEMA_VERSION } from "./db"
import { fmt, startOfMonth, startOfDay, monthName, isoDate, hash, PILLARS, PILLAR_NAME, DAY } from "./money"
import { overview, periodFlow, debtList, goals, holdings, activeStrategy, accounts, budgets, upcoming } from "./ledger"

const EXP = "FROM splits s JOIN txns t ON t.id=s.txn_id LEFT JOIN categories c ON c.id=s.category_id LEFT JOIN categories p ON p.id=c.parent_id WHERE t.status='posted' AND t.kind='expense' AND t.ts>=? AND t.ts<?"
const round = (rows) => rows.map((r) => Object.assign(r, { v: Math.round(r.v || 0) }))

export async function byCategory(from, to) { return round(await all("SELECT COALESCE(p.id,c.id,'none') id, COALESCE(p.name,c.name,'Uncategorised') name, COALESCE(p.icon,c.icon) icon, SUM(s.amount*t.rate) v, COUNT(DISTINCT t.id) n " + EXP + " GROUP BY 1 ORDER BY v DESC", [from, to])) }
export async function bySubcategory(from, to) { return round(await all("SELECT COALESCE(c.id,'none') id, COALESCE(c.name,'Uncategorised') name, p.name parent, SUM(s.amount*t.rate) v, COUNT(*) n " + EXP + " GROUP BY 1 ORDER BY v DESC", [from, to])) }
export async function byItem(from, to) { return round(await all("SELECT s.item name, c.name cat, s.cls cls, SUM(s.amount*t.rate) v, COUNT(*) n " + EXP + " AND s.item IS NOT NULL GROUP BY LOWER(s.item) ORDER BY v DESC LIMIT 30", [from, to])) }
export async function byMerchant(from, to) { return round(await all("SELECT COALESCE(merchant,'Unknown') name, SUM(-aed) v, COUNT(*) n FROM txns WHERE status='posted' AND kind='expense' AND ts>=? AND ts<? GROUP BY LOWER(merchant) ORDER BY v DESC LIMIT 20", [from, to])) }
export async function byAccount(from, to) { return round(await all("SELECT a.name name, SUM(-t.aed) v, COUNT(*) n FROM txns t JOIN accounts a ON a.id=t.account_id WHERE t.status='posted' AND t.kind='expense' AND t.ts>=? AND t.ts<? GROUP BY a.id ORDER BY v DESC", [from, to])) }
export async function monthly(n) {
  const out = []
  for (let i = (n || 6) - 1; i >= 0; i--) {
    const from = startOfMonth(Date.now(), -i), to = startOfMonth(Date.now(), -i + 1)
    const f = await periodFlow(from, to)
    out.push(Object.assign(f, { from, label: monthName(from).slice(0, 3) }))
  }
  return out
}

// Spending per local day from 'from' (a day start) up to 'to', refunds netted. Drives the pacing chart.
export async function dailySpend(from, to) {
  const days = []
  for (let t = startOfDay(from); t < to; t = startOfDay(t + DAY + 3600000)) days.push({ ts: t, v: 0 })
  const rows = await all("SELECT ts, -aed v FROM txns WHERE status='posted' AND kind IN ('expense','refund') AND ts>=? AND ts<?", [from, to])
  for (const r of rows) { const d = startOfDay(r.ts); const x = days.find((y) => y.ts === d); if (x) x.v += r.v }
  return days
}

// Everything the home-screen widget shows, as plain numbers (minor units). The widget can't open the database,
// so the app and the capture intent save this into shared Storage. Read-only: no snapshot is written.
export async function widgetData(now) {
  now = now || Date.now()
  const from = startOfMonth(now), next = startOfMonth(now, 1), today = startOfDay(now)
  const o = await overview(), flow = await periodFlow(from, next), bud = await budgets(from, next)
  const planned = (flow.allocated.needs || 0) + (flow.allocated.wants || 0) || bud.reduce((a, b) => a + b.amount, 0)
  const daysInMonth = Math.round((next - from) / DAY), dayIdx = new Date(now).getDate() - 1
  const daysLeft = Math.max(1, daysInMonth - dayIdx)
  const week = (await dailySpend(today - 6 * DAY, today + DAY)).slice(-7).map((d) => Math.max(0, Math.round(d.v)))
  const up = (await upcoming(31))[0] || null
  const last = await one("SELECT merchant, aed, kind, ts FROM txns WHERE status='posted' AND source<>'manual' ORDER BY ts DESC LIMIT 1", [])
  return {
    at: now, safe: o.spendable, perDay: o.spendable > 0 ? Math.floor(o.spendable / daysLeft) : 0,
    spent: flow.spent, planned, monthFrac: (dayIdx + 0.5) / daysInMonth,
    today: week[week.length - 1] || 0, week,
    bill: up ? { name: up.name, amount: up.amount, due: up.due } : null,
    last: last ? { name: last.merchant || "Unknown", aed: last.aed, ts: last.ts } : null,
  }
}

// Observations are facts and comparisons, never judgements — whether a purchase was worth it is my call.
export async function insights(from, to) {
  const len = to - from
  const cur = await periodFlow(from, to), prev = await periodFlow(from - len, from)
  const A = (m) => fmt(m, { round: true }) + " AED"
  const out = []
  if (cur.income > 0 || cur.spent > 0) {
    const pct = cur.income > 0 ? Math.round((cur.spent / cur.income) * 100) : null
    out.push({ tone: pct !== null && pct > 100 ? "warn" : "info", text: "You spent " + A(cur.spent) + (cur.income > 0 ? ", which is " + pct + "% of the " + A(cur.income) + " you actually received." : " and recorded no income in this period.") })
  }
  const c1 = await bySubcategory(from, to), c0 = await bySubcategory(from - len, from)
  const prevOf = (id) => { const x = c0.find((r) => r.id === id); return x ? x.v : 0 }
  for (const c of c1.slice(0, 12)) {
    const d = c.v - prevOf(c.id)
    if (prevOf(c.id) > 0 && d > 5000 && d / prevOf(c.id) > 0.25) out.push({ tone: "warn", text: c.name + ": " + A(c.v) + ", up " + A(d) + " from the previous period." })
    else if (prevOf(c.id) > 0 && -d > 5000 && -d / prevOf(c.id) > 0.25) out.push({ tone: "good", text: c.name + ": " + A(c.v) + ", down " + A(-d) + " from the previous period." })
  }
  const wants = c1.filter((c) => ["Coffee", "Delivery", "Snacks", "Restaurants"].indexOf(c.name) >= 0)
  const wsum = wants.reduce((a, c) => a + c.v, 0)
  if (wsum > 10000) out.push({ tone: "info", text: wants.map((c) => c.name + " " + A(c.v)).join(", ") + ". Cutting these by 25% would free about " + A(Math.round(wsum / 4)) + "." })
  const small = await one("SELECT COUNT(*) n, COALESCE(SUM(-aed),0) v FROM txns WHERE status='posted' AND kind='expense' AND -aed<2500 AND ts>=? AND ts<?", [from, to])
  if (small && small.n >= 8) out.push({ tone: "info", text: small.n + " purchases under 25 AED added up to " + A(small.v) + "." })
  if (cur.savedIn > 0 || cur.savedOut > 0) out.push({ tone: cur.savedIn >= cur.savedOut ? "good" : "warn", text: "You reserved " + A(cur.savedIn) + " for savings and took out " + A(cur.savedOut) + ". Net: " + A(cur.savedIn - cur.savedOut) + "." })
  if (cur.debtPaid > 0) out.push({ tone: "good", text: "You repaid " + A(cur.debtPaid) + " of debt." })
  if (cur.wants > 0 && cur.needs + cur.wants > 0) out.push({ tone: "info", text: "Wants were " + Math.round((cur.wants / (cur.needs + cur.wants)) * 100) + "% of classified spending (" + A(cur.wants) + " of " + A(cur.needs + cur.wants) + ")." })
  if (cur.unclassified > 0) out.push({ tone: "info", text: A(cur.unclassified) + " of spending is not classified as a need or want yet." })
  const subs = await one("SELECT COUNT(*) n, COALESCE(SUM(amount),0) v FROM commitments WHERE active=1 AND cls='want' AND cadence='monthly'")
  if (subs && subs.n > 0) out.push({ tone: "info", text: subs.n + " optional monthly subscriptions cost " + A(subs.v) + " a month (" + A(subs.v * 12) + " a year)." })
  const st = await activeStrategy()
  const totalAl = PILLARS.reduce((a, p) => a + (cur.allocated[p] || 0), 0)
  if (totalAl > 0) {
    const off = PILLARS.map((p) => ({ p, d: Math.round(((cur.allocated[p] || 0) / totalAl) * 100) - st[p] })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0]
    out.push({ tone: Math.abs(off.d) > 10 ? "warn" : "good", text: Math.abs(off.d) > 10 ? "Your allocations differ most from " + st.name + " on " + PILLAR_NAME[off.p] + " (" + (off.d > 0 ? "+" : "") + off.d + " points)." : "Your allocations are following the " + st.name + " strategy closely." })
  }
  return out
}

// ---------- AI-friendly report (Markdown). priv=true hides lender / merchant detail. ----------
export async function reportMarkdown(from, to, priv) {
  const o = await overview(), f = await periodFlow(from, to), st = await activeStrategy()
  const A = (m) => fmt(m) + " AED"
  const L = []
  L.push("# My Money report", "", "Period: " + isoDate(from) + " to " + isoDate(to - 1), "Generated: " + isoDate(Date.now()) + " (figures in AED; all values are confirmed ledger records unless marked estimate)", "")
  L.push("## Position now", "- Liquid money: " + A(o.liquid) + (o.fx ? " (includes foreign currency at a manually entered rate — estimate)" : ""), "- Reserved savings: " + A(o.reserved), "- Safe to spend: " + A(o.spendable), "- Outstanding debt: " + A(o.debt), "- Investments (latest manual valuation — estimate): " + A(o.invest), "- Net worth: " + A(o.netWorth), "")
  L.push("## Accounts")
  o.accounts.forEach((a, i) => L.push("- " + (priv ? "Account " + (i + 1) + " (" + a.type + ")" : a.name) + ": " + fmt(a.bal) + " " + a.currency))
  L.push("", "## This period", "- Income received: " + A(f.income), "- Spending: " + A(f.spent), "  - Needs: " + A(f.needs), "  - Wants: " + A(f.wants), "  - Unclassified: " + A(f.unclassified), "- Debt repaid: " + A(f.debtPaid), "- Borrowed: " + A(f.borrowed), "- Invested: " + A(f.invested), "- Savings reserved: " + A(f.savedIn) + ", released/used: " + A(f.savedOut), "")
  L.push("## Strategy: " + st.name, "| Pillar | Target % | Allocated this period | Used | Remaining (all time) |", "|---|---:|---:|---:|---:|")
  const usedP = { needs: f.needs, wants: f.wants, savings: f.savedIn - f.savedOut, debt: f.debtPaid, invest: f.invested }
  for (const p of PILLARS) L.push("| " + PILLAR_NAME[p] + " | " + st[p] + "% | " + fmt(f.allocated[p] || 0) + " | " + fmt(usedP[p]) + " | " + fmt(o.pillars.left[p]) + " |")
  L.push("", "Unassigned money: " + A(o.pillars.toAssign), "", "## Spending by category")
  for (const c of await bySubcategory(from, to)) L.push("- " + (c.parent ? c.parent + " → " : "") + c.name + ": " + A(c.v) + " (" + c.n + ")")
  const items = await byItem(from, to)
  if (items.length) { L.push("", "## Items bought most"); items.slice(0, 15).forEach((i) => L.push("- " + i.name + " (" + (i.cls || "?") + "): " + A(i.v) + " ×" + i.n)) }
  if (!priv) { L.push("", "## Top merchants"); (await byMerchant(from, to)).slice(0, 10).forEach((m) => L.push("- " + m.name + ": " + A(m.v) + " (" + m.n + ")")) }
  const ds = await debtList()
  if (ds.length) { L.push("", "## Debts"); ds.forEach((d, i) => L.push("- " + (priv ? "Debt " + (i + 1) : d.name) + ": " + A(d.balance) + " outstanding of " + A(d.original) + (d.inst_amount ? ", installment " + A(d.inst_amount) : ""))) }
  const gs = await goals()
  if (gs.length) { L.push("", "## Savings goals"); gs.forEach((g) => L.push("- " + g.name + ": " + A(g.saved) + (g.target ? " of " + A(g.target) : ""))) }
  const hs = await holdings()
  if (hs.length) { L.push("", "## Investments"); hs.forEach((h) => L.push("- " + h.name + " (" + h.type + "): cost " + A(h.basis) + ", value " + A(h.value) + (h.valued ? " (valued " + isoDate(h.valueTs) + ")" : " (no valuation yet — shown at cost)") + ", unrealised " + A(h.unrealized) + ", realised " + A(h.realized))) }
  L.push("", "## Observations")
  for (const i of await insights(from, to)) L.push("- " + i.text)
  L.push("", "## Trend (last 6 months)", "| Month | Income | Spent | Needs | Wants | Debt repaid |", "|---|---:|---:|---:|---:|---:|")
  for (const m of await monthly(6)) L.push("| " + monthName(m.from) + " | " + fmt(m.income) + " | " + fmt(m.spent) + " | " + fmt(m.needs) + " | " + fmt(m.wants) + " | " + fmt(m.debtPaid) + " |")
  return L.join("\n")
}

export async function exportCSV(from, to) {
  const q = (s) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"'
  const rows = await all("SELECT t.ts, t.kind, t.status, a.name account, t.amount, t.currency, t.aed, t.merchant, t.note, s.amount split, c.name cat, s.cls, s.item FROM txns t LEFT JOIN accounts a ON a.id=t.account_id LEFT JOIN splits s ON s.txn_id=t.id LEFT JOIN categories c ON c.id=s.category_id WHERE t.ts>=? AND t.ts<? AND t.status!='void' ORDER BY t.ts", [from, to])
  const L = ["date,type,status,account,amount,currency,amount_aed,merchant,note,split_amount,category,need_or_want,item"]
  for (const r of rows) L.push([isoDate(r.ts), r.kind, r.status, q(r.account), r.amount / 100, r.currency, r.aed / 100, q(r.merchant), q(r.note), r.split == null ? "" : r.split / 100, q(r.cat), r.cls || "", q(r.item)].join(","))
  return L.join("\n")
}

// ---------- full backup / restore ----------
export async function backupJSON() {
  const tables = {}, counts = {}
  for (const t of TABLES) { tables[t] = await all("SELECT * FROM " + t); counts[t] = tables[t].length }
  const body = JSON.stringify(tables)
  return JSON.stringify({ app: "mymoney", schema: SCHEMA_VERSION, created: Date.now(), counts, checksum: hash(body), tables })
}
// Throws with a clear reason unless the file is a complete, untampered backup this version can read.
export function validateBackup(text) {
  let b
  try { b = JSON.parse(text) } catch (e) { throw new Error("This file is not readable JSON, so it can't be a My Money backup.") }
  if (!b || b.app !== "mymoney" || !b.tables) throw new Error("This is not a My Money backup file.")
  if (b.schema > SCHEMA_VERSION) throw new Error("This backup was made by a newer version of the app. Update the app first.")
  if (hash(JSON.stringify(b.tables)) !== b.checksum) throw new Error("The backup is damaged or incomplete (checksum mismatch). Nothing was changed.")
  for (const t of ["accounts", "txns", "categories", "settings"]) if (!Array.isArray(b.tables[t])) throw new Error("The backup is missing its " + t + " table. Nothing was changed.")
  for (const t in b.counts) if ((b.tables[t] || []).length !== b.counts[t]) throw new Error("The backup is incomplete (" + t + "). Nothing was changed.")
  return b
}
// Replaces everything in one atomic transaction: either the whole backup is restored or nothing changes.
export async function restoreBackup(text) {
  const b = validateBackup(text)
  const steps = []
  for (const t of TABLES) steps.push(step("DELETE FROM " + t))
  for (const t of TABLES) for (const row of b.tables[t] || []) steps.push(ins(t, row))
  // an older backup carries an older schema number; the tables themselves are already current
  steps.push(step("INSERT INTO settings(key,value) VALUES('schema',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [String(SCHEMA_VERSION)]))
  await tx(steps)
  return b.counts
}

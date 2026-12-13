// @ts-nocheck
// Exact money maths. Every amount in the ledger is an integer count of minor units (fils / cents).

export const PILLARS = ["needs", "wants", "savings", "debt", "invest"]
export const PILLAR_NAME = { needs: "Needs", wants: "Wants", savings: "Savings", debt: "Debt", invest: "Investments" }

export function toMinor(v) {
  if (typeof v === "number") return Math.round(v * 100)
  const s = String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")
  const n = parseFloat(s)
  return isFinite(n) ? Math.round(n * 100) : 0
}

export function fromMinor(m) { return m / 100 }

function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") }

// fmt(123456) -> "1,234.56" ; opts.cur adds a code ; opts.sign forces +/- ; opts.round drops decimals
export function fmt(minor, opts) {
  const o = opts || {}
  const neg = minor < 0
  let a = Math.abs(Math.round(minor))
  let s
  if (o.round) s = group(Math.round(a / 100))
  else s = group(Math.floor(a / 100)) + "." + String(a % 100).padStart(2, "0")
  const sign = neg ? "-" : o.sign ? "+" : ""
  return sign + s + (o.cur ? " " + o.cur : "")
}

// Compact headline number: 96k, 1.2M
export function fmtShort(minor) {
  const v = Math.abs(minor) / 100
  const sign = minor < 0 ? "-" : ""
  if (v >= 1e6) return sign + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "M"
  if (v >= 1e4) return sign + Math.round(v / 1e3) + "k"
  return sign + group(Math.round(v))
}

// Split an integer total by weights so the parts always sum exactly to the total (largest remainder).
export function splitByWeights(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0) return weights.map(() => 0)
  const sign = total < 0 ? -1 : 1
  const t = Math.abs(total)
  const raw = weights.map((w) => (t * w) / sum)
  const out = raw.map((r) => Math.floor(r))
  let left = t - out.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++
  return out.map((x) => x * sign)
}

// Convert minor units of a currency to AED minor units with a rate (AED per 1 unit).
export function toAED(minor, rate) { return Math.round(minor * (rate || 1)) }

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function hash(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

export function norm(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim()
}

// ---- dates (local time) ----
export function startOfMonth(ts, offset) {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth() + (offset || 0), 1).getTime()
}
export function startOfDay(ts) { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() }
export const DAY = 86400000
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export function monthName(ts) { const d = new Date(ts); return MON[d.getMonth()] + " " + d.getFullYear() }
export function dayLabel(ts) {
  const d = new Date(ts), t = startOfDay(Date.now()), x = startOfDay(ts)
  if (x === t) return "Today"
  if (x === t - DAY) return "Yesterday"
  return d.getDate() + " " + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "")
}
export function timeLabel(ts) { const d = new Date(ts); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") }
export function isoDate(ts) { const d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") }
export function addCadence(ts, cadence) {
  const d = new Date(ts)
  if (cadence === "weekly") return ts + 7 * DAY
  if (cadence === "yearly") return new Date(d.getFullYear() + 1, d.getMonth(), d.getDate()).getTime()
  return new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()).getTime()
}

// @ts-nocheck
// Storage: one SQLite file in the App Group container (device-local, never iCloud, shared by app + intents).
import { uid } from "./money"

export const DB_NAME = "mymoney.db"
let _db = null
let _ready = null

export function dbPath() { return FileManager.appGroupDocumentsDirectory + "/" + DB_NAME }
export function setDB(d) { _db = d; _ready = null } // tests / restore

export async function db() {
  if (!_db) _db = SQLite.open(dbPath(), { foreignKeysEnabled: false, journalMode: "wal", busyMode: 5 })
  if (!_ready) _ready = migrate(_db)
  try { await _ready } catch (e) { _ready = null; throw e }
  return _db
}

export async function all(sql, args) { return (await (await db()).fetchAll(sql, args || [])) || [] }
export async function one(sql, args) { const r = await all(sql, args); return r.length ? r[0] : null }
export async function run(sql, args) { return (await db()).execute(sql, args || []) }
// Atomic: every financial operation is a single list of steps committed together or not at all.
export async function tx(steps) { if (steps.length) return runTx(await db(), steps) }
export function step(sql, args) { return { sql, args: args || [] } }
export function ins(table, row) {
  const k = Object.keys(row)
  return step("INSERT INTO " + table + " (" + k.join(",") + ") VALUES (" + k.map(() => "?").join(",") + ")", k.map((x) => (row[x] === undefined ? null : row[x])))
}

// ---- schema. Append new arrays to MIGRATIONS; never edit a shipped one. ----
export const TABLES = ["accounts", "txns", "splits", "categories", "allocs", "strategies", "goals", "goal_moves", "debts", "debt_events",
  "holdings", "hold_events", "commitments", "budgets", "expected", "products", "merchant_cats", "snapshots", "captures", "settings"]

const MIGRATIONS = [
  [
    `CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'AED',
      purpose TEXT NOT NULL DEFAULT 'spend', color TEXT, match TEXT, archived INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, created INTEGER)`,
    // amount: signed minor units in the account currency = the effect on that account. aed: same, in AED minor units.
    `CREATE TABLE txns (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'posted',
      reviewed INTEGER NOT NULL DEFAULT 1, account_id TEXT, amount INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'AED',
      rate REAL NOT NULL DEFAULT 1, aed INTEGER NOT NULL, merchant TEXT, note TEXT, group_id TEXT, peer_id TEXT,
      debt_id TEXT, goal_id TEXT, holding_id TEXT, units REAL, extra INTEGER, source TEXT NOT NULL DEFAULT 'manual',
      raw TEXT, dedupe TEXT, receipt TEXT, created INTEGER, updated INTEGER,
      CHECK (status IN ('posted','pending','void')))`,
    `CREATE INDEX ix_txn_acct ON txns(account_id, status)`,
    `CREATE INDEX ix_txn_ts ON txns(ts)`,
    `CREATE INDEX ix_txn_kind ON txns(kind, ts)`,
    `CREATE INDEX ix_txn_dedupe ON txns(dedupe)`,
    `CREATE INDEX ix_txn_group ON txns(group_id)`,
    `CREATE TABLE splits (id TEXT PRIMARY KEY, txn_id TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount >= 0), category_id TEXT, cls TEXT, item TEXT)`,
    `CREATE INDEX ix_split_txn ON splits(txn_id)`,
    `CREATE INDEX ix_split_cat ON splits(category_id)`,
    `CREATE TABLE categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, parent_id TEXT, cls TEXT, icon TEXT, keywords TEXT, archived INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0)`,
    `CREATE TABLE allocs (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, pillar TEXT NOT NULL, amount INTEGER NOT NULL, income_id TEXT, txn_id TEXT, note TEXT)`,
    `CREATE INDEX ix_alloc_txn ON allocs(txn_id)`,
    `CREATE TABLE strategies (id TEXT PRIMARY KEY, name TEXT NOT NULL, needs INTEGER, wants INTEGER, savings INTEGER, debt INTEGER, invest INTEGER, note TEXT, sort INTEGER DEFAULT 0)`,
    `CREATE TABLE goals (id TEXT PRIMARY KEY, name TEXT NOT NULL, target INTEGER NOT NULL DEFAULT 0, account_id TEXT, emergency INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, created INTEGER)`,
    `CREATE TABLE goal_moves (id TEXT PRIMARY KEY, goal_id TEXT NOT NULL, ts INTEGER NOT NULL, amount INTEGER NOT NULL, txn_id TEXT, note TEXT)`,
    `CREATE INDEX ix_gm_goal ON goal_moves(goal_id)`,
    `CREATE INDEX ix_gm_txn ON goal_moves(txn_id)`,
    `CREATE TABLE debts (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT, currency TEXT NOT NULL DEFAULT 'AED', original INTEGER NOT NULL DEFAULT 0,
      inst_amount INTEGER, inst_left INTEGER, next_due INTEGER, apr REAL, note TEXT, closed INTEGER NOT NULL DEFAULT 0, created INTEGER)`,
    `CREATE TABLE debt_events (id TEXT PRIMARY KEY, debt_id TEXT NOT NULL, ts INTEGER NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, txn_id TEXT, note TEXT)`,
    `CREATE INDEX ix_de_debt ON debt_events(debt_id)`,
    `CREATE INDEX ix_de_txn ON debt_events(txn_id)`,
    `CREATE TABLE holdings (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT, note TEXT, closed INTEGER NOT NULL DEFAULT 0, created INTEGER)`,
    `CREATE TABLE hold_events (id TEXT PRIMARY KEY, holding_id TEXT NOT NULL, ts INTEGER NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, units REAL, txn_id TEXT, note TEXT)`,
    `CREATE INDEX ix_he_hold ON hold_events(holding_id, ts)`,
    `CREATE INDEX ix_he_txn ON hold_events(txn_id)`,
    `CREATE TABLE commitments (id TEXT PRIMARY KEY, name TEXT NOT NULL, amount INTEGER NOT NULL, category_id TEXT, cls TEXT, cadence TEXT NOT NULL DEFAULT 'monthly',
      next_due INTEGER, account_id TEXT, active INTEGER NOT NULL DEFAULT 1)`,
    `CREATE TABLE budgets (category_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)`,
    `CREATE TABLE expected (id TEXT PRIMARY KEY, source TEXT, amount INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'AED', due INTEGER, account_id TEXT, txn_id TEXT)`,
    `CREATE TABLE products (key TEXT PRIMARY KEY, name TEXT, category_id TEXT, cls TEXT, n INTEGER NOT NULL DEFAULT 0, last_price INTEGER, last_ts INTEGER)`,
    `CREATE TABLE merchant_cats (merchant TEXT NOT NULL, category_id TEXT NOT NULL, cls TEXT, n INTEGER NOT NULL DEFAULT 0, last_ts INTEGER, PRIMARY KEY (merchant, category_id, cls))`,
    `CREATE TABLE snapshots (day TEXT PRIMARY KEY, liquid INTEGER, reserved INTEGER, invest INTEGER, debt INTEGER)`,
    `CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`,
  ],
  [ // v2: capture log. state: new | duplicate | paired | ignored | declined | empty | error
    `CREATE TABLE IF NOT EXISTS captures (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, app TEXT, text TEXT, state TEXT NOT NULL, type TEXT, txn_id TEXT, info TEXT)`,
    `CREATE INDEX IF NOT EXISTS ix_cap_ts ON captures(ts)`,
    `CREATE INDEX IF NOT EXISTS ix_cap_txn ON captures(txn_id)`,
  ],
]
export const SCHEMA_VERSION = MIGRATIONS.length

// Runs a list of steps atomically, tolerating small differences in the host's transaction API.
async function runTx(d, steps) {
  try { return await d.transaction(steps, { kind: "immediate" }) }
  catch (e1) {
    try { return await d.transaction(steps) }
    catch (e2) { throw new Error("Database write failed: " + String(e2 && e2.message ? e2.message : e2)) }
  }
}
// Schema version lives in our own settings table (no PRAGMA needed).
export async function migrate(d) {
  let v = 0
  const has = await d.fetchAll("SELECT name FROM sqlite_master WHERE type='table' AND name='settings'", [])
  if (has && has.length) {
    const r = await d.fetchAll("SELECT value FROM settings WHERE key='schema'", [])
    v = r && r.length ? parseInt(r[0].value) || 1 : 1
  }
  if (v > 0 && v < MIGRATIONS.length) {
    // safety copy before changing an existing database
    try { FileManager.copyFileSync(dbPath(), dbPath().replace(/\.db$/, ".pre-v" + (v + 1) + "-" + Date.now() + ".db")) } catch (e) {}
  }
  for (; v < MIGRATIONS.length; v++) {
    const steps = MIGRATIONS[v].map((sql) => ({ sql: sql.replace(/\s+/g, " "), args: [] }))
    if (v === 0) seed().forEach((s) => steps.push(s))
    steps.push({ sql: "INSERT INTO settings(key,value) VALUES('schema',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", args: [String(v + 1)] })
    await runTx(d, steps)
  }
}

// Default categories + strategy templates. Everything here is editable afterwards.
export const DEFAULT_CATS = [
  ["Food", "fork.knife", null, [["Groceries", "need", "carrefour lulu spinneys supermarket grocery hypermarket union coop viva"], ["Restaurants", "want", "restaurant grill kitchen shawarma burger pizza"], ["Delivery", "want", "talabat deliveroo noon food careem food"], ["Coffee", "want", "coffee cafe starbucks latte espresso"], ["Snacks", "want", "snack chocolate ice cream candy"]]],
  ["Transport", "tram.fill", "need", [["Metro", "need", "metro nol rta"], ["Taxi", "need", "taxi careem uber hala"], ["Other transport", "need", "fuel petrol enoc adnoc parking salik"]]],
  ["Household", "house.fill", "need", [["Cleaning", "need", "cleaning detergent powder"], ["Supplies", "need", "household supplies"]]],
  ["Rent", "key.fill", "need", []],
  ["Bills", "bolt.fill", "need", [["Utilities", "need", "dewa sewa addc electricity water"], ["Phone & internet", "need", "du etisalat e& virgin mobile recharge"]]],
  ["Subscriptions", "repeat", "want", []],
  ["Shopping", "bag.fill", "want", [["Clothes", "want", "zara h&m namshi shein"], ["Online", "want", "amazon noon temu"]]],
  ["Work", "briefcase.fill", "need", []],
  ["Entertainment", "sparkles", "want", []],
  ["Personal care", "scissors", "need", []],
  ["Health", "cross.fill", "need", [["Pharmacy", "need", "pharmacy aster life boots"], ["Medical", "need", "clinic hospital medical dental"]]],
  ["Emergency", "exclamationmark.triangle.fill", "need", []],
  ["Fees", "percent", "need", []],
  ["Other", "circle.grid.2x2.fill", null, []],
]
export const DEFAULT_STRATEGIES = [
  ["debt_recovery", "Debt recovery", 50, 10, 15, 25, 0, "Essentials, a safety cushion, and clearing debt."],
  ["balanced", "Balanced", 50, 10, 15, 15, 10, "Pay debt, save and invest at the same time."],
  ["wealth", "Wealth building", 40, 15, 20, 0, 25, "Debts handled. Prioritise long-term growth."],
]

export function seed() {
  const s = []
  let sort = 0
  for (const [name, icon, cls, kids] of DEFAULT_CATS) {
    const id = "c_" + name.toLowerCase().replace(/[^a-z]+/g, "_")
    s.push(ins("categories", { id, name, parent_id: null, cls, icon, keywords: null, sort: sort++ }))
    for (const [kn, kc, kw] of kids) s.push(ins("categories", { id: id + "_" + kn.toLowerCase().replace(/[^a-z]+/g, "_"), name: kn, parent_id: id, cls: kc, icon, keywords: kw, sort: sort++ }))
  }
  DEFAULT_STRATEGIES.forEach((x, i) => s.push(ins("strategies", { id: x[0], name: x[1], needs: x[2], wants: x[3], savings: x[4], debt: x[5], invest: x[6], note: x[7], sort: i })))
  s.push(ins("settings", { key: "strategy", value: "debt_recovery" }))
  s.push(ins("settings", { key: "rate_USD", value: JSON.stringify({ rate: 3.6725, ts: 0 }) }))
  return s
}

export async function getSetting(key, def) {
  const r = await one("SELECT value FROM settings WHERE key=?", [key])
  if (!r) return def
  try { return JSON.parse(r.value) } catch (e) { return r.value }
}
export function setSettingStep(key, value) {
  return step("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [key, typeof value === "string" ? value : JSON.stringify(value)])
}
export async function setSetting(key, value) { return tx([setSettingStep(key, value)]) }
export { uid }

// Start over: empty every table and put back only the defaults (categories, strategies). Settings go too, so the
// app shows the welcome screen again. The caller makes a backup first.
export async function eraseAll() {
  const steps = TABLES.map((t) => step("DELETE FROM " + t))
  seed().forEach((s) => steps.push(s))
  steps.push(step("INSERT INTO settings(key,value) VALUES('schema',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [String(MIGRATIONS.length)]))
  await tx(steps)
}

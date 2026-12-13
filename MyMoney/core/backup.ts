// @ts-nocheck
// Automatic backups and bill reminders. Phone-only (uses Scripting's FileManager / Notification), so not part of the Mac tests.
// Every call is guarded: a failure here must never block the app or a payment capture.
import { getSetting, setSetting, one } from "./db"
import { backupJSON } from "./insights"
import { upcoming } from "./ledger"
import { isoDate, fmt, DAY } from "./money"

const KEEP = 14
const base = (p) => String(p).split("/").pop()
export function localBackupDir() { return FileManager.appGroupDocumentsDirectory + "/backups" }
// iCloud Drive → Scripting → MyMoney backups. null when iCloud is off for Scripting.
export function cloudBackupDir() { try { return FileManager.isiCloudEnabled ? FileManager.iCloudDocumentsDirectory + "/MyMoney backups" : null } catch (e) { return null } }
function ensure(dir) { if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true) }
function names(dir) { try { return FileManager.existsSync(dir) ? FileManager.readDirectorySync(dir).map(base) : [] } catch (e) { return [] } }
function writeDaily(dir, text) {
  ensure(dir)
  FileManager.writeAsStringSync(dir + "/auto-" + isoDate(Date.now()) + ".json", text)
  const old = names(dir).filter((n) => /^auto-.*\.json$/.test(n)).sort()
  for (const n of old.slice(0, Math.max(0, old.length - KEEP))) { try { FileManager.removeSync(dir + "/" + n) } catch (e) {} }
}

/* One backup file per day, the last 14 kept. Always written inside the app's own storage (protects against a bad
   edit or restore); also written to iCloud Drive when that is switched on (protects against losing the phone or
   deleting Scripting). Receipt photos are copied alongside the iCloud copy. Returns what was written, or null if not due. */
export async function autoBackup(force) {
  try {
    const now = Date.now()
    if (!force && now - (await getSetting("auto_backup", 0)) < 20 * 3600000) return null
    const text = await backupJSON()
    const out = { local: false, cloud: false, error: null }
    try { writeDaily(localBackupDir(), text); out.local = true } catch (e) { out.error = String(e) }
    if (await getSetting("icloud_backup", false)) {
      try {
        const dir = cloudBackupDir()
        if (!dir) throw new Error("iCloud Drive is not available to Scripting")
        writeDaily(dir, text)
        const src = FileManager.appGroupDocumentsDirectory + "/receipts"
        const have = names(dir + "/receipts")
        const todo = names(src).filter((n) => have.indexOf(n) < 0)
        if (todo.length) { ensure(dir + "/receipts"); for (const n of todo) { try { FileManager.copyFileSync(src + "/" + n, dir + "/receipts/" + n) } catch (e) {} } }
        out.cloud = true
      } catch (e) { out.error = String(e && e.message ? e.message : e) }
    }
    if (out.local || out.cloud) await setSetting("auto_backup", now)
    if (out.cloud) await setSetting("cloud_backup", now)
    await setSetting("backup_error", out.error || "")
    return out
  } catch (e) { return { local: false, cloud: false, error: String(e) } }
}
export async function backupStatus() {
  const n = await one("SELECT COUNT(*) n FROM txns")
  return { auto: await getSetting("auto_backup", 0), cloud: await getSetting("cloud_backup", 0), on: !!(await getSetting("icloud_backup", false)), available: !!cloudBackupDir(), error: await getSetting("backup_error", ""), manual: await getSetting("last_backup", 0), txns: n ? n.n : 0 }
}
// Newest first, from both places.
// A named copy kept outside the 14-day rotation (used before "Start over"). Returns the file path.
export async function keepCopy(label) {
  const text = await backupJSON()
  ensure(localBackupDir())
  const path = localBackupDir() + "/" + label + "-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".json"
  FileManager.writeAsStringSync(path, text)
  return path
}

export function listBackups() {
  const out = []
  const add = (dir, where) => { for (const n of names(dir)) if (/\.json$/.test(n)) out.push({ name: n, path: dir + "/" + n, where }) }
  add(localBackupDir(), "On this phone")
  const c = cloudBackupDir()
  if (c) add(c, "iCloud Drive")
  return out.sort((a, b) => (a.name < b.name ? 1 : a.name > b.name ? -1 : 0))
}

// ---------- reminders for bills and debt installments ----------
declare const Notification: any, CalendarNotificationTrigger: any, DateComponents: any
/* Rebuilds this script's scheduled reminders from what is due in the next 5 weeks: 18:00 the day before and
   09:00 on the day. Called whenever the app opens, so paid or edited bills never leave a stale reminder. */
export async function syncReminders() {
  try {
    await Notification.removeAllPendingsOfCurrentScript()
    if (!(await getSetting("reminders", true))) return 0
    const now = Date.now()
    let n = 0
    for (const u of (await upcoming(35)).slice(0, 24)) {
      const day = new Date(u.due)
      const at = (offsetDays, hour) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + offsetDays, hour, 0, 0)
      for (const [when, word] of [[at(-1, 18), "tomorrow"], [at(0, 9), "today"]]) {
        if (when.getTime() <= now) continue
        await Notification.schedule({
          title: u.name + " · " + fmt(u.amount) + " AED",
          body: (u.type === "debt" ? "Installment due " : "Due ") + word + ". Open My Money to mark it paid.",
          threadIdentifier: "mymoney-due",
          trigger: new CalendarNotificationTrigger({ dateMatching: DateComponents.fromDate(when), repeats: false }),
          tapAction: { type: "runScript", scriptName: Script.name },
        })
        n++
      }
    }
    return n
  } catch (e) { return -1 }
}

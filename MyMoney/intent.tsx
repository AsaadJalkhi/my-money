// Entry point for Shortcuts ("Show Snippet Intent"). Saves the captured payment FIRST, then shows the card.
import { Intent, Script, Widget } from "scripting"
import { PaymentSnippet } from "./app_intents"
import * as _c2 from "./core/insights"
const { widgetData } = _c2 as any
declare const Storage: any
import * as _c1 from "./core/capture"
const { capture } = _c1 as any
import * as _b1 from "./core/backup"
const { autoBackup } = _b1 as any

// Accepts: Parameters dictionary { text, app }, plain text, a JSON string, or "App | text".
function readInput(): { text: string; app: string; shape: string } {
  const r = read()
  // what Shortcuts actually handed over, kept in the capture log so a wrong automation can be diagnosed
  let shape = "nothing arrived"
  try {
    const sp: any = (Intent as any).shortcutParameter, tp: any = (Intent as any).textsParameter
    if (sp && sp.value != null) shape = "parameter (" + sp.type + ")" + (sp.value && typeof sp.value === "object" ? " keys: " + Object.keys(sp.value).join(", ") : "")
    else if (tp && tp.length) shape = "text input ×" + tp.length
    else if (Script.queryParameters && Object.keys(Script.queryParameters).length) shape = "url keys: " + Object.keys(Script.queryParameters).join(", ")
  } catch (e) {}
  return { text: r.text, app: r.app, shape }
}
function read(): { text: string; app: string } {
  let v: any = null
  const sp: any = (Intent as any).shortcutParameter
  if (sp && sp.value != null) v = sp.value
  else if ((Intent as any).textsParameter && (Intent as any).textsParameter.length) v = (Intent as any).textsParameter.join(" ")
  else if (Script.queryParameters && Object.keys(Script.queryParameters).length) v = Script.queryParameters
  if (typeof v === "string") { const s = v.trim(); if (s[0] === "{") { try { v = JSON.parse(s) } catch (e) {} } }
  if (v && typeof v === "object") {
    const pick = (keys: string[]) => { for (const k of Object.keys(v)) if (keys.indexOf(k.toLowerCase()) >= 0 && v[k] != null) return String(v[k]); return "" }
    return { text: pick(["text", "content", "body", "message", "notification"]) || Object.keys(v).map((k) => String(v[k])).join(" "), app: pick(["app", "bank", "title", "source", "sender"]) }
  }
  const s = String(v || "")
  const i = s.indexOf("|")
  return i > 0 && i < 30 ? { app: s.slice(0, i).trim(), text: s.slice(i + 1).trim() } : { text: s, app: "" }
}

async function run() {
  let params: any
  try {
    const input = readInput()
    const r: any = await capture(input.text, input.app, input.shape)
    params = r.id ? { id: r.id, state: r.state } : { state: r.state, note: r.state === "declined" ? "The bank declined it, so no money moved." : input.text ? "This message didn't look like a payment." : "No notification text was received. Pass it through Parameters." }
  } catch (e) {
    params = { state: "error", note: "Couldn't save: " + String(e) }
  }
  try { const w = await widgetData(); Storage.set("mm_w", w, { shared: true }); Storage.set("mm_safe", w.safe, { shared: true }); Widget.reloadAll() } catch (e) {} // widget shows the new payment without opening the app
  try { await autoBackup(false) } catch (e) {} // at most once a day; never blocks the card
  Script.exit(Intent.snippetIntent({ snippetIntent: PaymentSnippet(params) }))
}
run()

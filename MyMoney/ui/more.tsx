// Everything behind the "More" tab: accounts, debts, goals, investments, insights, categories, receipts, data, setup.
import { VStack, HStack, Text, Image, Spacer, NavigationLink, Navigation, RoundedRectangle, useState } from "scripting"
import { C, P, T, Label, Big, Glyph, Card, Bar, Chip, Chips, Drop, Pill, Row, Head, Empty, Page, Sheet, Field, MoneyField, Group2, Switch, EntityForm, menu, useLoad, open, guard, bump, fail } from "./theme"
import { TxnForm, CategoryPicker, txnRow } from "./txn"
import * as _c1 from "../core/money"
const { fmt, toMinor, startOfMonth, dayLabel, timeLabel, isoDate, DAY } = _c1 as any
import * as _c2 from "../core/db"
const { getSetting, setSetting, dbPath, eraseAll } = _c2 as any
import * as L_ from "../core/ledger"
const L: any = L_
import * as I_ from "../core/insights"
const I: any = I_
import * as _c3 from "../core/capture"
const { parseReceipt, recognise, receiptMatches, capture, captureLog, captureStats, captureForce, balanceChecks } = _c3 as any
import * as _b1 from "../core/backup"
const { autoBackup, backupStatus, listBackups, syncReminders, keepCopy } = _b1 as any

declare const Photos: any, Vision: any, FileManager: any, DocumentPicker: any, ShareSheet: any, Data: any, LocalAuth: any, Pasteboard: any

// ---------- accounts ----------
const acctFields = (isNew: boolean) => [
  { key: "name", label: "Name", type: "text", required: true },
  { key: "type", label: "Kind", type: "choice", options: [{ id: "bank", label: "Bank" }, { id: "wallet", label: "Wallet" }, { id: "cash", label: "Cash" }] },
  { key: "purpose", label: "Mostly for", type: "choice", options: [{ id: "spend", label: "Spending" }, { id: "save", label: "Saving" }] },
  { key: "currency", label: "Currency", type: "choice", options: ["AED", "USD", "EUR", "GBP", "SAR"].map((c) => ({ id: c, label: c })) },
].concat(isNew ? [{ key: "opening", label: "Balance right now", type: "money" } as any] : []).concat([{ key: "match", label: "Notification keywords", type: "text", prompt: "e.g. wio, 1234 (app name, card digits)" } as any])
export const newAccount = () => open(<EntityForm title="New account" intro="Any place money sits: a bank, a wallet, an envelope of cash." fields={acctFields(true)} onSave={(v) => L.saveAccount(v)} />)

export function AccountPage(p: { id: string }) {
  const dismiss = Navigation.useDismiss()
  const d = useLoad(async () => ({ a: (await L.accounts(true)).find((x: any) => x.id === p.id), list: await L.listTxns({ accountId: p.id, limit: 80 }), bc: (await balanceChecks()).find((x: any) => x.account.id === p.id) }))
  if (!d || !d.a) return <Page inline title="Account" />
  const a = d.a
  return <Page inline title={a.name}>
    <Label>{(a.archived ? "Archived · " : "") + a.type + " · for " + (a.purpose === "save" ? "saving" : "spending")}</Label>
    <Big v={a.bal} size={48} cur={a.currency} />
    {a.currency !== "AED" ? <T s={13} c={C.dim}>{"≈ " + fmt(a.balAED) + " AED at your saved rate (estimate)"}</T> : null}
    <HStack spacing={8}>
      <Chip label="Reconcile" icon="equal" onTap={async () => { const v = await Dialog.prompt({ title: "What is the real balance?", message: "The difference is recorded as a correction, not as income or spending.", defaultValue: String(a.bal / 100), keyboardType: "decimalPad" } as any); if (v != null) guard(() => L.reconcile(a.id, toMinor(v))) }} />
      <Chip label="Edit" icon="pencil" onTap={() => open(<EntityForm title={a.name} fields={acctFields(false)} initial={a} onSave={(v) => L.saveAccount(v)} />)} />
      <Chip label={a.archived ? "Restore" : "Archive"} icon="archivebox.fill" onTap={() => guard(() => L.setArchived(a.id, !a.archived))} />
      <Chip label="Delete" icon="trash.fill" onTap={async () => { if ((await Dialog.confirm({ title: "Delete " + a.name + "?", message: "Only possible when it has no transactions." })) && (await guard(() => L.deleteAccount(a.id)))) dismiss() }} />
    </HStack>
    {d.bc ? <BankCheck c={d.bc} /> : null}
    <Head title="History" />
    {d.list.map((t: any) => txnRow(t, () => open(<TxnForm id={t.group_id || t.id} />)))}
  </Page>
}
// The bank's own message stated a balance that differs from the ledger: something was missed or entered twice.
export function BankCheck(p: { c: any }) {
  const c = p.c, a = c.account
  return <Card>
    <HStack spacing={10}><Glyph icon="exclamationmark" bg={C.orange} size={28} /><T s={17} w="semibold">{a.name + ": the bank says " + fmt(c.bank) + ", the app has " + fmt(c.bank - c.diff)}</T></HStack>
    <T s={13} c={C.dim}>{"From a message on " + dayLabel(c.ts) + ". The app is " + fmt(Math.abs(c.diff)) + (c.diff > 0 ? " too low" : " too high") + " — a payment may be missing or counted twice. Check the history, or correct the balance."}</T>
    <HStack spacing={8}>
      <Pill label="Match the bank" icon="equal" onTap={() => guard(() => L.reconcile(a.id, c.bank))} />
      <Chip label="Never check this account" onTap={async () => { if (await Dialog.confirm({ title: "Stop comparing " + a.name + "?", message: "Use this for credit cards, where the message shows the available limit instead of a balance." })) guard(() => setSetting("bank_bal_off_" + a.id, true)) }} />
    </HStack>
  </Card>
}
function AccountsPage() {
  const list = useLoad(() => L.accounts(true)) || []
  return <Page inline title="Accounts" trailing={[<Chip key="a" label="Add" icon="plus" onTap={newAccount} />]}>
    <Big v={list.filter((a: any) => !a.archived).reduce((s: number, a: any) => s + a.balAED, 0)} size={48} cur="AED" />
    {list.map((a: any) => <NavigationLink key={a.id} destination={<AccountPage id={a.id} />}>
      <Row icon={a.type === "cash" ? "banknote.fill" : a.purpose === "save" ? "lock.fill" : "creditcard.fill"} iconBg={a.archived ? C.ash : a.purpose === "save" ? C.green : C.cream} title={a.name} sub={(a.archived ? "Archived · " : "") + a.type} right={fmt(a.bal)} rightSub={a.currency} chevron />
    </NavigationLink>)}
  </Page>
}

// ---------- debts ----------
const debtFields = (isNew: boolean) => [{ key: "name", label: "Lender", type: "text", required: true }].concat(isNew ? [{ key: "balance", label: "Total owed right now", type: "money" }, { key: "original", label: "Original amount (optional)", type: "money" }] as any : [])
  .concat([{ key: "inst_amount", label: "Installment amount (optional)", type: "money" }, { key: "inst_left", label: "Installments left", type: "int" }, { key: "next_due", label: "Next due", type: "date" }, { key: "note", label: "Notes (interest, terms…)", type: "text" }] as any)
export function DebtsPage() {
  const list = useLoad(() => L.debtList(true)) || []
  const open_ = list.filter((d: any) => !d.closed)
  const total = open_.reduce((s: number, d: any) => s + Math.max(0, d.balance), 0)
  return <Page inline title="Debts" trailing={[<Chip key="a" label="Add" icon="plus" onTap={() => open(<EntityForm title="Add a debt" intro="Registering a debt doesn't touch your account balances. If you just received borrowed cash, record it with + → Borrowed instead." fields={debtFields(true)} onSave={(v) => L.saveDebt(v)} />)} />]}>
    <Label>Total owed</Label>
    <Big v={total} size={48} c={total > 0 ? C.red : C.green} cur="AED" />
    {!list.length ? <Empty icon="minus" title="No debts recorded" text="Add Tabby, Tamara, loans from people — anything you owe." /> : null}
    {list.map((d: any) => {
      const base = Math.max(d.original, d.balance + d.paid, 1)
      return <Card key={d.id} bg={d.closed || d.balance <= 0 ? C.coal : C.cream}>
        <HStack alignment="top"><VStack alignment="leading" spacing={0}><T s={17} w="semibold" c={C.cream}>{d.name}</T><Big v={d.balance} size={34} c={d.closed || d.balance <= 0 ? C.green : C.cream} /></VStack><Spacer /><Glyph icon={d.balance <= 0 ? "checkmark" : "minus"} bg={d.balance <= 0 ? C.green : C.orange} /></HStack>
        <Bar pct={1 - Math.max(0, d.balance) / base} color={C.green} />
        <T s={13} c={C.dim}>{"Repaid " + fmt(d.paid) + (d.inst_amount ? " · " + fmt(d.inst_amount) + (d.inst_left ? " × " + d.inst_left + " left" : "") : "") + (d.next_due ? " · due " + dayLabel(d.next_due) : "")}</T>
        <HStack spacing={8}>
          {d.balance > 0 ? <Pill label="Repay" icon="arrow.up.right" onTap={() => open(<TxnForm initial={{ kind: "debt_payment", debt_id: d.id, amount: d.inst_amount ? String(Math.min(d.inst_amount, d.balance) / 100) : "" }} />)} /> : null}
          <Chip label="More" icon="ellipsis" onTap={() => menu(d.name, [{ label: "Add fee / interest", run: async () => { const v = await Dialog.prompt({ title: "Add interest or a fee to " + d.name, keyboardType: "decimalPad" } as any); if (v && toMinor(v)) guard(() => L.debtAdjust(d.id, toMinor(v), "interest")) } }, { label: "Edit", run: () => open(<EntityForm title={d.name} fields={debtFields(false).concat([{ key: "closed", label: "Closed", type: "bool" } as any])} initial={d} onSave={(v) => L.saveDebt(v)} onDelete={() => L.deleteDebt(d.id)} />) }])} />
        </HStack>
      </Card>
    })}
    {list.some((d: any) => d.paid > 0) && total === 0 ? <Card bg={C.green}><T s={17} w="semibold">You're debt-free. You could switch strategy on the Plan tab — your call.</T></Card> : null}
  </Page>
}

// ---------- savings goals ----------
export function GoalsPage() {
  const d = useLoad(async () => ({ goals: await L.goals(true), accts: await L.accounts(false), ps: await L.pillarState() }))
  if (!d) return <Page inline title="Savings" />
  const fields = [{ key: "name", label: "Name", type: "text", required: true }, { key: "target", label: "Target (optional)", type: "money" }, { key: "account_id", label: "Kept in", type: "choice", def: null, options: [{ id: null, label: "Anywhere" } as any].concat(d.accts.map((a: any) => ({ id: a.id, label: a.name }))) }, { key: "emergency", label: "This is my emergency fund", type: "bool" }]
  const move = async (g: any, sign: number) => { const v = await Dialog.prompt({ title: (sign > 0 ? "Reserve for " : "Release from ") + g.name, message: sign > 0 ? "Marks money as protected. It stays in the same account." : "Un-reserves money without spending it.", keyboardType: "decimalPad" } as any); if (v && toMinor(v)) guard(() => L.goalMove(g.id, sign * toMinor(v))) }
  const total = d.goals.reduce((s: number, g: any) => s + g.saved, 0)
  return <Page inline title="Savings" trailing={[<Chip key="a" label="Add" icon="plus" onTap={() => open(<EntityForm title="New goal" fields={fields} onSave={(v) => L.saveGoal(v)} />)} />]}>
    <Label>Reserved</Label>
    <Big v={total} size={48} c={C.green} cur="AED" />
    {d.ps.left.savings > 0 ? <T s={13} c={C.dim}>{fmt(d.ps.left.savings) + " is assigned to Savings but not placed in a goal yet."}</T> : null}
    {!d.goals.length ? <Empty icon="arrow.down.to.line" title="No goals yet" text="Emergency fund, cash reserve, a future purchase. Reserved money is still yours to use any time." /> : null}
    {d.goals.filter((g: any) => !g.archived).map((g: any) => <Card key={g.id}>
      <HStack alignment="top"><VStack alignment="leading" spacing={0}><T s={17} w="semibold">{g.name}</T><Big v={g.saved} size={34} /></VStack><Spacer /><Glyph icon={g.emergency ? "cross.fill" : "arrow.down.to.line"} bg={C.green} /></HStack>
      {g.target > 0 ? <Bar pct={g.saved / g.target} color={C.green} /> : null}
      <T s={13}>{(g.target > 0 ? Math.round((g.saved / g.target) * 100) + "% of " + fmt(g.target) : "No target") + (g.account ? " · kept in " + g.account : "")}</T>
      <HStack spacing={8}>
        <Pill label="Reserve" icon="plus" onTap={() => move(g, 1)} />
        <Chip label="More" icon="ellipsis" onTap={() => menu(g.name, [{ label: "Release (un-reserve)", run: () => move(g, -1) }, { label: "Spend from it", run: () => open(<TxnForm initial={{ kind: "expense", goal_id: g.id, account_id: g.account_id }} />) }, { label: "Edit", run: () => open(<EntityForm title={g.name} fields={fields.concat([{ key: "archived", label: "Archived", type: "bool" } as any])} initial={g} onSave={(v) => L.saveGoal(v)} />) }])} />
      </HStack>
    </Card>)}
  </Page>
}

// ---------- investments ----------
export function InvestPage() {
  const list = useLoad(() => L.holdings(true)) || []
  const live = list.filter((h: any) => !h.closed)
  const value = live.reduce((s: number, h: any) => s + h.value, 0), basis = live.reduce((s: number, h: any) => s + h.basis, 0), realized = list.reduce((s: number, h: any) => s + h.realized, 0)
  const fields = (isNew: boolean) => [{ key: "name", label: "Name", type: "text", required: true }, { key: "type", label: "Type", type: "choice", options: ["Stocks", "ETF", "Gold", "Crypto", "Property", "Business", "Other"].map((x) => ({ id: x, label: x })) }].concat(isNew ? [{ key: "existing", label: "Already invested (cost, optional)", type: "money" } as any] : [{ key: "closed", label: "Closed", type: "bool" } as any]).concat([{ key: "note", label: "Notes", type: "text" } as any])
  return <Page inline title="Investments" trailing={[<Chip key="a" label="Add" icon="plus" onTap={() => open(<EntityForm title="New investment" intro="Buying later with + → Invest moves cash into this asset. “Already invested” records something you own without touching any account." fields={fields(true)} onSave={(v) => L.saveHolding(v)} />)} />]}>
    <Label>Estimated value</Label>
    <Big v={value} size={48} c={C.yellow} cur="AED" />
    <T s={13} c={C.dim}>{"Put in " + fmt(basis) + " · unrealised " + fmt(value - basis, { sign: true }) + " · realised " + fmt(realized, { sign: true })}</T>
    <T s={12} c={C.faint}>Values are your own manual estimates, not live prices. Gains change net worth, never spendable cash.</T>
    {!list.length ? <Empty icon="arrow.up.right" title="Nothing invested yet" text="Optional. The rest of the app works fully without it." /> : null}
    {list.map((h: any) => <Card key={h.id} bg={h.closed ? C.coal : C.yellow}>
      <HStack alignment="top"><VStack alignment="leading" spacing={0}><T s={17} w="semibold" c={C.cream}>{h.name}</T><Big v={h.value} size={36} c={C.cream} /></VStack><Spacer /><Glyph icon="chart.line.uptrend.xyaxis" bg={C.gold} /></HStack>
      <T s={13} c={C.dim}>{h.type + " · cost " + fmt(h.basis) + " · " + fmt(h.unrealized, { sign: true }) + " unrealised" + (h.realized ? " · " + fmt(h.realized, { sign: true }) + " realised" : "") + (h.units ? " · " + h.units + " units" : "")}</T>
      <T s={12} c={C.dim}>{h.valued ? "Valued " + dayLabel(h.valueTs) : "No valuation yet — shown at cost"}</T>
      <HStack spacing={8}>
        <Pill label="Value" bg={C.ash} icon="pencil" onTap={async () => { const v = await Dialog.prompt({ title: "What is " + h.name + " worth today?", defaultValue: String(h.value / 100), keyboardType: "decimalPad" } as any); if (v != null && toMinor(v) >= 0) guard(() => L.setValuation(h.id, toMinor(v))) }} />
        <Chip label="More" icon="ellipsis" onTap={() => menu(h.name, [{ label: "Buy more", run: () => open(<TxnForm initial={{ kind: "invest_buy", holding_id: h.id }} />) }, { label: "Sell", run: () => open(<TxnForm initial={{ kind: "invest_sell", holding_id: h.id }} />) }, { label: "Edit", run: () => open(<EntityForm title={h.name} fields={fields(false)} initial={h} onSave={(v) => L.saveHolding(v)} onDelete={() => L.deleteHolding(h.id)} />) }])} />
      </HStack>
    </Card>)}
  </Page>
}

// ---------- insights ----------
function Ranked(p: { title: string; rows: any[]; color: string }) {
  if (!p.rows.length) return null
  const max = Math.max(1, ...p.rows.map((r) => r.v))
  return <VStack alignment="leading" spacing={10}>
    <Head title={p.title} />
    {p.rows.slice(0, 8).map((r, i) => <VStack key={i} alignment="leading" spacing={5}>
      <HStack><T s={15} lines={1}>{r.name || "—"}</T><Spacer /><T s={15}>{fmt(r.v, { round: true })}</T><T s={12} c={C.dim}>{" ×" + r.n}</T></HStack>
      <Bar pct={r.v / max} color={p.color} h={6} />
    </VStack>)}
  </VStack>
}
export function InsightsPage() {
  const [per, setPer] = useState("m0")
  const now = Date.now()
  const range: any = { m0: [startOfMonth(now), now + DAY], m1: [startOfMonth(now, -1), startOfMonth(now)], q: [startOfMonth(now, -2), now + DAY], y: [startOfMonth(now, -11), now + DAY], w: [now - 7 * DAY, now + DAY] }[per]
  const d = useLoad(async () => ({ f: await L.periodFlow(range[0], range[1]), ins: await I.insights(range[0], range[1]), cat: await I.bySubcategory(range[0], range[1]), mer: await I.byMerchant(range[0], range[1]), item: await I.byItem(range[0], range[1]), acct: await I.byAccount(range[0], range[1]), snaps: await L.snapshots(60) }), [per])
  const nw = d ? d.snaps.map((s: any) => s.liquid + s.invest - s.debt) : []
  const lo = Math.min(...nw, 0), hi = Math.max(...nw, 1)
  return <Page inline title="Insights">
    <Chips scroll value={per} onPick={setPer} options={[{ id: "w", label: "7 days" }, { id: "m0", label: "This month" }, { id: "m1", label: "Last month" }, { id: "q", label: "3 months" }, { id: "y", label: "Year" }]} />
    {d ? <VStack alignment="leading" spacing={14}>
      <Card>
        <HStack spacing={0}>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}><Label>Received</Label><T s={20} w="semibold" c={C.green}>{fmt(d.f.income, { round: true })}</T></VStack>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}><Label>Needs</Label><T s={20} w="semibold">{fmt(d.f.needs, { round: true })}</T></VStack>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}><Label>Wants</Label><T s={20} w="semibold">{fmt(d.f.wants, { round: true })}</T></VStack>
        </HStack>
      </Card>
      {d.ins.length ? <Card>{d.ins.map((x: any, i: number) => <HStack key={i} alignment="top" spacing={10}><Glyph icon={x.tone === "good" ? "checkmark" : x.tone === "warn" ? "exclamationmark" : "lightbulb.fill"} bg={x.tone === "good" ? C.green : x.tone === "warn" ? C.orange : C.gold} size={26} /><T s={15} c={C.dim}>{x.text}</T></HStack>)}</Card> : null}
      {nw.length > 1 ? <VStack alignment="leading" spacing={8}><Head title="Net worth" /><HStack alignment="bottom" spacing={3} frame={{ height: 90 }}>{nw.map((v: number, i: number) => <RoundedRectangle key={i} cornerRadius={3} fill={(v < 0 ? C.red : C.cream) as any} frame={{ maxWidth: "infinity", height: 6 + ((v - lo) / (hi - lo || 1)) * 84 }} />)}</HStack><T s={12} c={C.dim}>{"Recorded on days you opened the app, since " + d.snaps[0].day + ". Nothing before that is invented."}</T></VStack> : null}
      <Ranked title="Where it went" rows={d.cat} color={C.accent} />
      <Ranked title="Items" rows={d.item} color={C.accent} />
      <Ranked title="Merchants" rows={d.mer} color={C.accent} />
      <Ranked title="Paid from" rows={d.acct} color={C.accent} />
      {!d.cat.length ? <Empty icon="chart.bar.fill" title="No spending in this period" /> : null}
    </VStack> : null}
  </Page>
}

// ---------- categories ----------
function CategoriesPage() {
  const cats = useLoad(() => L.categories(true)) || []
  const fields = (parent: boolean) => [{ key: "name", label: "Name", type: "text", required: true }, { key: "cls", label: "Usually a", type: "choice", def: null, options: [{ id: null, label: "Depends" } as any, { id: "need", label: "Need" }, { id: "want", label: "Want" }] }, { key: "keywords", label: "Keywords for suggestions", type: "text", prompt: "words seen in merchant names" }].concat(parent ? [] : [{ key: "archived", label: "Archived", type: "bool" } as any])
  const edit = (c: any) => open(<EntityForm title={c.name} fields={fields(false)} initial={c} onSave={(v) => L.saveCategory(v)} onDelete={() => L.removeCategory(c.id)} deleteLabel="Remove" />)
  return <Page inline title="Categories" trailing={[<Chip key="a" label="Add" icon="plus" onTap={() => open(<EntityForm title="New category" fields={fields(true)} onSave={(v) => L.saveCategory(v)} />)} />]}>
    <T s={13} c={C.dim}>A category says what you bought. Need or want is chosen per purchase — these are only defaults.</T>
    {cats.filter((c: any) => !c.parent_id).map((t: any) => <Card key={t.id} r={22} pad={14}>
      <HStack><Glyph icon={t.icon || "circle.fill"} bg={t.cls === "want" ? C.purple : t.cls === "need" ? C.teal : C.ash} size={34} /><T s={17} w="semibold" c={t.archived ? C.dim : C.cream}>{t.name}</T><Spacer /><Chip label="Edit" onTap={() => edit(t)} /></HStack>
      <Chips value={null} onPick={(id) => id === "+" ? open(<EntityForm title={"New in " + t.name} fields={fields(true)} initial={{ parent_id: t.id, icon: t.icon, cls: t.cls }} onSave={(v) => L.saveCategory(v)} />) : edit(cats.find((c: any) => c.id === id))}
        options={cats.filter((c: any) => c.parent_id === t.id).map((c: any) => ({ id: c.id, label: c.name + (c.archived ? " (archived)" : "") })).concat([{ id: "+", label: "+" }])} />
    </Card>)}
  </Page>
}

// ---------- receipts ----------
function ReceiptSheet(p: { text: string; imagePath: string | null }) {
  const [items, setItems] = useState<any[]>([])
  const [merchant, setMerchant] = useState("")
  const [total, setTotal] = useState("")
  const [target, setTarget] = useState<string | null>(null)
  const d = useLoad(async () => {
    const r = parseReceipt(p.text)
    setItems((await recognise(r.items)).map((i: any) => Object.assign(i, { amount: String(i.amount / 100) })))
    setMerchant(r.merchant || ""); setTotal(String(r.total / 100))
    const cats = await L.categories(false)
    return { r, accts: await L.accounts(false), cats, matches: await receiptMatches(r.total, Date.now()) }
  })
  const setItem = (i: number, patch: any) => setItems(items.map((x, j) => (j === i ? Object.assign({}, x, patch) : x)))
  const sum = items.reduce((a, i) => a + toMinor(i.amount), 0), tot = toMinor(total)
  const catName = (id: string) => { const c = d ? d.cats.find((x: any) => x.id === id) : null; return c ? c.name : "Category" }
  const save = async () => {
    if (!target) throw new Error("Choose the payment this receipt belongs to, or the account you paid from.")
    if (sum > tot) throw new Error("The items add up to more than the total. Fix an amount or the total.")
    const splits = items.filter((i) => toMinor(i.amount) > 0).map((i) => ({ amount: toMinor(i.amount), category_id: i.category_id || null, cls: i.cls || null, item: i.name }))
    if (tot > sum) splits.push({ amount: tot - sum, category_id: null, cls: null, item: "Not itemised" })
    const existing = d!.matches.find((m: any) => m.id === target)
    if (existing) {
      if (Math.abs(existing.amount) !== tot) throw new Error("The payment was " + fmt(Math.abs(existing.amount)) + " but the receipt total is " + fmt(tot) + ". Adjust the total to match the payment.")
      await L.categorize(existing.id, splits, { receipt: p.imagePath, merchant: existing.merchant || merchant })
    } else await L.saveTxn({ kind: "expense", account_id: target, amount: tot, merchant, splits, receipt: p.imagePath, source: "receipt" })
    bump()
  }
  return <Sheet title="Receipt" onSave={save}>
    <Field label="Store" value={merchant} onChange={setMerchant} />
    <MoneyField label="Total paid" value={total} onChange={setTotal} big />
    <T s={13} c={sum === tot ? C.green : C.orange}>{sum === tot ? "Items match the total" : "Items add up to " + fmt(sum) + " · " + fmt(tot - sum) + " not itemised"}</T>
    {d ? <Group2 label="This receipt is for">
      <Drop label="Record as" value={target} onPick={setTarget} options={[{ id: null, label: "Choose…" } as any].concat(d.matches.map((m: any) => ({ id: m.id, label: "Existing: " + (m.merchant || "payment") + " " + fmt(Math.abs(m.amount)) + " · " + dayLabel(m.ts) })).concat(d.accts.map((a: any) => ({ id: a.id, label: "New from " + a.name }))))} />
    </Group2> : null}
    {items.map((it, i) => <Card key={i} r={20} pad={12}>
      <HStack spacing={8}><Field label={it.known ? "Item · remembered" : "Item"} value={it.name} onChange={(x) => setItem(i, { name: x })} /><VStack frame={{ width: 100 }}><MoneyField label="Price" value={it.amount} onChange={(x) => setItem(i, { amount: x })} /></VStack></HStack>
      <HStack spacing={8}>
        <Chip label={it.category_id ? catName(it.category_id) : "Category"} on={!!it.category_id} onTap={async () => { const c: any = await Navigation.present({ element: <CategoryPicker /> }); if (c) setItem(i, { category_id: c.id, cls: it.cls || c.cls }) }} />
        <Chip label="Need" on={it.cls === "need"} onTap={() => setItem(i, { cls: "need" })} />
        <Chip label="Want" on={it.cls === "want"} onTap={() => setItem(i, { cls: "want" })} />
        <Chip label="✕" onTap={() => setItems(items.filter((_, j) => j !== i))} />
      </HStack>
    </Card>)}
    <Chip label="Add item" icon="plus" onTap={() => setItems(items.concat([{ name: "", amount: "" }]))} />
  </Sheet>
}
export async function scanReceipt(camera: boolean) {
  try {
    const img = camera ? await Photos.takePhoto() : (await Photos.pickPhotos(1))[0]
    if (!img) return
    const res = await Vision.recognizeText(img, { recognitionLevel: "accurate", recognitionLanguages: ["en"], usesLanguageCorrection: false })
    let path: string | null = null
    try { // keep a small compressed copy next to the database, not inside it
      const dir = FileManager.appGroupDocumentsDirectory + "/" + "receipts"
      if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)
      path = dir + "/r_" + Date.now() + ".jpg"
      const small = img.preparingThumbnail({ width: 1000, height: 1600 }) || img
      FileManager.writeAsDataSync(path, small.toJPEGData(0.45))
    } catch (e) { path = null }
    if (!res || !res.text) return fail("No text found on that image. You can still enter the items by hand with + → Split.")
    await open(<ReceiptSheet text={res.text} imagePath={path} />)
  } catch (e) { fail(e) }
}

// ---------- data: reports, exports, backup ----------
async function exportFile(name: string, text: string) { await DocumentPicker.exportFiles({ files: [{ data: Data.fromString(text), name }] }) }
// Switch on the iCloud Drive copy and make the first one straight away, so a failure is seen now and not months later.
export async function enableCloudBackup(on: boolean) {
  await setSetting("icloud_backup", on)
  if (on) {
    const r: any = await autoBackup(true)
    if (!r || !r.cloud) { await setSetting("icloud_backup", false); bump(); return fail((r && r.error) || "iCloud Drive isn't available to Scripting. Check Settings → your name → iCloud → Drive, and that Scripting is allowed to use it.") }
    await Dialog.alert({ title: "Automatic backup is on", message: "A copy is saved once a day to iCloud Drive → Scripting → MyMoney backups, with your receipt photos. The last 14 days are kept." })
  }
  bump()
}
async function restoreText(text: string, label: string) {
  const b = I.validateBackup(text)
  if (!(await Dialog.confirm({ title: "Replace everything with this backup?", message: label + " from " + isoDate(b.created) + " with " + b.counts.txns + " transactions and " + b.counts.accounts + " accounts. Your current data is saved to a safety copy first.", confirmLabel: "Restore" }))) return
  const dir = FileManager.appGroupDocumentsDirectory + "/" + "backups"
  if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)
  FileManager.writeAsStringSync(dir + "/before-restore-" + Date.now() + ".json", await I.backupJSON())
  await I.restoreBackup(text)
  bump()
  await Dialog.alert({ title: "Restored", message: b.counts.txns + " transactions are back." })
}
async function startOver() {
  if (!(await Dialog.confirm({ title: "Erase everything?", message: "All accounts, payments, plans, debts, goals and captured messages will be deleted. A backup copy is saved first.", confirmLabel: "Erase", cancelLabel: "Cancel" } as any))) return
  try { await keepCopy("before-erase") } catch (e) {
    if (!(await Dialog.confirm({ title: "The backup copy failed", message: String(e) + "\n\nErase anyway, with no copy?", confirmLabel: "Erase anyway", cancelLabel: "Cancel" } as any))) return
  }
  await guard(() => eraseAll())
  try { Notification.removeAllPendingsOfCurrentScript() } catch (e) {}
  await Dialog.alert({ title: "Erased", message: "The app will close now. Open My Money again to set it up from the start." })
  Script.exit()
}

function DataPage() {
  const [priv, setPriv] = useState(true)
  const now = Date.now(), from = startOfMonth(now, -2)
  const bk = useLoad(() => backupStatus())
  const restore = async () => {
    try {
      const files = await DocumentPicker.pickFiles()
      if (!files || !files.length) return
      await restoreText(await FileManager.readAsString(files[0]), "Backup")
    } catch (e) { fail(e) }
  }
  const restoreAuto = async () => {
    try {
      const list: any[] = listBackups().slice(0, 12)
      if (!list.length) return fail("There are no automatic backups yet. The first one is made the next time the app opens.")
      const i = await Dialog.actionSheet({ title: "Restore which copy?", actions: list.map((b: any) => ({ label: b.name.replace(/\.json$/, "").replace(/^auto-/, "") + " · " + b.where })) })
      if (i == null || i < 0 || !list[i]) return
      await restoreText(await FileManager.readAsString(list[i].path), "Copy")
    } catch (e) { fail(e) }
  }
  return <Page inline title="Reports & backup">
    <Head title="Automatic backup" />
    <T s={14} c={C.dim}>One copy a day, the last 14 kept. The copy on this phone protects against a mistake. The iCloud Drive copy also survives a lost phone or deleting Scripting.</T>
    {bk ? <Switch label="Also save to iCloud Drive" value={bk.on} onChange={(x) => { enableCloudBackup(x).catch(fail) }} /> : null}
    {bk ? <T s={13} c={bk.error ? C.orange : C.dim}>{(bk.auto ? "On this phone: " + dayLabel(bk.auto) : "No automatic copy yet") + (bk.on ? " · iCloud Drive: " + (bk.cloud ? dayLabel(bk.cloud) : "not yet") : " · iCloud Drive: off") + (bk.error ? " · last problem: " + bk.error : "")}</T> : null}
    <HStack spacing={8}>
      <Chip label="Copy now" icon="arrow.clockwise" onTap={async () => { const r: any = await autoBackup(true); bump(); if (r && r.error) fail(r.error) }} />
      <Chip label="Restore a daily copy" icon="arrow.counterclockwise" onTap={restoreAuto} />
    </HStack>
    <Head title="Report for AI or yourself" />
    <T s={14} c={C.dim}>A readable summary of the last 3 months. Nothing leaves the phone unless you share it.</T>
    <Switch label="Hide names of lenders, accounts and merchants" value={priv} onChange={setPriv} />
    <HStack spacing={8}>
      <Pill label="Share report" icon="square.and.arrow.up" onTap={async () => { try { await ShareSheet.present([await I.reportMarkdown(from, now + DAY, priv)]) } catch (e) { fail(e) } }} />
      <Chip label="Copy" onTap={async () => { await Pasteboard.setString(await I.reportMarkdown(from, now + DAY, priv)); Dialog.alert({ message: "Report copied." }) }} />
    </HStack>
    <HStack spacing={8}>
      <Chip label="Save as .md" icon="doc.text.fill" onTap={async () => exportFile("my-money-report-" + isoDate(now) + ".md", await I.reportMarkdown(from, now + DAY, priv)).catch(fail)} />
      <Chip label="Transactions .csv" icon="tablecells.fill" onTap={async () => exportFile("my-money-" + isoDate(now) + ".csv", await I.exportCSV(0, now + DAY)).catch(fail)} />
    </HStack>
    <Head title="Backup file" />
    <T s={14} c={C.dim}>The complete app data in one file you choose where to keep (different from a report). Restoring checks the file is complete before touching anything.</T>
    <Pill label="Save a backup file" icon="square.and.arrow.down" wide onTap={async () => { try { await exportFile("my-money-backup-" + isoDate(now) + ".json", await I.backupJSON()); await setSetting("last_backup", now); bump() } catch (e) { fail(e) } }} />
    <Pill label="Restore from a backup file" bg={C.ash} icon="arrow.counterclockwise" wide onTap={restore} />
    <Head title="Start over" />
    <T s={14} c={C.dim}>Erase every account, payment, plan, debt, goal and captured message, and go back to the welcome screen. A full copy is saved first, so this can be undone: "Restore a daily copy" above lists it as "before-erase". Your Shortcuts automations keep working.</T>
    <Pill label="Erase everything and start over" bg={C.red} icon="trash" wide onTap={startOver} />
    <T s={12} c={C.faint}>{"Database: " + dbPath() + " (on this device only)."}</T>
  </Page>
}

// ---------- captured messages: everything the Shortcuts automation delivered, and what became of it ----------
const CAP: any = { new: ["Recorded", C.green], duplicate: ["Repeat · counted once", C.grey], paired: ["Other half of a transfer", C.grey], ignored: ["Ignored", C.orange], declined: ["Declined", C.grey], empty: ["Arrived empty", C.red], error: ["Error", C.red] }
const WHY: any = { otp: "a one-time code", reminder: "a reminder, not a payment", promo: "an advert", "no amount": "no amount in it", hold: "a hold or approval request; the real payment comes in its own message" }
function CapturesPage() {
  const list: any[] = useLoad(() => captureLog(120)) || []
  const copy = async () => {
    await Pasteboard.setString(list.map((c: any) => isoDate(c.ts) + " " + timeLabel(c.ts) + " | " + (c.app || "-") + " | " + c.state + (c.info ? " (" + c.info + ")" : "") + " | " + (c.text || "")).join("\n"))
    Dialog.alert({ title: "Copied", message: "These are your real bank messages. Paste them only where you are happy to share them." })
  }
  return <Page inline title="Captured messages" trailing={list.length ? [<Chip key="c" label="Copy all" icon="doc.on.doc.fill" onTap={copy} />] : undefined}>
    <T s={13} c={C.dim}>Every message your automations sent here, newest first. If a real payment shows as Ignored, record it — and tell Claude the wording so it is caught next time.</T>
    {!list.length ? <Empty icon="tray.fill" title="Nothing has arrived yet" text="When a Shortcuts automation runs, its message appears here even if it was not a payment. If you paid by card and nothing shows up, the automation is not reaching My Money." /> : null}
    {list.map((c: any) => {
      const k = CAP[c.state] || [c.state, C.ash]
      return <Card key={c.id} r={20} pad={14}>
        <HStack spacing={8}><Glyph icon="circle.fill" bg={k[1]} size={14} /><T s={15} w="semibold">{k[0]}</T><Spacer /><T s={12} c={C.dim}>{(c.app ? c.app + " · " : "") + dayLabel(c.ts) + " " + timeLabel(c.ts)}</T></HStack>
        <T s={14} lines={4}>{c.text || "(no text)"}</T>
        {c.info ? <T s={12} c={C.dim}>{c.state === "ignored" ? "Ignored because it looked like " + (WHY[c.info] || c.info) + "." : c.state === "empty" ? "What Shortcuts sent: " + c.info + ". The notification text was not passed in — see Setup, step 3." : c.info}</T> : null}
        {(c.state === "ignored" || c.state === "declined") && !c.txn_id ? <HStack><Chip label="It was a real payment — record it" icon="plus" onTap={async () => { if (await guard(() => captureForce(c.id))) Dialog.alert({ title: "Recorded", message: "It is waiting, unconfirmed, in Activity → To review." }) }} /></HStack> : null}
      </Card>
    })}
  </Page>
}

// ---------- setup: automation, rates, lock ----------
export function SetupPage() {
  const d = useLoad(async () => ({ usd: await getSetting("rate_USD", { rate: 3.6725, ts: 0 }), eur: await getSetting("rate_EUR", null), lock: await getSetting("lock", false), rem: await getSetting("reminders", true), cap: await captureStats(), accts: await L.accounts(false) }))
  const rate = async (cur: string, cur0: any) => { const v = await Dialog.prompt({ title: "AED for 1 " + cur, defaultValue: cur0 ? String(cur0.rate) : "", keyboardType: "decimalPad" } as any); if (v && parseFloat(v) > 0) { await setSetting("rate_" + cur, { rate: parseFloat(v), ts: Date.now() }); bump() } }
  const step = (n: string, text: string) => <HStack alignment="top" spacing={12}><Glyph icon={n + ".circle.fill"} bg={C.accent} size={30} /><T s={15}>{text}</T></HStack>
  const cap = d ? d.cap : null, last = cap ? cap.latest : null
  const noKeys = d ? d.accts.filter((a: any) => a.type !== "cash" && !a.match) : []
  return <Page inline title="Setup">
    <Head title="Automatic payment capture" />
    {cap ? <Card>
      <HStack spacing={10}><Glyph icon={!cap.n ? "hourglass" : last.state === "empty" ? "exclamationmark" : "checkmark"} bg={!cap.n ? C.ash : last.state === "empty" ? C.red : C.green} size={30} /><T s={17} w="semibold">{!cap.n ? "Nothing has arrived yet" : last.state === "empty" ? "The automation runs, but sends no text" : "Working · last message " + dayLabel(last.ts) + " " + timeLabel(last.ts)}</T></HStack>
      <T s={13} c={C.dim}>{!cap.n ? "Build the automation below, then pay for something or use your bank app. This card shows a green tick when the first message arrives." : last.state === "empty" ? "Fix step 3: the notification's Content has to be passed in as text." : cap.n + " messages received so far" + (last.app ? " · latest from " + last.app : "") + "."}</T>
      <NavigationLink destination={<CapturesPage />}><HStack spacing={6}><T s={17} c={C.accent}>See captured messages</T><Spacer /><Image systemName="chevron.right" font={13} foregroundStyle={C.faint as any} /></HStack></NavigationLink>
    </Card> : null}
    <T s={14} c={C.dim}>One Shortcuts automation per bank or wallet app, built once. App updates never touch it. All reading of the message happens here, on the phone.</T>
    {step("1", "Apple Pay: Shortcuts → Automation → + → Wallet. Make one automation per card (pick one card each), Run Immediately, Notify When Run off. Add a Text action: Paid [Amount] at [Merchant] with Apple Pay (the words in brackets are variables from Shortcut Input).")}
    {step("2", "Add “Show Snippet Intent” (from Scripting), pick My Money, open Parameters: text = the Text from step 1, app = the account's name typed in (e.g. Mashreq).")}
    {step("3", "Bank texts (transfers, deposits, ATM, salary): Automation → + → Message. Senders: your banks. Message Contains: AED. Same Show Snippet Intent, with text = Shortcut Input → Content and app = Shortcut Input → Sender.")}
    {step("4", "Give every account its keywords under More → Accounts → Edit: the bank's name, the card's name in Wallet and the last 4 digits. A purchase that arrives both ways is counted once.")}
    {noKeys.length ? <T s={13} c={C.orange}>{"No keywords yet: " + noKeys.map((a: any) => a.name).join(", ") + ". Payments from these will arrive as “account not recognised”."}</T> : null}
    <T s={13} c={C.dim}>Payments are saved before the card appears. If you dismiss it, or the phone is locked, they wait in Activity → To review. Declined payments, codes, adverts and reminders never become expenses — but they are all kept under Captured messages so nothing vanishes silently.</T>
    <Pill label="Test with a sample notification" bg={C.ash} icon="play.fill" onTap={async () => { const v = await Dialog.prompt({ title: "Paste a notification", defaultValue: "Purchase of AED 23.00 at STARBUCKS with card xx1234" }); if (v) { const r: any = await capture(v, "", "typed test"); bump(); Dialog.alert({ title: r.state, message: JSON.stringify(r.parsed, null, 1) }) } }} />
    <Head title="Reminders" />
    {d ? <Switch label="Remind me about bills and installments" value={!!d.rem} onChange={async (x) => { await setSetting("reminders", x); const n = await syncReminders(); bump(); if (x && n < 0) fail("Reminders could not be scheduled. Allow notifications for Scripting in iPhone Settings.") }} /> : null}
    <T s={13} c={C.dim}>A notification at 18:00 the day before and 09:00 on the day, for everything under Plan → Bills and every debt with a due date.</T>
    <Head title="Exchange rates" />
    <T s={14} c={C.dim}>Entered by you (the app is offline). Converted totals are estimates.</T>
    {d ? <HStack spacing={8}>
      <Chip label={"USD " + d.usd.rate + (d.usd.ts ? " · " + dayLabel(d.usd.ts) : " · default")} onTap={() => rate("USD", d.usd)} />
      <Chip label={d.eur ? "EUR " + d.eur.rate : "Set EUR"} onTap={() => rate("EUR", d.eur)} />
    </HStack> : null}
    <Head title="Privacy" />
    {d ? <Switch label="Ask for Face ID / passcode when opening" value={!!d.lock} onChange={async (x) => { if (await LocalAuth.authenticate("Confirm it's you", false)) { await setSetting("lock", x); bump() } }} /> : null}
    <T s={13} c={C.dim}>No accounts, no servers, no analytics. Data lives in one SQLite file inside Scripting's on-device storage; the only copy that leaves the phone is the iCloud Drive backup, and only if you switch it on.</T>
  </Page>
}

export function More() {
  const d = useLoad(async () => ({ o: await L.overview(), bk: await backupStatus() }))
  const link = (dest: any, icon: string, bg: string, title: string, sub: string, right?: string) => <NavigationLink destination={dest}><Row icon={icon} iconBg={bg} title={title} sub={sub} right={right} chevron /></NavigationLink>
  const o = d ? d.o : null
  return <Page title="More">
    {link(<AccountsPage />, "creditcard.fill", C.cream, "Accounts", "Where your money is", o ? fmt(o.liquid, { round: true }) : "")}
    {link(<DebtsPage />, "minus", C.red, "Debts", "What you owe and repayments", o ? fmt(o.debt, { round: true }) : "")}
    {link(<GoalsPage />, "arrow.down.to.line", C.green, "Savings goals", "Reserved money, wherever it's kept", o ? fmt(o.reserved, { round: true }) : "")}
    {link(<InvestPage />, "arrow.up.right", C.yellow, "Investments", "Optional asset tracking", o && o.invest ? fmt(o.invest, { round: true }) : "")}
    {link(<InsightsPage />, "asterisk", C.blue, "Insights", "Where it goes, what's changing")}
    <Head title="Tools" />
    <HStack spacing={8}><Pill label="Scan receipt" icon="camera.fill" onTap={() => scanReceipt(true)} /><Chip label="From photos" icon="photo.fill" onTap={() => scanReceipt(false)} /></HStack>
    {link(<CategoriesPage />, "square.grid.2x2.fill", C.ash, "Categories", "What you buy; needs and wants")}
    {link(<DataPage />, "externaldrive.fill", C.ash, "Reports & backup", d ? (d.bk.on ? "iCloud Drive · " + (d.bk.cloud ? dayLabel(d.bk.cloud) : "not yet") : d.bk.auto ? "On this phone only · " + dayLabel(d.bk.auto) : "No backup yet") : "")}
    {link(<SetupPage />, "bolt.fill", C.ash, "Setup", "Payment capture, reminders, rates, lock")}
  </Page>
}

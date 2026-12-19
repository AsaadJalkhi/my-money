// Recording and editing any transaction, picking categories, and giving income a purpose.
import { VStack, HStack, Text, Image, Button, Spacer, Navigation, useState, useEffect } from "scripting"
import { C, P, KIND, T, Label, Big, Card, Chip, Chips, Segments, Pill, Sheet, Drop, Field, MoneyField, Group2, DateField, Row, Glyph, Divider, tap, useLoad, bump, guard, fail, open, money } from "./theme"
import * as _c1 from "../core/money"
const { toMinor, fmt, PILLARS, splitByWeights } = _c1 as any
import * as L_ from "../core/ledger"
const L: any = L_
import * as _c2 from "../core/capture"
const { suggest, parseEntry } = _c2 as any

const CLS = [{ id: "need", label: "Need" }, { id: "want", label: "Want" }]
const KINDS = ["expense", "income", "transfer", "debt_payment", "invest_buy", "refund", "loan_in", "invest_sell", "dividend"]

export function CategoryPicker(p: { title?: string }) {
  const dismiss = Navigation.useDismiss()
  const cats = useLoad(() => L.categories(false)) || []
  const tops = cats.filter((c: any) => !c.parent_id)
  return <Sheet title={p.title || "Category"}>
    {tops.map((t: any) => <Group2 key={t.id} label={t.name}>
      <Chips value={null} onPick={(id) => dismiss(cats.find((c: any) => c.id === id))}
        options={[{ id: t.id, label: t.name, icon: t.icon }].concat(cats.filter((c: any) => c.parent_id === t.id).map((c: any) => ({ id: c.id, label: c.name, icon: undefined as any })))} />
    </Group2>)}
  </Sheet>
}
async function pickCategory() { return (await Navigation.present({ element: <CategoryPicker /> })) as any }

// Calculator-style keypad: the amount is the first thing typed, without opening the system keyboard.
function Keypad(p: { value: string; onChange: (v: string) => void }) {
  const press = (k: string) => {
    tap()
    let v = p.value || ""
    if (k === "del") v = v.slice(0, -1)
    else if (k === ".") { if (v.indexOf(".") < 0) v = (v || "0") + "." }
    else if (!(v.indexOf(".") >= 0 && v.split(".")[1].length >= 2) && v.replace(".", "").length < 9) v = (v === "0" ? "" : v) + k
    p.onChange(v)
  }
  const key = (k: string) => <Button key={k} action={() => press(k)} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
    <VStack frame={{ maxWidth: "infinity", minHeight: 54, maxHeight: 54 }} background={C.ash as any} clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }} contentShape="rect">
      <Spacer />{k === "del" ? <Image systemName="delete.left" font={22} foregroundStyle={C.cream as any} /> : <Text font={26} foregroundStyle={C.cream as any}>{k}</Text>}<Spacer />
    </VStack>
  </Button>
  return <VStack spacing={6}>{[["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], [".", "0", "del"]].map((r, i) => <HStack key={i} spacing={6}>{r.map(key)}</HStack>)}</VStack>
}

export function TxnForm(p: { id?: string; initial?: any }) {
  const dismiss = Navigation.useDismiss()
  const [f, setF] = useState<any>(() => Object.assign({ kind: "expense", amount: "", account_id: null, to_account_id: null, to_amount: "", fee: "", merchant: "", note: "", ts: Date.now(), category_id: null, cat: null, cls: null, rows: null, goal_id: null, debt_id: null, extra: "", holding_id: null, units: "", status: "posted" }, p.initial || {}))
  const [say, setSay] = useState("")
  const [more, setMore] = useState(!!p.id)
  const [pad, setPad] = useState(!p.id)
  const [sugg, setSugg] = useState<any[]>([])
  const set = (patch: any) => setF((o: any) => Object.assign({}, o, patch))
  const ref = useLoad(async () => ({ accounts: await L.accounts(false), goals: await L.goals(), debts: await L.debtList(), holdings: await L.holdings() }))

  useEffect(() => { // load an existing transaction for editing
    if (!p.id) return
    L.getTxn(p.id).then((t: any) => {
      if (!t) return
      const s = L.specOf(t), one = s.splits.length === 1 ? t.splits[0] : null
      set({ kind: s.kind, amount: String(Math.abs(s.amount) / 100), account_id: s.account_id, to_account_id: s.to_account_id, to_amount: s.to_amount ? String(s.to_amount / 100) : "", fee: s.fee ? String(s.fee / 100) : "", merchant: s.merchant || "", note: s.note || "", ts: s.ts, status: s.status, raw: t.raw, currency: t.currency,
        category_id: one ? one.category_id : null, cat: one ? one.cat : null, cls: one ? one.cls : null, rows: s.splits.length > 1 ? t.splits.map((x: any) => ({ amount: String(x.amount / 100), category_id: x.category_id, cat: x.cat, cls: x.cls, item: x.item || "" })) : null,
        goal_id: s.goal_id, debt_id: s.debt_id, extra: s.extra && s.kind === "debt_payment" ? String(s.extra / 100) : "", holding_id: s.holding_id, units: s.units ? String(s.units) : "" })
    })
  }, [])
  useEffect(() => { if (f.kind === "expense" || f.kind === "refund") suggest(f.merchant, 6).then(setSugg) }, [f.merchant, f.kind])

  const accts = ref ? ref.accounts : []
  const acct = accts.find((a: any) => a.id === f.account_id)
  const toAcct = accts.find((a: any) => a.id === f.to_account_id)
  const total = toMinor(f.amount)
  const spending = f.kind === "expense" || f.kind === "refund"
  const rowsSum = f.rows ? f.rows.reduce((a: number, r: any) => a + toMinor(r.amount), 0) : 0
  const setRow = (i: number, patch: any) => set({ rows: f.rows.map((r: any, j: number) => (j === i ? Object.assign({}, r, patch) : r)) })

  const fill = async () => {
    const d: any = await parseEntry(say)
    const cat = d.category_id ? (await L.categories(false)).find((c: any) => c.id === d.category_id) : null
    set({ kind: d.kind, amount: d.amount ? String(d.amount / 100) : f.amount, account_id: d.account_id || f.account_id, category_id: d.category_id, cat: cat ? cat.name : null, cls: d.cls, merchant: d.merchant || f.merchant, ts: d.ts || f.ts })
  }
  const save = async () => {
    let splits: any[] = []
    if (spending) {
      if (f.rows) splits = f.rows.filter((r: any) => toMinor(r.amount) > 0).map((r: any) => ({ amount: toMinor(r.amount), category_id: r.category_id, cls: r.cls, item: r.item || null }))
      else if (f.category_id || f.cls) splits = [{ amount: total, category_id: f.category_id, cls: f.cls }]
    }
    if (f.goal_id && acct) {
      const g = ref!.goals.find((x: any) => x.id === f.goal_id)
      if (g && !(await Dialog.confirm({ title: "Use " + g.name + "?", message: "This takes " + fmt(total) + " out of the " + fmt(g.saved) + " reserved there. It's your money — just confirming.", confirmLabel: "Use it" }))) return false
    }
    const id = await L.saveTxn({ id: p.id, kind: f.kind, account_id: f.account_id, amount: total, ts: f.ts, merchant: f.merchant.trim() || null, note: f.note.trim() || null, currency: f.currency,
      status: f.account_id ? "posted" : f.status, reviewed: spending ? (splits.length ? 1 : 0) : 1, splits, goal_id: f.goal_id, debt_id: f.debt_id, extra: toMinor(f.extra), holding_id: f.holding_id, units: parseFloat(f.units) || null,
      to_account_id: f.to_account_id, to_amount: toMinor(f.to_amount) || null, fee: toMinor(f.fee) || null, source: "manual" })
    bump()
    if (f.kind === "income" && !p.id) {
      const rate = acct ? acct.rate : 1
      setTimeout(() => open(<AllocateSheet amount={Math.round(total * rate)} incomeId={id} source={f.merchant} />), 450)
    }
  }
  const remove = async () => {
    if (!(await Dialog.confirm({ title: "Delete this entry?", message: "Its effect on balances, debts, goals and reports is reversed.", confirmLabel: "Delete" }))) return
    if (await guard(() => L.deleteTxn(p.id!))) dismiss()
  }
  const acctChips = (key: string, exclude?: string) => <Drop label="Account" value={f[key]} onPick={(id) => set({ [key]: id })} options={[{ id: null, label: "Choose…" } as any].concat(accts.filter((a: any) => a.id !== exclude).map((a: any) => ({ id: a.id, label: a.name + " · " + fmt(a.bal, { round: true }) })))} />

  return <Sheet title={p.id ? "Edit" : "New entry"} onSave={save}>
    {!p.id ? <HStack spacing={8}>
      <Field label="Say it" value={say} onChange={setSay} prompt="spent 15 cash on coffee" />
      {say.length > 3 ? <Pill label="Fill" onTap={fill} /> : null}
    </HStack> : null}
    {f.raw ? <Card pad={12}><Label>From the bank's message</Label><T s={13} c={C.dim}>{f.raw}</T></Card> : null}
    <Segments value={["expense", "income", "transfer"].indexOf(f.kind) >= 0 ? f.kind : "other"} onPick={async (k) => {
      if (k !== "other") return set({ kind: k })
      const rest = KINDS.filter((x) => ["expense", "income", "transfer"].indexOf(x) < 0)
      const i = await Dialog.actionSheet({ title: "What kind of entry?", actions: rest.map((x) => ({ label: KIND[x].name })) })
      if (i != null && i >= 0) set({ kind: rest[i] })
    }} options={[{ id: "expense", label: "Expense" }, { id: "income", label: "Income" }, { id: "transfer", label: "Move" }, { id: "other", label: ["expense", "income", "transfer"].indexOf(f.kind) < 0 ? KIND[f.kind].name : "Other" }]} />
    <Button action={() => setPad(!pad)} buttonStyle="plain">
      <VStack spacing={2} frame={{ maxWidth: "infinity" }} padding={{ vertical: 10 }}>
        <HStack alignment="lastTextBaseline" spacing={6}>
          <T s={20} w="semibold" c={C.dim}>{acct ? acct.currency : f.currency || "AED"}</T>
          <Text font={60} fontWeight="semibold" kerning={-2} foregroundStyle={(f.amount ? C.cream : C.faint) as any} lineLimit={1} minScaleFactor={0.5}>{f.amount || "0"}</Text>
        </HStack>
        <T s={13} c={C.dim}>{pad ? "" : "Tap to change the amount"}</T>
      </VStack>
    </Button>
    {pad ? <Keypad value={f.amount} onChange={(x) => set({ amount: x })} /> : null}
    <Group2 label={f.kind === "income" || f.kind === "refund" || f.kind === "loan_in" || f.kind === "invest_sell" || f.kind === "dividend" ? "Into" : "From"}>{acctChips("account_id")}</Group2>

    {f.kind === "transfer" ? <VStack alignment="leading" spacing={16}>
      <Group2 label="To">{acctChips("to_account_id", f.account_id)}</Group2>
      {acct && toAcct && acct.currency !== toAcct.currency ? <MoneyField label="Amount received" cur={toAcct.currency} value={f.to_amount} onChange={(x) => set({ to_amount: x })} /> : null}
      <MoneyField label="Fee charged (optional)" value={f.fee} onChange={(x) => set({ fee: x })} />
    </VStack> : null}

    {spending || f.kind === "income" || f.kind === "loan_in" ? <Field label={f.kind === "income" ? "Source / client" : f.kind === "loan_in" ? "From whom" : "Merchant or description"} value={f.merchant} onChange={(x) => set({ merchant: x })} /> : null}

    {spending && !f.rows ? <VStack alignment="leading" spacing={16}>
      <Group2 label="Category">
        <Chips value={f.category_id} onPick={(id) => { const s = sugg.find((x) => x.category_id === id); if (s) set({ category_id: id, cat: s.name, cls: f.cls || s.cls }) }}
          options={(f.category_id && !sugg.some((s) => s.category_id === f.category_id) ? [{ id: f.category_id, label: f.cat || "Chosen" }] : []).concat(sugg.filter((s, i) => sugg.findIndex((x) => x.category_id === s.category_id) === i).map((s) => ({ id: s.category_id, label: s.name })))} />
        <HStack spacing={8}>
          <Chip label="All categories" icon="square.grid.2x2.fill" onTap={async () => { const c = await pickCategory(); if (c) set({ category_id: c.id, cat: c.name, cls: f.cls || c.cls }) }} />
          <Chip label="Split" icon="scissors" onTap={() => set({ rows: [{ amount: f.amount, category_id: f.category_id, cat: f.cat, cls: f.cls, item: "" }, { amount: "", category_id: null, cat: null, cls: null, item: "" }] })} />
        </HStack>
      </Group2>
      <Group2 label="This was a"><Segments value={f.cls || "none"} onPick={(x) => set({ cls: x === "none" ? null : x })} options={(f.cls ? [] : [{ id: "none", label: "Not set" }]).concat(CLS)} /></Group2>
    </VStack> : null}

    {spending && f.rows ? <Group2 label={"Split · " + fmt(rowsSum) + " of " + fmt(total) + (rowsSum !== total ? " · " + fmt(total - rowsSum) + " left" : " ✓")}>
      {f.rows.map((r: any, i: number) => <Card key={i} r={20} pad={12}>
        <HStack spacing={8}>
          <Field label="Item" value={r.item} onChange={(x) => setRow(i, { item: x })} prompt="e.g. Apples" />
          <VStack frame={{ width: 110 }}><MoneyField label="Amount" value={r.amount} onChange={(x) => setRow(i, { amount: x })} /></VStack>
        </HStack>
        <HStack spacing={8}>
          <Chip label={r.cat || "Category"} on={!!r.category_id} onTap={async () => { const c = await pickCategory(); if (c) setRow(i, { category_id: c.id, cat: c.name, cls: r.cls || c.cls }) }} />
          <Chip label="Need" on={r.cls === "need"} onTap={() => setRow(i, { cls: "need" })} />
          <Chip label="Want" on={r.cls === "want"} onTap={() => setRow(i, { cls: "want" })} />
        </HStack>
      </Card>)}
      <HStack spacing={8}>
        <Chip label="Add part" icon="plus" onTap={() => set({ rows: f.rows.concat([{ amount: total - rowsSum > 0 ? String((total - rowsSum) / 100) : "", category_id: null, cat: null, cls: null, item: "" }]) })} />
        <Chip label="Don't split" onTap={() => set({ rows: null })} />
      </HStack>
    </Group2> : null}

    {(f.kind === "debt_payment" || f.kind === "loan_in") && ref ? <VStack alignment="leading" spacing={16}>
      <Group2 label="Which debt">{ref.debts.length ? <Drop label="Debt" value={f.debt_id} onPick={(id) => set({ debt_id: id })} options={[{ id: null, label: "Choose…" } as any].concat(ref.debts.map((d: any) => ({ id: d.id, label: d.name + " · " + fmt(d.balance, { round: true }) })))} /> : <T s={14} c={C.dim}>Add the debt first under More → Debts.</T>}</Group2>
      {f.kind === "debt_payment" ? <MoneyField label="Of which interest / fees (optional)" value={f.extra} onChange={(x) => set({ extra: x })} /> : null}
    </VStack> : null}

    {(f.kind === "invest_buy" || f.kind === "invest_sell" || f.kind === "dividend") && ref ? <VStack alignment="leading" spacing={16}>
      <Group2 label="Investment">{ref.holdings.length ? <Drop label="Investment" value={f.holding_id} onPick={(id) => set({ holding_id: id })} options={[{ id: null, label: "Choose…" } as any].concat(ref.holdings.map((h: any) => ({ id: h.id, label: h.name })))} /> : <T s={14} c={C.dim}>Add the investment first under More → Investments.</T>}</Group2>
      {f.kind !== "dividend" ? <Field label="Units / quantity (optional)" value={f.units} onChange={(x) => set({ units: x })} kb="decimalPad" /> : null}
    </VStack> : null}

    <Chip label={more ? "Fewer details" : "Date, note, savings…"} icon={more ? "chevron.up" : "chevron.down"} onTap={() => setMore(!more)} />
    {more && (f.kind === "expense" || f.kind === "debt_payment" || f.kind === "invest_buy") && ref && ref.goals.length ? <Group2 label="Paid with reserved savings?">
      <Drop label="Goal" value={f.goal_id} onPick={(id) => set({ goal_id: id })} options={[{ id: null, label: "No" } as any].concat(ref.goals.map((g: any) => ({ id: g.id, label: g.name + " · " + fmt(g.saved, { round: true }) })))} />
    </Group2> : null}

    {more ? <DateField label="When" value={f.ts} onChange={(x) => set({ ts: x })} time /> : null}
    {more ? <Field label="Note" value={f.note} onChange={(x) => set({ note: x })} /> : null}
    {p.id ? <HStack spacing={8}>
      <Pill label="Delete" bg={C.red} icon="trash" onTap={remove} />
      {f.status !== "void" ? <Pill label="Not a real payment" bg={C.ash} onTap={async () => { if (await guard(() => L.setStatus(p.id!, "void"))) dismiss() }} /> : null}
    </HStack> : null}
  </Sheet>
}

// Divide new money across the five pillars. This plans the money; it does not move it.
export function AllocateSheet(p: { amount: number; incomeId?: string; source?: string }) {
  const [amount, setAmount] = useState(String(p.amount / 100))
  const [mode, setMode] = useState("smart")
  const [stId, setStId] = useState<string | null>(null)
  const [vals, setVals] = useState<any>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const sts = useLoad(() => L.strategies()) || []
  const total = toMinor(amount)
  useEffect(() => {
    if (total <= 0) return
    L.suggestAllocation(total, mode, stId ? sts.find((s: any) => s.id === stId) : undefined).then((r: any) => {
      const o: any = {}
      PILLARS.forEach((k: string) => (o[k] = String(r.amounts[k] / 100)))
      setVals(o); setReasons(r.reasons); if (!stId) setStId(r.strategy.id)
    })
  }, [mode, stId, amount, sts.length])
  const sum = vals ? PILLARS.reduce((a: number, k: string) => a + toMinor(vals[k]), 0) : 0
  const save = async () => {
    if (sum > total) throw new Error("That's " + fmt(sum - total) + " more than the amount you're allocating.")
    const o: any = {}
    PILLARS.forEach((k: string) => (o[k] = toMinor(vals[k])))
    await L.allocate(o, p.incomeId, p.source ? "From " + p.source : null)
    bump()
  }
  return <Sheet title="Give it a purpose" onSave={save} saveLabel="Approve">
    <T s={14} c={C.dim}>This is a plan. Your account balances don't change until you actually move or spend the money.</T>
    <MoneyField label="Amount to allocate" cur="AED" value={amount} onChange={setAmount} big />
    <Segments value={mode} onPick={setMode} options={[{ id: "smart", label: "Smart" }, { id: "fixed", label: "Fixed %" }]} />
    <Chips scroll value={stId} onPick={setStId} options={sts.map((s: any) => ({ id: s.id, label: s.name }))} />
    {vals ? PILLARS.map((k: string) => <HStack key={k} spacing={12} padding={{ horizontal: 14, vertical: 8 }} background={C.coal as any} clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}>
      <Glyph icon={P[k].icon} bg={P[k].bg} size={36} />
      <VStack alignment="leading" spacing={0}>
        <T s={17}>{P[k].name}</T>
        <T s={13} c={C.dim}>{total > 0 ? Math.round((toMinor(vals[k]) / total) * 100) + "%" : ""}</T>
      </VStack>
      <Spacer />
      <VStack frame={{ width: 130 }}><Field label="" value={vals[k]} onChange={(x) => setVals(Object.assign({}, vals, { [k]: x }))} kb="decimalPad" /></VStack>
    </HStack>) : null}
    <HStack>
      <T s={15} c={sum === total ? C.green : sum > total ? C.red : C.orange}>{sum === total ? "Fully allocated" : sum > total ? fmt(sum - total) + " over" : fmt(total - sum) + " left unassigned"}</T>
      <Spacer />
      {vals && sum !== total ? <Chip label="Rebalance" onTap={() => { const w = PILLARS.map((k: string) => toMinor(vals[k]) || 0); const sp = splitByWeights(total, w.some((x: number) => x > 0) ? w : [1, 1, 1, 1, 1]); const o: any = {}; PILLARS.forEach((k: string, i: number) => (o[k] = String(sp[i] / 100))); setVals(o) }} /> : null}
    </HStack>
    {reasons.length ? <Card><Label>Why this split</Label>{reasons.map((r, i) => <T key={i} s={15} c={C.dim}>{r}</T>)}</Card> : null}
    <T s={13} c={C.faint}>Close to decide later — the money stays in “To assign”.</T>
  </Sheet>
}

// Colour of an entry: by what it is for (need / want), or by kind. Six colours at most across the app.
export function txnColor(t: any): string {
  if (t.status === "pending") return C.orange
  if (t.kind === "income" || t.kind === "refund" || t.kind === "dividend") return C.green
  if (t.kind === "transfer" || t.kind === "opening" || t.kind === "adjust") return C.grey
  if (t.kind === "debt_payment" || t.kind === "loan_in") return C.orange
  if (t.kind === "invest_buy" || t.kind === "invest_sell") return C.gold
  const sp = t.splits || []
  if (sp.length && sp.every((s: any) => s.cls === "want")) return C.purple
  if (sp.length && sp.every((s: any) => s.cls === "need")) return C.teal
  return C.grey
}
// One transaction row: icon, merchant, category · account, amount. Money in is green with a +; spending is plain white.
export function txnRow(t: any, onTap: () => void) {
  const k = KIND[t.kind] || KIND.expense
  const sp = t.splits || []
  const cats = sp.map((s: any) => s.item || s.cat).filter(Boolean)
  const icon = t.status === "pending" ? "questionmark" : t.kind === "expense" && sp.length && sp[0].icon ? sp[0].icon : k.icon
  const title = t.merchant || (t.kind === "transfer" ? "Transfer" : k.name)
  const what = t.status === "pending" ? "Unconfirmed" : cats.length ? cats.slice(0, 2).join(", ") : t.kind === "expense" ? "No category" : k.name
  const sub = [what, t.account].filter(Boolean).join(" · ")
  const inflow = t.amount > 0 && t.kind !== "transfer" && t.kind !== "opening"
  const right = (inflow ? "+" : "") + fmt(Math.abs(t.amount)) + (t.currency !== "AED" ? " " + t.currency : "")
  return <Row key={t.id} icon={icon} iconBg={txnColor(t)} title={title} sub={sub} right={right} rightColor={inflow ? C.green : t.kind === "transfer" ? C.dim : C.cream} dot={t.status === "pending" || (!t.reviewed && t.status === "posted")} onTap={onTap} />
}
export { money }

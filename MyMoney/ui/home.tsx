// The three everyday tabs: Home (dashboard), Activity (transactions + inbox), Plan (pillars, strategy, budgets, bills).
// Layout rules (see reports/Finance app UI design patterns.md): one number first, then the review inbox, then a few
// cards in a fixed order, each opening one screen. Grey cards, white text, colour only where it means something.
import { VStack, HStack, ZStack, Text, Image, Button, Spacer, ScrollView, RoundedRectangle, NavigationLink, Widget, useState } from "scripting"
import { C, P, T, Label, Big, Glyph, Card, Bar, Chip, Chips, Segments, Pill, Row, Divider, Head, Empty, Page, Field, EntityForm, tint, glass, tap, anim, useLoad, open, guard, bump } from "./theme"
import { TxnForm, AllocateSheet, txnRow, txnColor } from "./txn"
import { GoalsPage, DebtsPage, InvestPage, AccountPage, InsightsPage, SetupPage, BankCheck, enableCloudBackup } from "./more"

declare const Storage: any
import * as _c1 from "../core/money"
const { fmt, fmtShort, PILLARS, startOfMonth, startOfDay, dayLabel, monthName, DAY } = _c1 as any
import * as L_ from "../core/ledger"
const L: any = L_
import * as _c2 from "../core/insights"
const { monthly, insights, dailySpend, widgetData } = _c2 as any
import * as _c3 from "../core/capture"
const { balanceChecks, captureStats } = _c3 as any
import * as _b1 from "../core/backup"
const { backupStatus } = _b1 as any

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const plainPillar = (k: string) => P[k].name

// One pillar: what is left, its controls, and only its own history.
function PillarPage(p: { k: string }) {
  const k = p.k, d0 = P[k]
  const d = useLoad(async () => ({
    ps: await L.pillarState(), hist: await L.pillarHistory(k), goals: k === "savings" ? await L.goals() : [],
    tx: k === "savings" ? [] : await L.listTxns(k === "needs" ? { cls: "need", limit: 60 } : k === "wants" ? { cls: "want", limit: 60 } : { kinds: k === "debt" ? ["debt_payment", "loan_in"] : ["invest_buy", "invest_sell", "dividend"], limit: 60 }),
  }))
  if (!d) return <Page inline title={d0.name} />
  const ps = d.ps, others = [{ id: "none", label: "Unassigned" }].concat(PILLARS.filter((x: string) => x !== k).map((x: string) => ({ id: x, label: P[x].name })))
  const move = (dir: number) => open(<EntityForm title={dir > 0 ? "Add to " + d0.name : "Take from " + d0.name} intro="Plan money only. Nothing moves between real accounts." fields={[{ key: "other", label: dir > 0 ? "Take it from" : "Send it to", type: "choice", options: others }, { key: "amount", label: "Amount", type: "money", required: true }]} onSave={(v) => dir > 0 ? L.movePillar(v.other, k, v.amount) : L.movePillar(k, v.other, v.amount)} />)
  const main = k === "savings" ? ps.assigned[k] : ps.left[k]
  return <Page inline title={d0.name}>
    <VStack alignment="leading" spacing={4} padding={{ top: 8 }}>
      <Label>{k === "savings" ? "Set aside" : main < 0 ? "Over plan" : "Left to use"}</Label>
      <Big v={main} size={48} c={main < 0 ? C.red : C.cream} cur="AED" />
      <T s={15} c={C.dim}>{"Assigned " + fmt(ps.assigned[k]) + " · " + (k === "savings" ? "in goals " : k === "debt" ? "repaid " : k === "invest" ? "invested " : "spent ") + fmt(ps.used[k])}</T>
    </VStack>
    <Card tint={d0.bg} icon={d0.icon}><Bar pct={ps.assigned[k] > 0 ? ps.used[k] / ps.assigned[k] : 0} color={main < 0 ? C.red : d0.light} h={6} /><T s={13} c={C.dim}>{ps.assigned[k] > 0 ? Math.round((ps.used[k] / ps.assigned[k]) * 100) + "% used" : "Nothing assigned yet"}</T></Card>
    <HStack spacing={8}>
      <Chip label="Add" icon="plus" onTap={() => move(1)} />
      <Chip label="Take out" icon="minus" onTap={() => move(-1)} />
      <Spacer />
      {k === "needs" || k === "wants" ? <Chip label="Spend" icon="arrow.up.right" onTap={() => open(<TxnForm initial={{ kind: "expense", cls: k === "needs" ? "need" : "want" }} />)} /> : null}
    </HStack>
    {k === "savings" ? <Card><NavigationLink destination={<GoalsPage />}><Row icon="arrow.down.to.line" iconBg={C.green} title="Savings goals" sub="Reserve, release, spend" chevron /></NavigationLink>{d.goals.map((g: any) => <VStack key={g.id} spacing={0}><Divider /><Row title={g.name} sub={g.target ? Math.round((g.saved / g.target) * 100) + "% of " + fmt(g.target) : "No target"} right={fmt(g.saved)} /></VStack>)}</Card> : null}
    {k === "debt" ? <Card><NavigationLink destination={<DebtsPage />}><Row icon="creditcard.fill" iconBg={C.orange} title="Your debts" sub="Repay, add fees, edit" chevron /></NavigationLink></Card> : null}
    {k === "invest" ? <Card><NavigationLink destination={<InvestPage />}><Row icon="chart.line.uptrend.xyaxis" iconBg={C.gold} title="Your investments" sub="Buy, sell, update value" chevron /></NavigationLink></Card> : null}
    {d.tx.length ? <VStack alignment="leading" spacing={8}><Head title="History" /><Card pad={0}><VStack spacing={0} padding={{ horizontal: 14 }}>{d.tx.map((t: any, i: number) => <VStack key={t.id} spacing={0}>{i ? <Divider /> : null}{txnRow(t, () => open(<TxnForm id={t.group_id || t.id} />))}</VStack>)}</VStack></Card></VStack> : null}
    {d.hist.length ? <VStack alignment="leading" spacing={8}><Head title="Plan changes" /><Card pad={0}><VStack spacing={0} padding={{ horizontal: 14 }}>{d.hist.map((h: any, i: number) => <VStack key={h.id} spacing={0}>{i ? <Divider /> : null}<Row title={h.note || (h.source ? "From " + h.source : h.amount > 0 ? "Assigned" : "Removed")} sub={dayLabel(h.ts)} right={fmt(h.amount, { sign: true })} rightColor={h.amount < 0 ? C.dim : C.cream} /></VStack>)}</VStack></Card></VStack> : null}
  </Page>
}

// Cumulative spending this month, one thin bar per day. Past days white (orange when ahead of an even pace);
// future days show the even pace as dark stubs, so the gap between the two is the story.
function PaceChart(p: { days: any[]; planned: number; today: number }) {
  const H = 76
  let cum = 0
  const pts = p.days.map((d: any, i: number) => { if (i <= p.today) cum += d.v; return i <= p.today ? cum : null })
  const n = p.days.length, total = cum
  const ideal = (i: number) => (p.planned * (i + 1)) / n
  const max = Math.max(1, p.planned, total) * 1.05
  return <VStack alignment="leading" spacing={6}>
    <HStack alignment="bottom" spacing={2} frame={{ maxWidth: "infinity", height: H }}>
      {p.days.map((d: any, i: number) => {
        const past = i <= p.today, v = past ? (pts[i] as number) : p.planned > 0 ? ideal(i) : 0
        const ahead = past && p.planned > 0 && v > ideal(i) * 1.05
        return <RoundedRectangle key={i} cornerRadius={2} fill={(past ? (ahead ? C.red : C.cream) : "rgba(255,255,255,0.10)") as any} frame={{ maxWidth: "infinity", height: Math.max(3, (v / max) * H) }} />
      })}
    </HStack>
    <HStack><T s={11} c={C.faint}>1</T><Spacer /><T s={11} c={C.faint}>Today</T><Spacer /><T s={11} c={C.faint}>{String(n)}</T></HStack>
  </VStack>
}

// One pillar on Home: its colour as a wash on glass, a large faint crystal icon behind, what is left, a thin bar.
function PillarCard(p: { k: string; ps: any; big?: boolean }) {
  const k = p.k, d = P[k], ps = p.ps, asg = ps.assigned[k], used = ps.used[k]
  const left = k === "savings" ? asg : ps.left[k], over = left < 0
  const dayFrac = (new Date().getDate() - 0.5) / new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()
  const label = k === "savings" ? "set aside" : k === "debt" ? "left to pay" : k === "invest" ? "to invest" : over ? "over" : "left"
  return <NavigationLink destination={<PillarPage k={k} />}>
    <Card tint={d.bg} icon={d.icon} pad={p.big ? 16 : 14}>
      <VStack alignment="leading" spacing={p.big ? 4 : 2} contentShape="rect">
        <T s={13} c={C.dim}>{d.name + " · " + label}</T>
        <T s={p.big ? 36 : 26} w="semibold" c={over ? C.red : C.cream} lines={1}>{fmt(Math.abs(left), { round: true })}</T>
        <Bar pct={asg > 0 ? used / asg : 0} color={over ? C.red : d.light} h={5} tick={p.big && (k === "needs" || k === "wants") ? dayFrac : undefined} />
        {p.big ? <T s={12} c={C.dim}>{fmt(used, { round: true }) + " used of " + fmt(asg, { round: true })}</T> : null}
      </VStack>
    </Card>
  </NavigationLink>
}

export function Home(p: { go: (tab: number) => void }) {
  const [hide, setHide] = useState(false)
  const d = useLoad(async () => {
    const now = Date.now(), from = startOfMonth(now), next = startOfMonth(now, 1)
    const o0 = await L.snapshot()
    try { Storage.set("mm_safe", o0.spendable, { shared: true }); Storage.set("mm_w", await widgetData(now), { shared: true }); Widget.reloadAll() } catch (e) {}
    const flow = await L.periodFlow(from, next), bud = await L.budgets(from, next)
    const planned = (flow.allocated.needs || 0) + (flow.allocated.wants || 0) || bud.reduce((a: number, b: any) => a + b.amount, 0)
    return { o: o0, st: await L.activeStrategy(), flow, planned, days: await dailySpend(from, next), up: await L.upcoming(21), ins: await insights(from, now + DAY), bc: await balanceChecks(), bk: await backupStatus(), cap: await captureStats(), inbox: await L.listTxns({ inbox: true, limit: 3 }) }
  })
  if (!d) return <Page />
  const { o, st, flow } = d, ps = o.pillars
  const now = new Date(), today = now.getDate() - 1, n = d.days.length, left = Math.max(1, n - today)
  const idealNow = d.planned > 0 ? (d.planned * (today + 1)) / n : 0
  const pace = idealNow > 0 ? Math.round((flow.spent / idealNow - 1) * 100) : null
  const paceText = pace == null ? "" : pace > 5 ? pace + "% ahead of pace" : pace < -5 ? Math.abs(pace) + "% under pace" : "On pace"
  const paceColor = pace == null ? C.dim : pace > 5 ? C.red : C.green
  const edit = (t: any) => open(<TxnForm id={t.group_id || t.id} />)
  return <Page>
    <HStack padding={{ top: 6 }} spacing={8}>
      <T s={17} w="semibold">{MONTHS[now.getMonth()]}</T>
      <Spacer />
      <Chip label={st.name} onTap={() => p.go(2)} />
      {o.inbox > 0 ? <Button action={() => { tap(); p.go(1) }} buttonStyle="plain"><HStack padding={{ horizontal: 12 }} frame={{ minHeight: 36 }} background={glass() as any} clipShape="capsule"><T s={15} w="semibold" c={C.yellow}>{o.inbox + " to review"}</T></HStack></Button> : null}
    </HStack>

    <Button action={() => { tap(); anim(() => setHide(!hide)) }} buttonStyle="plain">
      <VStack spacing={2} padding={{ vertical: 12 }} frame={{ maxWidth: "infinity" }}>
        <HStack spacing={6}><Label>Safe to spend</Label><Image systemName={hide ? "eye.slash" : "eye"} font={12} foregroundStyle={C.faint as any} /></HStack>
        {hide ? <Text font={64} fontWeight="semibold" foregroundStyle={C.faint as any}>••••</Text> : <Big v={o.spendable} size={66} c={o.spendable < 0 ? C.red : C.cream} cur="AED" />}
        {hide ? <T s={15} c={C.dim}>Tap to show</T> : o.spendable > 0
          ? <HStack spacing={4}><T s={15} w="semibold">{fmt(Math.floor(o.spendable / left), { round: true }) + " a day"}</T><T s={15} c={C.dim}>{"for the next " + left + (left === 1 ? " day" : " days")}</T></HStack>
          : <T s={15} c={C.dim}>More is set aside than you hold. Check Plan.</T>}
      </VStack>
    </Button>

    <Card onTap={() => p.go(1)}>
      <HStack><Label>Spent this month</Label><Spacer />{paceText ? <HStack padding={{ horizontal: 9, vertical: 3 }} background={tint(paceColor === C.green ? "#5FB68A" : paceColor === C.red ? "#D9776A" : "#C9A46B", 0.2) as any} clipShape="capsule"><T s={12} w="semibold" c={paceColor}>{paceText}</T></HStack> : null}</HStack>
      <HStack alignment="lastTextBaseline" spacing={6}><T s={30} w="semibold">{fmt(flow.spent, { round: true })}</T>{d.planned > 0 ? <T s={15} c={C.dim}>{"of " + fmt(d.planned, { round: true }) + " planned"}</T> : <T s={15} c={C.dim}>AED</T>}</HStack>
      <PaceChart days={d.days} planned={d.planned} today={today} />
    </Card>

    {d.inbox.length ? <Card pad={0}>
      <VStack spacing={0} padding={{ horizontal: 16, top: 6, bottom: 4 }}>
        <HStack frame={{ minHeight: 44 }}><T s={17} w="semibold">To review</T><T s={17} c={C.dim}>{" " + o.inbox}</T><Spacer /><Button action={() => p.go(1)} buttonStyle="plain"><T s={15} c={C.accent}>Review all</T></Button></HStack>
        {d.inbox.map((t: any) => <VStack key={t.id} spacing={0}><Divider />{txnRow(t, () => edit(t))}</VStack>)}
      </VStack>
    </Card> : null}

    {d.bc.map((c: any) => <BankCheck key={c.account.id} c={c} />)}
    {!d.cap.n ? <NavigationLink destination={<SetupPage />}><Card>
      <HStack spacing={12}><Glyph icon="bolt.fill" bg={C.orange} /><VStack alignment="leading" spacing={2}><T s={17} w="semibold">Connect payment capture</T><T s={13} c={C.dim}>No bank message has reached the app yet. 4 steps in Setup.</T></VStack><Spacer /><Image systemName="chevron.right" font={13} foregroundStyle={C.faint as any} /></HStack>
    </Card></NavigationLink> : null}
    {!d.bk.on && d.bk.txns >= 5 ? <Card onTap={() => { enableCloudBackup(true).catch(() => {}) }}>
      <HStack spacing={12}><Glyph icon="icloud.fill" bg={C.accent} /><VStack alignment="leading" spacing={2}><T s={17} w="semibold">Back up to iCloud Drive</T><T s={13} c={C.dim}>Your history lives only on this phone. Tap to keep a daily copy.</T></VStack></HStack>
    </Card> : null}
    {ps.toAssign > 0 ? <Card onTap={() => open(<AllocateSheet amount={ps.toAssign} />)}>
      <HStack spacing={12}><Glyph icon="tray.and.arrow.down.fill" bg={C.accent} /><VStack alignment="leading" spacing={1}><Label>Waiting for a purpose</Label><T s={20} w="semibold">{fmt(ps.toAssign) + " AED"}</T></VStack><Spacer /><T s={17} c={C.accent}>Assign</T></HStack>
    </Card> : null}

    <Head title="Your plan" action="Move money" onAction={() => p.go(2)} />
    {PILLARS.every((k: string) => ps.assigned[k] === 0 && ps.used[k] === 0)
      ? <Card><T s={15} c={C.dim}>When money comes in, give it a purpose: needs, wants, savings, debt or investments.</T></Card>
      : <VStack spacing={10}>
        <PillarCard k="needs" ps={ps} big />
        <HStack spacing={10}><PillarCard k="wants" ps={ps} /><PillarCard k="savings" ps={ps} /></HStack>
        <HStack spacing={10}><PillarCard k="debt" ps={ps} /><PillarCard k="invest" ps={ps} /></HStack>
      </VStack>}

    {d.up.length ? <Card pad={0}>
      <VStack spacing={0} padding={{ horizontal: 16, top: 6, bottom: 4 }}>
        <HStack frame={{ minHeight: 44 }}><T s={17} w="semibold">Coming up</T><Spacer /><Button action={() => p.go(2)} buttonStyle="plain"><T s={17} c={C.accent}>Plan</T></Button></HStack>
        {d.up.slice(0, 4).map((u: any) => <VStack key={u.type + u.id} spacing={0}><Divider /><Row icon={u.type === "debt" ? "creditcard.fill" : "calendar"} iconBg={u.type === "debt" ? C.orange : C.ash} title={u.name} sub={(u.due < Date.now() ? "Overdue · " : "") + dayLabel(u.due)} right={fmt(u.amount)} rightColor={u.due < Date.now() ? C.red : C.cream} /></VStack>)}
      </VStack>
    </Card> : null}

    <Card pad={0}>
      <VStack spacing={0} padding={{ horizontal: 16, top: 6, bottom: 4 }}>
        <HStack frame={{ minHeight: 44 }}><T s={17} w="semibold">Accounts</T><Spacer /><T s={15} c={C.dim}>{fmt(o.liquid, { round: true }) + (o.fx ? " est." : "")}</T></HStack>
        {o.accounts.map((a: any) => <VStack key={a.id} spacing={0}><Divider /><NavigationLink destination={<AccountPage id={a.id} />}><Row icon={a.type === "cash" ? "banknote.fill" : a.purpose === "save" ? "lock.fill" : "creditcard.fill"} iconBg={a.purpose === "save" ? C.green : C.ash} title={a.name} sub={a.currency !== "AED" ? a.currency : undefined} right={fmt(a.bal)} chevron /></NavigationLink></VStack>)}
      </VStack>
    </Card>

    <HStack spacing={12}>
      <NavigationLink destination={<InsightsPage />}><Card><Label>Net worth</Label><T s={20} w="semibold">{fmt(o.netWorth, { round: true })}</T></Card></NavigationLink>
      <NavigationLink destination={<DebtsPage />}><Card><Label>Debt</Label><T s={20} w="semibold" c={o.debt > 0 ? C.cream : C.green}>{fmt(o.debt, { round: true })}</T></Card></NavigationLink>
    </HStack>
    {d.ins.length ? <NavigationLink destination={<InsightsPage />}><Card><HStack alignment="top" spacing={12}><Glyph icon="lightbulb.fill" bg={C.gold} size={30} /><T s={15} c={C.dim}>{d.ins[0].text}</T></HStack></Card></NavigationLink> : null}
  </Page>
}

const FILTERS = [{ id: "all", label: "All" }, { id: "review", label: "To review" }, { id: "in", label: "Money in" }]
export function Activity() {
  const [q, setQ] = useState("")
  const [n, setN] = useState(60)
  const [f, setF] = useState("all")
  const d = useLoad(async () => ({
    count: await L.inboxCount(),
    list: f === "review" ? await L.listTxns({ inbox: true, limit: 200 }) : await L.listTxns({ limit: n, search: q || undefined, kinds: f === "in" ? ["income", "refund", "loan_in", "dividend", "invest_sell"] : undefined }),
  }), [q, n, f])
  const edit = (t: any) => open(<TxnForm id={t.group_id || t.id} />)
  const groups: any[] = []
  if (d) for (const t of d.list) {
    const key = startOfDay(t.ts)
    let g = groups[groups.length - 1]
    if (!g || g.key !== key) { g = { key, label: dayLabel(t.ts), rows: [], net: 0 }; groups.push(g) }
    g.rows.push(t)
    if (t.status === "posted" && (t.kind === "expense" || t.kind === "refund")) g.net += t.aed
  }
  return <Page title="Activity">
    <Field label="" value={q} onChange={setQ} prompt="Search merchant or note" />
    <Segments value={f} onPick={setF} options={FILTERS.map((x) => x.id === "review" && d && d.count ? { id: x.id, label: "To review · " + d.count } : x)} />
    {f === "review" && d && d.list.length ? <T s={13} c={C.dim}>Captured payments already count in your balances. Unconfirmed ones don't until you confirm them.</T> : null}
    {d && !d.list.length ? <Empty icon={f === "review" ? "checkmark.circle" : "list.bullet"} title={f === "review" ? "All caught up" : "Nothing here yet"} text={f === "review" ? "Every payment has a category." : "Tap + to record your first entry."} /> : null}
    {groups.map((g) => <VStack key={g.key} alignment="leading" spacing={6}>
      <HStack padding={{ horizontal: 4 }}><T s={13} w="semibold" c={C.dim}>{g.label}</T><Spacer />{g.net ? <T s={13} c={C.dim}>{fmt(g.net, { sign: g.net > 0 })}</T> : null}</HStack>
      <Card pad={0}><VStack spacing={0} padding={{ horizontal: 14 }}>{g.rows.map((t: any, i: number) => <VStack key={t.id} spacing={0}>{i ? <Divider /> : null}{txnRow(t, () => edit(t))}</VStack>)}</VStack></Card>
    </VStack>)}
    {d && f !== "review" && d.list.length >= n ? <Pill label="Show more" bg={C.ash} wide onTap={() => setN(n + 60)} /> : null}
  </Page>
}

const cadences = [{ id: "monthly", label: "Monthly" }, { id: "weekly", label: "Weekly" }, { id: "yearly", label: "Yearly" }, { id: "once", label: "One-off" }]
const clsOpts = [{ id: "need", label: "Need" }, { id: "want", label: "Want" }]
const pillarOpts = (none: string) => [{ id: "none", label: none }].concat(PILLARS.map((k: string) => ({ id: k, label: P[k].name, color: P[k].bg })))

export function Plan() {
  const d = useLoad(async () => {
    const now = Date.now(), from = startOfMonth(now)
    return { ps: await L.pillarState(), sts: await L.strategies(), st: await L.activeStrategy(), flow: await L.periodFlow(from, now + DAY), budgets: await L.budgets(from, startOfMonth(now, 1)), bills: await L.commitments(), exp: await L.expectedIncome(), hist: await L.allocHistory(25), accts: await L.accounts(false), cats: await L.categories(false) }
  })
  if (!d) return <Page title="Plan" />
  const { ps, st } = d
  const totalAl = PILLARS.reduce((a: number, k: string) => a + (d.flow.allocated[k] || 0), 0)
  const stFields = [{ key: "name", label: "Name", type: "text", required: true }].concat(PILLARS.map((k: string) => ({ key: k, label: P[k].name + " %", type: "int" })) as any)
  const pickAcct = async (title: string) => { const i = await Dialog.actionSheet({ title, actions: d.accts.map((a: any) => ({ label: a.name + " · " + fmt(a.bal) })) }); return i == null || i < 0 ? null : d.accts[i] }
  const billFields = [{ key: "name", label: "Name", type: "text", required: true }, { key: "amount", label: "Amount", type: "money", required: true }, { key: "cls", label: "This is a", type: "choice", options: clsOpts }, { key: "cadence", label: "Repeats", type: "choice", options: cadences }, { key: "next_due", label: "Next due", type: "date" },
    { key: "category_id", label: "Category", type: "choice", def: "c_bills", options: d.cats.filter((c: any) => !c.parent_id).map((c: any) => ({ id: c.id, label: c.name })) }]
  return <Page title="Plan">
    <Label>Strategy</Label>
    <Chips value={st.id} options={d.sts.map((s: any) => ({ id: s.id, label: s.name }))} onPick={async (id) => {
      const s = d.sts.find((x: any) => x.id === id)
      if (id !== st.id && (await Dialog.confirm({ title: "Switch to " + s.name + "?", message: "Future suggestions will use " + PILLARS.map((k: string) => s[k] + "%").join(" / ") + ". Past allocations stay as they are." }))) guard(() => L.setStrategy(id))
    }} />
    <Card>
      <T s={14} c={C.dim}>{st.note || "Your own strategy."}</T>
      <HStack spacing={3} frame={{ height: 34 }} clipShape="capsule">
        {PILLARS.filter((k: string) => st[k] > 0).map((k: string) => <ZStack key={k} frame={{ width: Math.max(26, st[k] * 3), height: 34 }} background={P[k].bg}><Text font={12} fontWeight="heavy" foregroundStyle={P[k].fg}>{st[k] + "%"}</Text></ZStack>)}
      </HStack>
      <HStack spacing={8}>
        <Chip label="Edit" icon="slider.horizontal.3" onTap={() => open(<EntityForm title={st.name} fields={stFields} initial={st} onSave={(v) => L.saveStrategy(v)} onDelete={d.sts.length > 1 ? () => L.deleteStrategy(st.id).then(() => L.setStrategy(d.sts.find((s: any) => s.id !== st.id).id)) : undefined} />)} />
        <Chip label="New strategy" icon="plus" onTap={() => open(<EntityForm title="New strategy" fields={stFields} initial={{ needs: 50, wants: 10, savings: 15, debt: 15, invest: 10 }} onSave={(v) => L.saveStrategy(Object.assign(v, { id: undefined }))} />)} />
      </HStack>
    </Card>

    <Head title="The five pillars" action="Move money" onAction={() => open(<EntityForm title="Move plan money" intro="Shift money between purposes. Nothing moves between real accounts." fields={[{ key: "from", label: "From", type: "choice", options: pillarOpts("Unassigned") }, { key: "to", label: "To", type: "choice", options: pillarOpts("Unassigned"), def: "needs" }, { key: "amount", label: "Amount", type: "money", required: true }]} onSave={(v) => L.movePillar(v.from, v.to, v.amount)} />)} />
    {ps.toAssign !== 0 ? <Card bg={ps.toAssign > 0 ? C.yellow : C.red} onTap={() => ps.toAssign > 0 ? open(<AllocateSheet amount={ps.toAssign} />) : undefined}>
      <HStack><VStack alignment="leading" spacing={0}><Label c={C.inkSoft}>{ps.toAssign > 0 ? "To assign" : "Assigned more than you have"}</Label><Big v={ps.toAssign} size={34} c={C.ink} /></VStack><Spacer /><Glyph icon="arrow.right" bg={C.ink} fg={C.yellow} /></HStack>
    </Card> : null}
    {PILLARS.map((k: string) => <Card key={k} r={24} pad={14}>
      <HStack spacing={12}>
        <Glyph icon={P[k].icon} bg={P[k].bg} fg={P[k].fg} size={40} />
        <VStack alignment="leading" spacing={1}><T s={17} w="bold">{P[k].name}</T><T s={12} c={C.dim}>{"Target " + st[k] + "% · this month " + (totalAl > 0 ? Math.round(((d.flow.allocated[k] || 0) / totalAl) * 100) : 0) + "%"}</T></VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={1}><T s={19} w="heavy" c={ps.left[k] < 0 ? C.red : C.cream}>{fmt(ps.left[k])}</T><T s={12} c={C.dim}>{k === "savings" ? "not yet in a goal" : "left"}</T></VStack>
      </HStack>
      <Bar pct={ps.assigned[k] > 0 ? ps.used[k] / ps.assigned[k] : 0} color={P[k].bg} />
      <T s={12} c={C.dim}>{"Assigned " + fmt(ps.assigned[k]) + " · " + (k === "savings" ? "reserved in goals " : k === "debt" ? "repaid " : k === "invest" ? "invested " : "spent ") + fmt(ps.used[k])}</T>
    </Card>)}

    <Head title="Budgets" action="Set" onAction={async () => {
      const tops = d.cats.filter((c: any) => !c.parent_id)
      const i = await Dialog.actionSheet({ title: "Monthly budget for", actions: tops.map((c: any) => ({ label: c.name })) })
      if (i == null || i < 0) return
      const v = await Dialog.prompt({ title: tops[i].name + " per month", placeholder: "0 removes the budget", keyboardType: "decimalPad" } as any)
      if (v != null) guard(() => L.setBudget(tops[i].id, Math.round(parseFloat(v) * 100) || 0))
    }} />
    {d.budgets.length ? d.budgets.map((b: any) => <VStack key={b.category_id} alignment="leading" spacing={6}>
      <HStack><T s={15}>{b.name}</T><Spacer /><T s={15} c={b.spent > b.amount ? C.red : C.dim}>{fmt(Math.round(b.spent), { round: true }) + " / " + fmt(b.amount, { round: true })}</T></HStack>
      <Bar pct={b.spent / b.amount} color={b.spent > b.amount ? C.red : b.spent / b.amount > (new Date().getDate() / 30) * 1.2 ? C.orange : b.cls === "want" ? C.purple : C.teal} tick={(new Date().getDate() - 0.5) / new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()} />
    </VStack>) : <T s={14} c={C.dim}>Optional monthly limits per category. A budget warns; it never blocks.</T>}

    <Head title="Bills & subscriptions" action="Add" onAction={() => open(<EntityForm title="New commitment" fields={billFields} onSave={(v) => L.saveCommitment(v)} />)} />
    {d.bills.map((b: any) => <HStack key={b.id}>
      <Row icon={b.cadence === "once" ? "calendar" : "repeat"} iconBg={b.cls === "want" ? C.red : C.blue} title={b.name} sub={(b.next_due ? dayLabel(b.next_due) : "No date") + " · " + b.cadence} right={fmt(b.amount)} onTap={() => open(<EntityForm title={b.name} fields={billFields} initial={b} onSave={(v) => L.saveCommitment(v)} onDelete={() => L.deleteCommitment(b.id)} />)} />
      <Chip label="Paid" icon="checkmark" onTap={async () => { const a = await pickAcct("Paid " + b.name + " from"); if (a) guard(() => L.payCommitment(b, a.id)) }} />
    </HStack>)}
    {!d.bills.length ? <T s={14} c={C.dim}>Rent, bills, subscriptions. Nothing is marked paid until you say so.</T> : null}

    <Head title="Expected income" action="Add" onAction={() => open(<EntityForm title="Expected income" intro="Money you're waiting for. It isn't counted anywhere until it arrives." fields={[{ key: "source", label: "From", type: "text", required: true }, { key: "amount", label: "Amount (AED)", type: "money", required: true }, { key: "due", label: "Expected date", type: "date" }]} onSave={(v) => L.saveExpected(v)} />)} />
    {d.exp.map((e: any) => <HStack key={e.id}>
      <Row icon="hourglass" iconBg={C.ash} title={e.source} sub={e.due ? dayLabel(e.due) : "No date"} right={fmt(e.amount)} onTap={async () => { if (await Dialog.confirm({ title: "Remove " + e.source + "?", message: "It was only an expectation; no money is affected." })) guard(() => L.deleteExpected(e.id)) }} />
      <Chip label="Received" icon="checkmark" on color={C.green} onTap={async () => { const a = await pickAcct("Received into"); if (!a) return; let id: any; if (await guard(async () => { id = await L.receiveExpected(e, a.id) })) open(<AllocateSheet amount={e.amount} incomeId={id} source={e.source} />) }} />
    </HStack>)}

    <Head title="Allocation history" />
    {d.hist.map((h: any) => <Row key={h.id} icon={P[h.pillar].icon} iconBg={P[h.pillar].bg} title={P[h.pillar].name} sub={dayLabel(h.ts) + (h.note ? " · " + h.note : h.source ? " · " + h.source : "")} right={fmt(h.amount, { sign: true })} rightColor={h.amount < 0 ? C.red : C.cream} />)}
  </Page>
}

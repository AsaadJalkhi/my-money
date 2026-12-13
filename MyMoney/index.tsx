// My Money — app shell: custom tab bar, first-run setup, optional lock.
import { Navigation, NavigationStack, Script, VStack, HStack, ZStack, Text, Image, Button, Circle, Spacer, useState, useEffect } from "scripting"
import { C, T, Label, Big, Glyph, Card, Chip, Chips, Pill, Row, Divider, Head, Page, tap, anim, useLoad, open, guard, bump } from "./ui/theme"
import { Home, Activity, Plan } from "./ui/home"
import { More, newAccount, scanReceipt } from "./ui/more"
import { TxnForm } from "./ui/txn"
import * as _c1 from "./core/db"
const { getSetting, setSetting } = _c1 as any
import * as _c2 from "./core/money"
const { toMinor, fmt } = _c2 as any
import * as L_ from "./core/ledger"
const L: any = L_
import * as _b1 from "./core/backup"
const { autoBackup, syncReminders } = _b1 as any

declare const LocalAuth: any, Pasteboard: any

const PRESETS = [["Mashreq", "bank", "spend", "mashreq"], ["Wio Main", "bank", "spend", "wio"], ["Wio Savings", "bank", "save", ""], ["BOTIM Money", "wallet", "spend", "botim"], ["PayPal", "wallet", "spend", "paypal"], ["Cash", "cash", "spend", ""], ["Cash Savings", "cash", "save", ""]]

function Welcome(p: { done: () => void }) {
  const d = useLoad(async () => ({ accts: await L.accounts(false), sts: await L.strategies(), st: await L.activeStrategy() }))
  const have = d ? d.accts.map((a: any) => a.name) : []
  const add = async (x: string[]) => {
    const cur = x[0] === "PayPal" ? "USD" : "AED"
    const v = await Dialog.prompt({ title: x[0], message: "How much is in it right now? (" + cur + ")", placeholder: "0.00", keyboardType: "decimalPad" } as any)
    if (v == null) return
    guard(() => L.saveAccount({ name: x[0], type: x[1], purpose: x[2], match: x[3], currency: cur, opening: toMinor(v) }))
  }
  return <Page>
    <VStack alignment="leading" spacing={8} padding={{ top: 24 }}>
      <Glyph icon="leaf.fill" bg="#5E8BD6" size={52} />
      <T s={34} w="bold">My Money</T>
      <T s={17} c={C.dim}>Every dirham has a place, a purpose and a history. Start with where your money is right now; everything can be changed later.</T>
    </VStack>
    <Head title="Your accounts" />
    <Chips value={null} onPick={(n) => add(PRESETS.find((x) => x[0] === n)!)} options={PRESETS.filter((x) => have.indexOf(x[0]) < 0).map((x) => ({ id: x[0], label: x[0], icon: "plus" }))} />
    <Chip label="Something else" icon="plus" onTap={newAccount} />
    {d && d.accts.length ? <Card pad={0}><VStack spacing={0} padding={{ horizontal: 14 }}>{d.accts.map((a: any, i: number) => <VStack key={a.id} spacing={0}>{i ? <Divider /> : null}<Row icon={a.type === "cash" ? "banknote.fill" : "creditcard.fill"} iconBg={a.purpose === "save" ? C.green : C.ash} title={a.name} sub={a.type} right={fmt(a.bal)} rightSub={a.currency} /></VStack>)}</VStack></Card> : null}
    <Head title="Your strategy" />
    {d ? <Chips value={d.st.id} onPick={(id) => guard(() => L.setStrategy(id))} options={d.sts.map((s: any) => ({ id: s.id, label: s.name }))} /> : null}
    {d ? <T s={15} c={C.dim}>{d.st.note + " Needs " + d.st.needs + "% · Wants " + d.st.wants + "% · Savings " + d.st.savings + "% · Debt " + d.st.debt + "% · Investments " + d.st.invest + "%"}</T> : null}
    <T s={15} c={C.dim}>Debts, savings goals, bills and payment capture are under More and Plan whenever you're ready.</T>
    <Pill label={have.length ? "Start" : "Skip for now"} wide onTap={p.done} />
  </Page>
}

// Floating tab bar in the iOS 26 style: a Liquid Glass capsule with four tabs (the open one lit), and the one
// primary action (+) beside it as an off-white circle.
declare const UIGlass: any
const glassy = (shape: any) => { try { return typeof UIGlass !== "undefined" ? { glass: UIGlass.regular().interactive(), shape } : true } catch (e) { return true } }
function TabBar(p: { tab: number; go: (i: number) => void }) {
  const item = (i: number, icon: string, label: string) => <Button key={i} action={() => { tap(); anim(() => p.go(i)) }} buttonStyle="plain">
    <VStack spacing={2} frame={{ width: 66, height: 50 }} background={(p.tab === i ? "rgba(255,255,255,0.14)" : "clear") as any} clipShape="capsule">
      <Image systemName={icon} font={19} fontWeight="medium" foregroundStyle={(p.tab === i ? C.cream : C.dim) as any} />
      <Text font={10} fontWeight="semibold" foregroundStyle={(p.tab === i ? C.cream : C.dim) as any}>{label}</Text>
    </VStack>
  </Button>
  return <HStack spacing={12} padding={{ horizontal: 16, bottom: 4 }}>
    <HStack spacing={0} padding={{ horizontal: 6 }} frame={{ height: 62 }} glassEffect={glassy("capsule") as any}>
      {item(0, "house.fill", "Home")}
      {item(1, "list.bullet", "Activity")}
      {item(2, "chart.pie.fill", "Plan")}
      {item(3, "ellipsis", "More")}
    </HStack>
    <Spacer />
    <Button action={() => { tap("big"); open(<TxnForm />) }} buttonStyle="plain">
      <ZStack frame={{ width: 62, height: 62 }} background={C.cream as any} clipShape="circle" shadow={{ color: "rgba(0,0,0,0.45)", radius: 14, y: 6 }}>
        <Image systemName="plus" font={26} fontWeight="regular" foregroundStyle={C.ink as any} />
      </ZStack>
    </Button>
  </HStack>
}

function Root() {
  const dismiss = Navigation.useDismiss()
  const [tab, setTab] = useState(0)
  const [boarded, setBoarded] = useState<any>(null)
  const [err, setErr] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    setErr(null)
    getSetting("onboarded", false).then((v: any) => { if (live) setBoarded(!!v) }).catch((e: any) => { if (live) setErr(String(e && e.message ? e.message : e)) })
    const t = setTimeout(() => { if (live) setErr((x: any) => x || "slow") }, 6000)
    return () => { live = false; clearTimeout(t) }
  }, [tick])
  useEffect(() => { // opened from the widget: go straight to quick add or receipt scan
    if (!boarded) return
    // housekeeping in the background: a daily backup and fresh bill reminders. Neither can block the app.
    autoBackup(false).then((r: any) => { if (r) bump() }).catch(() => {})
    syncReminders().catch(() => {})
    const q: any = Script.queryParameters || {}
    if (q.add) setTimeout(() => open(<TxnForm />), 400)
    else if (q.scan) setTimeout(() => scanReceipt(true), 400)
  }, [boarded])
  // Never a dead black screen: while opening (or if opening fails) there is always a way out and a reason.
  if (boarded === null) return <VStack spacing={16} padding={24} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={C.ink as any}>
    <T s={34} w="bold">My Money</T>
    <T s={15} c={C.dim} align="center">{!err ? "Opening your ledger…" : err === "slow" ? "The database is taking unusually long to open." : "The database could not be opened:"}</T>
    {err && err !== "slow" ? <T s={13} c={C.yellow} align="center">{err}</T> : null}
    {err ? <Pill label="Try again" onTap={() => setTick(tick + 1)} /> : null}
    {err && err !== "slow" ? <Pill label="Copy error" bg={C.ash} onTap={() => Pasteboard.setString(err)} /> : null}
    <Pill label="Close" bg={C.ash} onTap={() => dismiss()} />
  </VStack>
  if (!boarded) return <NavigationStack preferredColorScheme="dark"><Welcome done={async () => { await setSetting("onboarded", true); setBoarded(true); bump() }} /></NavigationStack>
  return <NavigationStack preferredColorScheme="dark" tint={C.accent as any}>
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={C.bg as any}
      safeAreaInset={{ bottom: { alignment: "center", spacing: 0, content: <TabBar tab={tab} go={setTab} /> } }}
      toolbar={{ topBarLeading: [<Button key="x" action={() => dismiss()}><Image systemName="xmark" fontWeight="bold" /></Button>] }} navigationBarTitleDisplayMode="inline">
      {tab === 0 ? <Home go={setTab} /> : tab === 1 ? <Activity /> : tab === 2 ? <Plan /> : <More />}
    </VStack>
  </NavigationStack>
}

async function run() {
  try {
    if (await getSetting("lock", false)) {
      const okay = await LocalAuth.authenticate("Unlock My Money", false)
      if (!okay) return Script.exit()
    }
  } catch (e) { console.error(String(e)) }
  await Navigation.present({ element: <Root />, modalPresentationStyle: "fullScreen" })
  Script.exit()
}
run()

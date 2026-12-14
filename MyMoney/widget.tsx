// Home-screen widget. Small: safe to spend, month bar, per-day amount, big add (bottom right) / scan.
// Medium adds a column: spent today + last 7 days, next bill, last captured payment, and a tall Add button on the right edge.
// The widget can't open the database: it reads "mm_w", saved by Home and by each captured payment (widgetData in core/insights.ts).
import { VStack, HStack, ZStack, Text, Image, Button, Link, Spacer, Capsule, RoundedRectangle, GeometryReader, Script, Widget } from "scripting"
import { ToggleRevealIntent } from "./app_intents"
import * as _m from "./core/money"
const { fmt } = _m as any

declare const Storage: any
const INK = "#08080A", CREAM = "#F5F5F7", RED = "#F0897C", GREEN = "#8CCBAA", BLUE = "#8FAEE6", YELLOW = "#E8C77A"
const GREY = "rgba(255,255,255,0.14)", TRACK = "rgba(255,255,255,0.12)", DIM = "rgba(245,245,247,0.56)", FAINT = "rgba(245,245,247,0.36)"
const HOUR = 3600000, DAY = 86400000

const ago = (ts: number) => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 60 ? Math.max(1, m) + "m" : m < 1440 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d" }
const dueIn = (ts: number) => { const d = Math.round((new Date(ts).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY); return d < 0 ? "overdue" : d === 0 ? "today" : d === 1 ? "tomorrow" : "in " + d + "d" }

function T(p: { s: number; c?: string; w?: any; children: any }) {
  return <Text font={p.s} fontWeight={p.w || "regular"} foregroundStyle={(p.c || CREAM) as any} lineLimit={1} minScaleFactor={0.7}>{p.children}</Text>
}

// Month budget used, with a tick at today's share of the month. Red once spending is ahead of the tick.
function MonthBar(p: { pct: number; tick: number; ahead: boolean }) {
  const x = Math.max(0, Math.min(1, p.pct)), h = 5
  return <GeometryReader frame={{ maxWidth: "infinity", height: h + 6 }}>
    {(g: any) => <ZStack alignment="leading" frame={{ width: g.size.width, height: h + 6 }}>
      <Capsule fill={TRACK as any} frame={{ width: g.size.width, height: h }} />
      {x > 0 ? <Capsule fill={(p.ahead ? RED : CREAM) as any} frame={{ width: Math.max(h, g.size.width * x), height: h }} /> : null}
      <RoundedRectangle cornerRadius={1} fill={DIM as any} frame={{ width: 2, height: h + 6 }} offset={{ x: g.size.width * p.tick - 1, y: 0 }} />
    </ZStack>}
  </GeometryReader>
}

function Week(p: { v: number[] }) {
  const max = Math.max(1, ...p.v), H = 26
  return <HStack alignment="bottom" spacing={3} frame={{ height: H }}>
    {p.v.map((v, i) => <RoundedRectangle key={i} cornerRadius={2} fill={(i === p.v.length - 1 ? CREAM : "rgba(245,245,247,0.32)") as any} frame={{ width: 7, height: Math.max(3, (v / max) * H) }} />)}
  </HStack>
}

function Row(p: { icon: string; color: string; text: string; sub: string }) {
  return <HStack spacing={6}>
    <Image systemName={p.icon} font={11} foregroundStyle={p.color as any} frame={{ width: 14 }} />
    <T s={12}>{p.text}</T>
    <Spacer minLength={2} />
    <T s={11} c={DIM}>{p.sub}</T>
  </HStack>
}

function View() {
  const w: any = Storage.get("mm_w", { shared: true })
  const safe0 = Storage.get("mm_safe", { shared: true })
  const show = !!Storage.get("mm_reveal", { shared: true })
  const small = Widget.family === "systemSmall"
  const run = (q: any) => Script.createRunURLScheme(Script.name, q)
  const money = (v: number) => show ? fmt(v, { round: true }) : "•••"
  const addURL = run({ add: "1" }), scanURL = run({ scan: "1" })
  const round = (icon: string, size: number, bg: string, fg: string, url: string) => <Link url={url}>
    <Image systemName={icon} font={Math.round(size * 0.42)} fontWeight="bold" foregroundStyle={fg as any} frame={{ width: size, height: size }} background={bg as any} clipShape="circle" />
  </Link>
  // Medium: a tall Add button down the right edge, where the thumb lands; scan sits under it.
  const addColumn = <VStack spacing={8} frame={{ width: 58, maxHeight: "infinity" }}>
    <Link url={addURL}>
      <VStack spacing={2} frame={{ width: 58, maxHeight: "infinity" }} background={CREAM as any} clipShape="capsule">
        <Image systemName="plus" font={26} fontWeight="bold" foregroundStyle={INK as any} />
        <Text font={11} fontWeight="semibold" foregroundStyle={INK as any}>Add</Text>
      </VStack>
    </Link>
    {round("camera.fill", 36, GREY, CREAM, scanURL)}
  </VStack>

  const safe = w ? w.safe : safe0
  const pct = w && w.planned > 0 ? w.spent / w.planned : 0
  const ahead = !!w && w.planned > 0 && pct > w.monthFrac * 1.05
  const stale = !!w && Date.now() - w.at > 6 * HOUR

  const left = <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
    <HStack>
      <T s={12} c={DIM}>Safe to spend</T>
      <Spacer />
      <Button intent={ToggleRevealIntent(undefined as any)} buttonStyle="plain"><Image systemName={show ? "eye.fill" : "eye.slash.fill"} font={13} foregroundStyle={DIM as any} /></Button>
    </HStack>
    {safe == null
      ? <Text font={13} foregroundStyle={DIM as any}>Open My Money once to fill this in.</Text>
      : <Text font={small ? 28 : 32} fontWeight="semibold" foregroundStyle={(show && safe < 0 ? RED : CREAM) as any} lineLimit={1} minScaleFactor={0.5}>{show ? fmt(safe, { round: true }) : "•••••"}</Text>}
    {w && w.planned > 0 ? <MonthBar pct={pct} tick={w.monthFrac} ahead={ahead} /> : null}
    {w ? <T s={11} c={stale ? YELLOW : DIM}>{stale ? "Updated " + ago(w.at) + " ago" : w.perDay > 0 ? money(w.perDay) + " AED a day" : "Nothing spare this month"}</T> : null}
    <Spacer minLength={0} />
    {small || !w ? <HStack alignment="bottom">
      {round("camera.fill", 32, GREY, CREAM, scanURL)}
      <Spacer />
      {round("plus", 52, CREAM, INK, addURL)}
    </HStack> : null}
  </VStack>

  if (small || !w) return <VStack padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={INK as any}>{left}</VStack>

  const last = w.last
  return <HStack spacing={12} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={INK as any}>
    {left}
    <RoundedRectangle cornerRadius={0.5} fill={GREY as any} frame={{ width: 1, maxHeight: "infinity" }} />
    <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <HStack alignment="bottom">
        <VStack alignment="leading" spacing={1}>
          <T s={12} c={DIM}>Spent today</T>
          <T s={18} w="semibold">{money(w.today)}</T>
        </VStack>
        <Spacer minLength={4} />
        {w.week && w.week.length ? <Week v={w.week} /> : null}
      </HStack>
      <Spacer minLength={0} />
      {w.bill
        ? <Row icon="calendar" color={YELLOW} text={w.bill.name + " · " + money(w.bill.amount)} sub={dueIn(w.bill.due)} />
        : <Row icon="calendar" color={FAINT} text="No bills due" sub="" />}
      {last
        ? <Row icon={last.aed >= 0 ? "arrow.down.left" : "bolt.fill"} color={last.aed >= 0 ? GREEN : BLUE} text={last.name + " " + (last.aed >= 0 ? "+" : "−") + money(Math.abs(last.aed))} sub={ago(last.ts)} />
        : <Row icon="bolt.slash" color={FAINT} text="Nothing captured yet" sub="" />}
    </VStack>
    {addColumn}
  </HStack>
}
Widget.present(<View />)

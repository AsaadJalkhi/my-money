// Design system (v1.3, "glass"): near-black ground lit by soft colour, frosted glass cards with a thin bright edge,
// off-white text, the five pillar colours kept but softened. Shared by the app and the payment snippet.
// Mock-up: https://claude.ai/artifact/RRu7FAWgjDhSFekRtBgeFs (board "Home v3").
import { VStack, HStack, ZStack, Text, Image, Button, Spacer, Rectangle, RoundedRectangle, Capsule, Circle, ScrollView, GeometryReader, NavigationStack, Navigation, TextField, FlowLayout, DatePicker, Toggle, Picker, useState, useEffect } from "scripting"
import * as S_ from "scripting"
import * as _c1 from "../core/money"

declare const HapticFeedback: any
declare const UIGlass: any
// Small touches of life: haptics on taps, springy state changes. Both degrade silently if unavailable.
export function tap(kind?: string) { try { if (typeof HapticFeedback !== "undefined") { kind === "ok" ? HapticFeedback.notificationSuccess() : kind === "big" ? HapticFeedback.mediumImpact() : HapticFeedback.lightImpact() } } catch (e) {} }
export function anim(fn: () => void) { const s: any = S_; try { if (s.withAnimation && s.Animation) { s.withAnimation(s.Animation.snappy(), fn); return } } catch (e) {} fn() }
const { fmt, toMinor } = _c1 as any

// iOS dark palette: black ground, two grey surfaces, white text, one accent (blue) for actions.
// Colour carries meaning only: green = money in, orange = warning, red = over budget / destructive.
export const C = {
  bg: "#08080A", ink: "#08080A", coal: "rgba(255,255,255,0.07)", ash: "rgba(255,255,255,0.12)", line: "rgba(255,255,255,0.10)",
  cream: "#F5F5F7", dim: "rgba(245,245,247,0.56)", faint: "rgba(245,245,247,0.34)", inkSoft: "rgba(245,245,247,0.56)",
  accent: "#8FAEE6", blue: "#8FAEE6", green: "#8CCBAA", red: "#F0897C", yellow: "#E8C77A", orange: "#E8C77A",
  teal: "#8FAEE6", purple: "#E8A090", gold: "#BBA2DE", sand: "#D4B582", grey: "#8E8E93", solid: "#16161A",
}
// The five pillars keep their own colour, softened. bg = the base (washes, glyph circles), light = text, bars, icons.
export const P: any = {
  needs: { name: "Needs", bg: "#5E8BD6", light: "#A9C1EE", fg: C.cream, icon: "house.fill" },
  wants: { name: "Wants", bg: "#D9776A", light: "#F0B0A4", fg: C.cream, icon: "sparkles" },
  savings: { name: "Savings", bg: "#5FB68A", light: "#A6D9BE", fg: C.cream, icon: "leaf.fill" },
  debt: { name: "Debt", bg: "#C9A46B", light: "#E3CCA3", fg: C.cream, icon: "creditcard.fill" },
  invest: { name: "Investments", bg: "#9D7FD0", light: "#CBB8EC", fg: C.cream, icon: "chart.line.uptrend.xyaxis" },
}
export const KIND: any = {
  expense: { name: "Expense", icon: "arrow.up.right", bg: C.grey }, income: { name: "Income", icon: "arrow.down.left", bg: C.green },
  transfer: { name: "Transfer", icon: "arrow.left.arrow.right", bg: C.grey }, debt_payment: { name: "Debt repayment", icon: "creditcard.fill", bg: C.sand },
  loan_in: { name: "Borrowed", icon: "plus", bg: C.sand }, invest_buy: { name: "Invest", icon: "chart.line.uptrend.xyaxis", bg: C.gold },
  invest_sell: { name: "Sell investment", icon: "arrow.down.right", bg: C.gold }, dividend: { name: "Dividend", icon: "leaf.fill", bg: C.gold },
  refund: { name: "Refund", icon: "arrow.uturn.backward", bg: C.green }, opening: { name: "Starting balance", icon: "flag.fill", bg: C.grey }, adjust: { name: "Correction", icon: "equal", bg: C.grey },
}
const NEUTRAL = [C.ink, C.coal, C.ash, C.line, C.bg, C.grey, "clear"]
const isNeutral = (c?: string) => !c || NEUTRAL.indexOf(c) >= 0
const darkOn = (bg: string) => (bg === C.cream || bg === C.yellow || bg === C.accent || bg === C.green ? C.ink : C.cream)
// "#RRGGBB" -> "rgba(r,g,b,a)"
export function tint(hex: string, a: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex
  return "rgba(" + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",") + "," + a + ")"
}
// mix a colour toward white (0..1)
export function light(hex: string, k = 0.4): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex
  return "#" + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, "0") }).join("")
}
const diag = (a: string, b: string) => ({ gradient: [{ color: a, location: 0 }, { color: b, location: 1 }], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } })
// frosted glass surface: a soft white sheen, optionally washed with a colour
export function glass(col?: string): any { return col && /^#/.test(col) ? diag(tint(col, 0.36), tint(col, 0.09)) : diag("rgba(255,255,255,0.10)", "rgba(255,255,255,0.04)") }
const edge = (r: number) => ({ alignment: "center", content: <RoundedRectangle cornerRadius={r} style="continuous" fill={"clear" as any} stroke={{ shapeStyle: diag("rgba(255,255,255,0.22)", "rgba(255,255,255,0.05)"), strokeStyle: { lineWidth: 0.6 } } as any} /> })
// Soft coloured light behind everything, so the glass has something to refract. Fixed, not scrolling.
export function Ambient() {
  const blob = (c: string, size: number, x: number, y: number, o: number) => <Circle fill={c as any} frame={{ width: size, height: size }} blur={70} opacity={o} offset={{ x, y }} />
  return <ZStack alignment="topLeading" frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }} background={C.bg as any} ignoresSafeArea>
    {blob("#3E5FA8", 300, -90, -60, 0.5)}
    {blob("#8E4E63", 260, 230, 140, 0.35)}
    {blob("#2F6B55", 280, -60, 560, 0.3)}
  </ZStack>
}
// gradients were removed from the design; kept so older call sites still work
export function grad(hex: string): any { return hex }

// ---- reactive data: any write calls bump(); every screen using useLoad re-queries the ledger ----
const subs = new Set<() => void>()
export function bump() { subs.forEach((f) => f()) }
export function useLoad(fn: () => Promise<any>, deps: any[] = []): any {
  const [data, setData] = useState<any>(null)
  const [v, setV] = useState(0)
  useEffect(() => { const f = () => setV((x: number) => x + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  useEffect(() => { let live = true; fn().then((d) => { if (live) setData(d) }).catch((e) => console.error(String(e))); return () => { live = false } }, [v, ...deps])
  return data
}
export async function open(element: any) { await Navigation.present({ element }); bump() }
export async function fail(e: any) { await Dialog.alert({ title: "Can't do that", message: String(e && e.message ? e.message : e) }) }
export async function guard(fn: () => Promise<any>) { try { await fn(); tap("ok"); bump(); return true } catch (e) { await fail(e); return false } }

// ---- primitives ----
export function T(p: { children?: any; s?: number; w?: any; c?: string; lines?: number; k?: number; align?: any }) {
  return <Text font={p.s || 17} fontWeight={p.w || "regular"} foregroundStyle={(p.c || C.cream) as any} lineLimit={p.lines} kerning={p.k} multilineTextAlignment={p.align} minScaleFactor={0.7}>{p.children}</Text>
}
// Secondary label: sentence case, small, grey. (No more spaced-out capitals.)
export function Label(p: { children?: any; c?: string }) { return <Text font={13} fontWeight="regular" foregroundStyle={(p.c && p.c !== C.inkSoft ? p.c : C.dim) as any}>{String(p.children)}</Text> }
// Amount: decimals at 62% of the size, same weight and colour; the currency code smaller and grey.
export function Big(p: { v: number; size?: number; c?: string; cur?: string; sign?: boolean; round?: boolean }) {
  const s = fmt(p.v, { sign: p.sign }), i = s.lastIndexOf("."), size = p.size || 44, c = p.c && p.c !== C.ink ? p.c : C.cream
  return <HStack alignment="lastTextBaseline" spacing={1}>
    <Text font={size} fontWeight="semibold" kerning={-size / 34} foregroundStyle={c as any} lineLimit={1} minScaleFactor={0.45} contentTransition="numericText">{s.slice(0, i)}</Text>
    {p.round ? null : <Text font={Math.round(size * 0.62)} fontWeight="semibold" foregroundStyle={c as any} lineLimit={1}>{s.slice(i)}</Text>}
    {p.cur ? <Text font={Math.max(13, Math.round(size * 0.32))} fontWeight="semibold" foregroundStyle={C.dim as any} padding={{ leading: 5 }}>{p.cur}</Text> : null}
  </HStack>
}
// Icon in a circle: a soft wash of the colour with a lighter symbol on top; neutral icons are white on glass.
export function Glyph(p: { icon: string; bg?: string; fg?: string; size?: number }) {
  const size = p.size || 36, col = p.bg || C.ash, neutral = isNeutral(col) || col === C.cream || !/^#/.test(col)
  return <ZStack frame={{ width: size, height: size }}>
    <Circle fill={(neutral ? C.ash : tint(col, 0.3)) as any} />
    <Image systemName={p.icon} font={Math.round(size * 0.42)} fontWeight="semibold" foregroundStyle={(neutral ? C.cream : light(col, 0.45)) as any} />
  </ZStack>
}
// A glass card. tint washes it in a pillar colour; icon adds a large, faint crystal-like symbol behind the content.
// (bg is accepted for older call sites and ignored.)
export function Card(p: { children?: any; bg?: string; tint?: string; icon?: string; r?: number; pad?: number; onTap?: () => void }) {
  const r = p.r || 24
  const back = p.icon ? { alignment: "bottomTrailing", content: <ZStack alignment="bottomTrailing">
    <RoundedRectangle cornerRadius={r} style="continuous" fill={glass(p.tint)} />
    <Image systemName={p.icon} font={92} fontWeight="ultraLight" foregroundStyle={diag("rgba(255,255,255,0.32)", tint(p.tint || "#FFFFFF", 0.03)) as any} rotationEffect={-12} offset={{ x: 14, y: 20 }} />
  </ZStack> } : glass(p.tint)
  const body = <VStack alignment="leading" spacing={12} padding={p.pad === undefined ? 16 : p.pad} frame={{ maxWidth: "infinity", alignment: "leading" }} background={back as any} overlay={edge(r) as any} clipShape={{ type: "rect", cornerRadius: r, style: "continuous" }}>{p.children}</VStack>
  return p.onTap ? <Button action={() => { tap(); p.onTap!() }} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>{body}</Button> : body
}
// Thin progress bar. tick (0..1) draws a small "where you should be by today" marker.
export function Bar(p: { pct: number; color?: string; track?: string; h?: number; tick?: number }) {
  const x = Math.max(0, Math.min(1, p.pct || 0)), h = p.h || 6, col = p.color && p.color !== C.cream ? p.color : C.accent
  const tick = p.tick != null && p.tick > 0 && p.tick < 1 ? p.tick : null
  return <GeometryReader frame={{ maxWidth: "infinity", height: h + 6 }}>
    {(g: any) => <ZStack alignment="leading" frame={{ width: g.size.width, height: h + 6 }}>
      <Capsule fill={"rgba(255,255,255,0.12)" as any} frame={{ width: g.size.width, height: h }} />
      {x > 0 ? <Capsule fill={col as any} frame={{ width: Math.max(h, g.size.width * x), height: h }} /> : null}
      {tick != null ? <RoundedRectangle cornerRadius={1} fill={"rgba(245,245,247,0.75)" as any} frame={{ width: 2, height: h + 6 }} offset={{ x: g.size.width * tick - 1, y: 0 }} /> : null}
    </ZStack>}
  </GeometryReader>
}
// Capsule choice. Off: glass. On: off-white (or the given colour, softened).
export function Chip(p: { label: string; on?: boolean; color?: string; onTap?: () => void; icon?: string }) {
  const bg = p.on ? (p.color && !isNeutral(p.color) ? p.color : C.cream) : undefined, fg = p.on ? darkOn(bg!) : C.cream
  return <Button action={() => { if (p.onTap) { tap(); p.onTap() } }} buttonStyle="plain">
    <HStack spacing={6} padding={{ horizontal: 14 }} frame={{ minHeight: 36 }} background={(bg || glass()) as any} overlay={bg ? undefined : edge(18) as any} clipShape="capsule">
      {p.icon ? <Image systemName={p.icon} font={13} fontWeight="semibold" foregroundStyle={fg as any} /> : null}
      <Text font={15} fontWeight={p.on ? "semibold" : "regular"} foregroundStyle={fg as any} lineLimit={1} fixedSize>{p.label}</Text>
    </HStack>
  </Button>
}
export function Chips(p: { options: { id: any; label: string; color?: string; icon?: string }[]; value: any; onPick: (id: any) => void; scroll?: boolean }) {
  const items = p.options.map((o) => <Chip key={String(o.id)} label={o.label} icon={o.icon} color={o.color} on={o.id === p.value} onTap={() => p.onPick(o.id)} />)
  return p.scroll ? <ScrollView axes="horizontal" scrollIndicator="never"><HStack spacing={8}>{items}</HStack></ScrollView> : <FlowLayout spacing={8}>{items}</FlowLayout>
}
// Native segmented control for 2-4 mutually exclusive options.
export function Segments(p: { options: { id: any; label: string }[]; value: any; onPick: (id: any) => void }) {
  const idx = Math.max(0, p.options.findIndex((o) => o.id === p.value))
  return <Picker title="" pickerStyle="segmented" value={idx} onChanged={(i: number) => { tap(); p.onPick(p.options[i].id) }}>
    {p.options.map((o, i) => <Text key={i} tag={i}>{o.label}</Text>)}
  </Picker>
}
// Dropdown menu: one compact row instead of a wall of chips.
export function Drop(p: { label: string; options: { id: any; label: string }[]; value: any; onPick: (id: any) => void }) {
  const idx = Math.max(0, p.options.findIndex((o) => o.id === p.value))
  return <HStack padding={{ leading: 14, trailing: 6 }} frame={{ maxWidth: "infinity", minHeight: 44 }} background={C.coal as any} clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}>
    <T s={17}>{p.label}</T>
    <Spacer />
    <Picker title={p.label} pickerStyle="menu" value={idx} onChanged={(i: number) => p.onPick(p.options[i].id)} tint={C.dim as any}>
      {p.options.map((o, i) => <Text key={i} tag={i}>{o.label}</Text>)}
    </Picker>
  </HStack>
}
// Secondary actions tucked behind one "More" button.
export async function menu(title: string, actions: { label: string; run: () => any; destructive?: boolean }[]) {
  const i = await Dialog.actionSheet({ title, actions: actions.map((a) => ({ label: a.label, destructive: a.destructive })) })
  if (i != null && i >= 0 && actions[i]) await actions[i].run()
}
// Button. Default is the one primary action (off-white with dark text, like the + button); glass for secondary,
// soft red only for destructive.
export function Pill(p: { label: string; bg?: string; onTap: () => void; icon?: string; wide?: boolean }) {
  const kind = !p.bg || p.bg === C.accent || p.bg === C.green || p.bg === C.yellow || p.bg === C.cream ? "main" : p.bg === C.red ? "danger" : "glass"
  const bg = kind === "main" ? C.cream : kind === "danger" ? tint("#D9776A", 0.28) : glass(), fg = kind === "main" ? C.ink : kind === "danger" ? C.red : C.cream
  return <Button action={() => { tap("big"); p.onTap() }} buttonStyle="plain" frame={p.wide ? { maxWidth: "infinity" } : undefined}>
    <HStack spacing={8} padding={{ horizontal: 20 }} frame={p.wide ? { maxWidth: "infinity", minHeight: 50 } : { minHeight: 44 }} background={bg as any} overlay={kind === "glass" ? edge(25) as any : undefined} clipShape="capsule">
      {p.icon ? <Image systemName={p.icon} font={15} fontWeight="semibold" foregroundStyle={fg as any} /> : null}
      <Text font={17} fontWeight="semibold" foregroundStyle={fg as any} lineLimit={1} fixedSize>{p.label}</Text>
    </HStack>
  </Button>
}
export function Row(p: { icon?: string; iconBg?: string; title: string; sub?: string; right?: string; rightSub?: string; rightColor?: string; onTap?: () => void; chevron?: boolean; dot?: boolean }) {
  const body = <HStack spacing={12} padding={{ vertical: 8 }} frame={{ maxWidth: "infinity", minHeight: 44 }} contentShape="rect">
    {p.icon ? <Glyph icon={p.icon} bg={p.iconBg} size={36} /> : null}
    <VStack alignment="leading" spacing={1}>
      <T s={17} lines={1}>{p.title}</T>
      {p.sub ? <T s={13} c={C.dim} lines={1}>{p.sub}</T> : null}
    </VStack>
    <Spacer />
    <VStack alignment="trailing" spacing={1}>
      {p.right ? <T s={17} c={p.rightColor && p.rightColor !== C.cream ? p.rightColor : C.cream} lines={1}>{p.right}</T> : null}
      {p.dot ? <HStack spacing={4}><Circle fill={C.accent as any} frame={{ width: 7, height: 7 }} /><T s={12} c={C.accent}>Review</T></HStack> : p.rightSub ? <T s={13} c={C.dim} lines={1}>{p.rightSub}</T> : null}
    </VStack>
    {p.chevron ? <Image systemName="chevron.right" font={13} fontWeight="semibold" foregroundStyle={C.faint as any} /> : null}
  </HStack>
  return p.onTap ? <Button action={p.onTap} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>{body}</Button> : body
}
// Hairline between rows inside a card.
export function Divider() { return <Rectangle fill={C.line as any} frame={{ maxWidth: "infinity", height: 0.5 }} /> }
export function Head(p: { title: string; action?: string; onAction?: () => void }) {
  return <HStack padding={{ top: 12 }}>
    <T s={20} w="semibold">{p.title}</T>
    <Spacer />
    {p.action ? <Button action={p.onAction || (() => {})} buttonStyle="plain"><T s={17} c={C.accent}>{p.action}</T></Button> : null}
  </HStack>
}
export function Empty(p: { icon: string; title: string; text?: string }) {
  return <VStack spacing={8} padding={28} frame={{ maxWidth: "infinity" }}>
    <Image systemName={p.icon} font={34} foregroundStyle={C.faint as any} />
    <T s={17} w="semibold">{p.title}</T>
    {p.text ? <T s={15} c={C.dim} align="center">{p.text}</T> : null}
  </VStack>
}
// A full page: dark ground with soft light behind glass cards, large title, scrolling content.
export function Page(p: { title?: string; children?: any; trailing?: any; inline?: boolean }) {
  return <ZStack navigationTitle={p.inline ? p.title : undefined} navigationBarTitleDisplayMode="inline" toolbar={p.trailing ? { topBarTrailing: p.trailing } : undefined}>
    <Ambient />
    <ScrollView scrollContentBackground="hidden">
      <VStack alignment="leading" spacing={16} padding={{ horizontal: 16, bottom: 120, top: 4 }} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {p.title && !p.inline ? <Text font={34} fontWeight="bold" foregroundStyle={C.cream as any}>{p.title}</Text> : null}
        {p.children}
      </VStack>
    </ScrollView>
  </ZStack>
}
// A modal form with Cancel / Save.
export function Sheet(p: { title: string; children?: any; onSave?: () => Promise<any> | any; saveLabel?: string }) {
  const dismiss = Navigation.useDismiss()
  return <NavigationStack preferredColorScheme="dark" tint={C.accent as any}>
    <ScrollView background={C.solid as any} navigationTitle={p.title} navigationBarTitleDisplayMode="inline"
      toolbar={{
        cancellationAction: <Button title="Cancel" action={() => dismiss()} />,
        confirmationAction: p.onSave ? <Button title={p.saveLabel || "Save"} action={async () => { try { const r = await p.onSave!(); if (r !== false) { tap("ok"); dismiss() } } catch (e) { await fail(e) } }} /> : undefined,
      }}>
      <VStack alignment="leading" spacing={16} padding={{ horizontal: 16, bottom: 40, top: 8 }} frame={{ maxWidth: "infinity", alignment: "leading" }}>{p.children}</VStack>
    </ScrollView>
  </NavigationStack>
}

// ---- form fields ----
export function Field(p: { label: string; value: string; onChange: (v: string) => void; prompt?: string; kb?: any; big?: boolean }) {
  return <VStack alignment="leading" spacing={6}>
    {p.label ? <Label>{p.label}</Label> : null}
    <TextField title={p.label} value={p.value} onChanged={p.onChange} prompt={p.prompt || ""} keyboardType={p.kb || "default"} font={p.big ? 52 : 17} fontWeight={p.big ? "semibold" : "regular"} foregroundStyle={C.cream as any}
      padding={p.big ? { vertical: 2 } : { horizontal: 14, vertical: 11 }} background={(p.big ? "clear" : C.coal) as any} clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }} />
  </VStack>
}
export function MoneyField(p: { label: string; value: string; onChange: (v: string) => void; big?: boolean; cur?: string }) {
  return <Field label={p.label + (p.cur ? " · " + p.cur : "")} value={p.value} onChange={p.onChange} prompt="0.00" kb="decimalPad" big={p.big} />
}
export function Group2(p: { label: string; children?: any }) { return <VStack alignment="leading" spacing={8}><Label>{p.label}</Label>{p.children}</VStack> }
export function DateField(p: { label: string; value: number; onChange: (v: number) => void; time?: boolean }) {
  return <DatePicker title={p.label} value={p.value} onChanged={p.onChange} displayedComponents={p.time ? ["date", "hourAndMinute"] : ["date"]} foregroundStyle={C.dim as any} />
}
export function Switch(p: { label: string; value: boolean; onChange: (v: boolean) => void }) { return <Toggle title={p.label} value={p.value} onChanged={p.onChange} tint={C.green as any} foregroundStyle={C.cream as any} font={17} /> }

/* Generic editor for simple records. fields: [{ key, label, type: text|money|int|choice|date|bool, options?, prompt? }]
   Values are strings for text/money/int while editing; onSave receives parsed values (money in minor units). */
export function EntityForm(p: { title: string; fields: any[]; initial?: any; onSave: (v: any) => Promise<any>; onDelete?: () => Promise<any>; deleteLabel?: string; intro?: string }) {
  const dismiss = Navigation.useDismiss()
  const [v, setV] = useState<any>(() => {
    const o: any = {}
    for (const f of p.fields) {
      const x = p.initial ? p.initial[f.key] : undefined
      o[f.key] = f.type === "money" ? (x ? String(x / 100) : "") : f.type === "int" ? (x ? String(x) : "") : f.type === "bool" ? !!x : f.type === "date" ? x || null : x === undefined || x === null ? (f.type === "choice" ? (f.def !== undefined ? f.def : f.options[0].id) : "") : x
    }
    return o
  })
  const set = (k: string, x: any) => setV((o: any) => Object.assign({}, o, { [k]: x }))
  const save = async () => {
    const out: any = Object.assign({}, p.initial || {})
    for (const f of p.fields) {
      out[f.key] = f.type === "money" ? toMinor(v[f.key]) : f.type === "int" ? parseInt(v[f.key]) || 0 : v[f.key]
      if (f.required && !out[f.key]) throw new Error(f.label + " is needed")
    }
    await p.onSave(out)
    bump()
  }
  return <Sheet title={p.title} onSave={save}>
    {p.intro ? <T s={14} c={C.dim}>{p.intro}</T> : null}
    {p.fields.map((f) =>
      f.type === "choice" ? (f.options.length > 3 ? <Drop key={f.key} label={f.label} options={f.options} value={v[f.key]} onPick={(x) => set(f.key, x)} /> : <Group2 key={f.key} label={f.label}><Chips options={f.options} value={v[f.key]} onPick={(x) => set(f.key, x)} /></Group2>)
        : f.type === "bool" ? <Switch key={f.key} label={f.label} value={v[f.key]} onChange={(x) => set(f.key, x)} />
          : f.type === "date" ? <HStack key={f.key}>{v[f.key] ? <DateField label={f.label} value={v[f.key]} onChange={(x) => set(f.key, x)} /> : <Chip label={"Set " + f.label.toLowerCase()} icon="calendar" onTap={() => set(f.key, Date.now())} />}{v[f.key] ? <Chip label="Clear" onTap={() => set(f.key, null)} /> : null}</HStack>
            : f.type === "money" ? <MoneyField key={f.key} label={f.label} value={v[f.key]} onChange={(x) => set(f.key, x)} />
              : <Field key={f.key} label={f.label} value={v[f.key]} onChange={(x) => set(f.key, x)} prompt={f.prompt} kb={f.type === "int" ? "numberPad" : "default"} />)}
    {p.onDelete ? <Pill wide label={p.deleteLabel || "Delete"} bg={C.red} icon="trash.fill" onTap={async () => {
      if (await Dialog.confirm({ title: p.deleteLabel || "Delete", message: "Are you sure?" })) { if (await guard(p.onDelete!)) dismiss() }
    }} /> : null}
  </Sheet>
}
export const money = (m: number, sign?: boolean) => fmt(m, { sign })

// App Intents behind the payment snippet. Each button runs one small ledger operation, then iOS re-renders the card.
import { AppIntentManager, AppIntentProtocol, VStack, HStack, Text, Image, Button, Spacer, ZStack, Circle, Widget } from "scripting"
import { C, KIND } from "./ui/theme"
import * as _c1 from "./core/money"
const { fmt, timeLabel } = _c1 as any
import * as _c2 from "./core/ledger"
const { getTxn, categorize, specOf, saveTxn, accounts, setStatus } = _c2 as any
import * as _c3 from "./core/capture"
const { suggest, matchDebt, convert, captureAgain, transferPeer, mergeTransfer } = _c3 as any

declare const IntentMemoryStorage: any, Storage: any

// Widget: show / hide the safe-to-spend number.
export const ToggleRevealIntent = AppIntentManager.register({
  name: "ToggleRevealIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async () => { Storage.set("mm_reveal", !Storage.get("mm_reveal", { shared: true }), { shared: true }); Widget.reloadAll() },
})

export const CategorizeIntent = AppIntentManager.register({
  name: "CategorizeIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string; category_id: string; cls: string }) => {
    const t: any = await getTxn(p.id)
    if (t) await categorize(p.id, [{ amount: Math.abs(t.amount), category_id: p.category_id, cls: p.cls }])
  },
})
export const ConvertIntent = AppIntentManager.register({
  name: "ConvertIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string; patch: any }) => { await convert(p.id, p.patch) },
})
export const UndoIntent = AppIntentManager.register({
  name: "UndoIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string }) => {
    const t: any = await getTxn(p.id)
    if (!t) return
    const s: any = specOf(t)
    s.splits = []; s.reviewed = 0
    if (s.kind === "debt_payment") { s.kind = "expense"; s.debt_id = null }
    await saveTxn(s)
    IntentMemoryStorage.remove("later:" + p.id)
  },
})
export const LaterIntent = AppIntentManager.register({
  name: "LaterIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string }) => { IntentMemoryStorage.set("later:" + p.id, true) },
})
export const AgainIntent = AppIntentManager.register({
  name: "AgainIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string }) => { const id = await captureAgain(p.id); IntentMemoryStorage.set("again:" + p.id, id) },
})
// The payment and the income were two halves of one move between my accounts: keep a single transfer.
export const MergeIntent = AppIntentManager.register({
  name: "MergeIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string; peer: string }) => { const kept = await mergeTransfer(p.id, p.peer); if (kept !== p.id) IntentMemoryStorage.set("again:" + p.id, kept) },
})
export const VoidIntent = AppIntentManager.register({
  name: "VoidIntent", protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { id: string }) => { await setStatus(p.id, "void") },
})

const shape = { type: "rect", cornerRadius: 18, style: "continuous" } as any
const tintOf = (hex: string) => "rgba(" + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",") + ",0.18)"
function Tile(p: { intent: any; label: string; sub?: string; icon?: string; bg: string; fg?: string }) {
  const fg = p.fg || (p.bg === C.cream || p.bg === C.gold ? "#000000" : C.cream)
  return <Button intent={p.intent} buttonStyle="plain">
    <HStack spacing={8} padding={{ horizontal: 12 }} frame={{ maxWidth: "infinity", minHeight: 44, alignment: "leading" }} background={p.bg as any} clipShape={shape}>
      {p.icon ? <Image systemName={p.icon} font={14} fontWeight="semibold" foregroundStyle={fg as any} /> : null}
      <VStack alignment="leading" spacing={0}>
        <Text font={15} fontWeight="semibold" foregroundStyle={fg as any} lineLimit={1} minScaleFactor={0.7}>{p.label}</Text>
        {p.sub ? <Text font={11} foregroundStyle={fg as any} opacity={0.7}>{p.sub}</Text> : null}
      </VStack>
    </HStack>
  </Button>
}
function Shell(p: { children?: any; icon: string; iconBg: string; title: string; sub: string }) {
  const neutral = p.iconBg === C.ash || p.iconBg === C.coal || p.iconBg === C.cream || p.iconBg === C.ink
  return <VStack alignment="leading" spacing={12} padding={16} frame={{ maxWidth: "infinity", alignment: "leading" }} background={C.coal as any} clipShape={{ type: "rect", cornerRadius: 26, style: "continuous" }}>
    <HStack spacing={12}>
      <ZStack frame={{ width: 38, height: 38 }}><Circle fill={(neutral ? C.ash : tintOf(p.iconBg)) as any} /><Image systemName={p.icon} font={16} fontWeight="semibold" foregroundStyle={(neutral ? C.cream : p.iconBg) as any} /></ZStack>
      <VStack alignment="leading" spacing={1}>
        <Text font={17} fontWeight="semibold" foregroundStyle={C.cream as any} lineLimit={1}>{p.title}</Text>
        <Text font={13} foregroundStyle={C.dim as any} lineLimit={1}>{p.sub}</Text>
      </VStack>
      <Spacer />
      <Text font={11} fontWeight="semibold" foregroundStyle={C.faint as any}>MY MONEY</Text>
    </HStack>
    {p.children}
  </VStack>
}
function pairs(list: any[]) { const out = []; for (let i = 0; i < list.length; i += 2) out.push(list.slice(i, i + 2)); return out }

export const PaymentSnippet = AppIntentManager.register({
  name: "PaymentSnippet", protocol: AppIntentProtocol.SnippetIntent,
  perform: async (p: { id?: string; state: string; note?: string }) => {
    if (!p.id) return <Shell icon={p.state === "declined" ? "xmark" : "questionmark"} iconBg={C.ash} title={p.state === "declined" ? "Declined — nothing recorded" : p.state === "error" ? "Couldn't save" : "Not a payment"} sub={p.note || "Nothing was added to your ledger."} />
    const again = IntentMemoryStorage.get("again:" + p.id)
    const id = again || p.id
    const t: any = await getTxn(id)
    if (!t) return <Shell icon="questionmark" iconBg={C.ash} title="Entry not found" sub="Open My Money to check." />
    const k = KIND[t.kind] || KIND.expense
    const amount = <HStack alignment="lastTextBaseline" spacing={4}>
      <Text font={44} fontWeight="semibold" kerning={-1.2} foregroundStyle={C.cream as any} lineLimit={1} minScaleFactor={0.5}>{fmt(Math.abs(t.amount))}</Text>
      <Text font={15} fontWeight="semibold" foregroundStyle={C.dim as any}>{t.currency}</Text>
    </HStack>
    const acctList: any[] = t.account_id ? [] : await accounts(false)
    const acct = t.account_id ? (await accounts(true)).find((a: any) => a.id === t.account_id) : null
    const head = { icon: t.status === "void" ? "xmark" : k.icon, iconBg: t.status === "pending" ? C.orange : t.kind === "expense" ? C.accent : k.bg, title: t.merchant || k.name, sub: (acct ? acct.name + " · " + fmt(acct.bal) + " left" : "Account not recognised") + " · " + timeLabel(t.ts) }
    const done = (label: string, bg: string) => <HStack spacing={8}>
      <HStack spacing={8} padding={{ horizontal: 14 }} frame={{ maxWidth: "infinity", minHeight: 44, alignment: "leading" }} background={C.ash as any} clipShape={shape}>
        <Image systemName="checkmark" font={14} fontWeight="semibold" foregroundStyle={bg as any} />
        <Text font={15} fontWeight="semibold" foregroundStyle={C.cream as any} lineLimit={1}>{label}</Text>
      </HStack>
      <Button intent={UndoIntent({ id })} buttonStyle="plain"><Text font={15} foregroundStyle={C.accent as any} padding={10}>Undo</Text></Button>
    </HStack>

    if (t.status === "void") return <Shell {...head}>{amount}<Text font={13} foregroundStyle={C.dim as any}>Marked as not a real payment. It no longer counts.</Text></Shell>
    // 1. account unknown: nothing is deducted until I say where it came from
    if (!t.account_id) return <Shell {...head}>
      {amount}
      <Text font={13} foregroundStyle={C.orange as any}>Not counted yet. Which account was this?</Text>
      {pairs(acctList.slice(0, 6)).map((row, i) => <HStack key={i} spacing={8}>{row.map((a: any) => <Tile key={a.id} intent={ConvertIntent({ id, patch: { account_id: a.id, reviewed: 0 } })} label={a.name} sub={fmt(a.bal)} bg={C.ash} />)}</HStack>)}
      <HStack spacing={8}><Tile intent={VoidIntent({ id })} label="Not a payment" bg={C.ash} fg={C.dim} /></HStack>
    </Shell>
    // 1b. money moved between my own accounts: nothing to categorise
    if (t.kind === "transfer") {
      const to = (await accounts(true)).find((a: any) => a.id === t.to_account_id)
      return <Shell {...head}>
        {amount}
        <Text font={15} foregroundStyle={C.cream as any}>{"Moved to " + (to ? to.name : "another account") + ". Not spending, not income."}</Text>
        {p.state === "paired" ? <Text font={12} foregroundStyle={C.orange as any}>Second message about the same transfer — counted once.</Text> : null}
        <HStack spacing={8}>
          <Tile intent={ConvertIntent({ id, patch: { kind: "expense", to_account_id: "", reviewed: 0 } })} label="It was a payment" icon="arrow.up.right" bg={C.ash} />
          <Tile intent={VoidIntent({ id })} label="Not real" bg={C.ash} fg={C.dim} />
        </HStack>
      </Shell>
    }
    const peer: any = await transferPeer(t)
    const peerRow = peer ? <HStack spacing={8}><Tile intent={MergeIntent({ id, peer: peer.id })} label={(t.kind === "expense" ? "Transfer to " : "Transfer from ") + peer.account} sub={t.kind === "expense" ? "Not spending" : "Not income"} icon="arrow.left.arrow.right" bg={C.ash} /></HStack> : null
    // 2. already dealt with
    if (t.reviewed) {
      const s = t.splits[0]
      const label = t.kind === "debt_payment" ? "Debt repayment recorded" : t.kind === "income" ? "Income · open the app to give it a purpose" : t.kind === "refund" ? "Refund recorded" : s ? (s.cat || "Categorised") + " · " + (s.cls === "want" ? "Want" : "Need") : "Saved"
      return <Shell {...head}>{amount}{done(label, t.kind === "expense" ? (s && s.cls === "want" ? C.purple : C.teal) : t.kind === "income" ? C.green : C.orange)}</Shell>
    }
    if (IntentMemoryStorage.get("later:" + id)) return <Shell {...head}>{amount}<Text font={13} foregroundStyle={C.dim as any}>Saved. It's waiting in Activity, under To review.</Text></Shell>
    // 3. money in
    if (t.kind === "income" || t.kind === "refund") return <Shell {...head}>
      {amount}
      {peerRow}
      <HStack spacing={8}>
        <Tile intent={ConvertIntent({ id, patch: { kind: "income" } })} label="Income" sub="Earned" icon="arrow.down.left" bg={C.accent} />
        <Tile intent={ConvertIntent({ id, patch: { kind: "refund" } })} label="Refund" sub="Money back" icon="arrow.uturn.backward" bg={C.ash} />
      </HStack>
      <HStack spacing={8}>
        <Tile intent={LaterIntent({ id })} label="Transfer / other — later" bg={C.ash} />
      </HStack>
    </Shell>
    // 4. a payment: one tap to categorise
    const opts: any[] = await suggest(t.merchant, 4)
    const debt: any = await matchDebt(t.merchant)
    return <Shell {...head}>
      {amount}
      {p.state === "duplicate" && !again ? <HStack spacing={8}>
        <Text font={12} foregroundStyle={C.orange as any}>Same message as a moment ago, counted once.</Text>
        <Spacer />
        <Button intent={AgainIntent({ id })} buttonStyle="plain"><Text font={12} fontWeight="semibold" foregroundStyle={C.accent as any}>It's a second payment</Text></Button>
      </HStack> : null}
      {peerRow}
      {debt ? <HStack spacing={8}><Tile intent={ConvertIntent({ id, patch: { kind: "debt_payment", debt_id: debt.id } })} label={debt.name + " repayment"} sub={fmt(debt.balance) + " owed"} icon="creditcard.fill" bg={C.ash} /></HStack> : null}
      {opts.filter((o, i) => opts.findIndex((x) => x.category_id === o.category_id) === i).slice(0, 3).map((o: any) => <HStack key={o.category_id} spacing={6}>
        <Text font={17} foregroundStyle={C.cream as any} lineLimit={1} minScaleFactor={0.7} frame={{ maxWidth: "infinity", alignment: "leading" }}>{o.name}</Text>
        <VStack frame={{ width: 84 }}><Tile intent={CategorizeIntent({ id, category_id: o.category_id, cls: "need" })} label="Need" bg={o.cls !== "want" ? C.accent : C.ash} /></VStack>
        <VStack frame={{ width: 84 }}><Tile intent={CategorizeIntent({ id, category_id: o.category_id, cls: "want" })} label="Want" bg={o.cls === "want" ? C.accent : C.ash} /></VStack>
      </HStack>)}
      <HStack spacing={8}>
        <Tile intent={LaterIntent({ id })} label="Later" icon="clock" bg={C.ash} />
        <Tile intent={VoidIntent({ id })} label="Not a payment" bg={C.ash} fg={C.dim} />
      </HStack>
    </Shell>
  },
})

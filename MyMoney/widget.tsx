// Home-screen widget: safe to spend (hidden until you tap the eye), quick add, scan receipt.
import { VStack, HStack, Text, Image, Button, Link, Spacer, Script, Widget } from "scripting"
import { ToggleRevealIntent } from "./app_intents"
import * as _m from "./core/money"
const { fmt } = _m as any

declare const Storage: any
const INK = "#000000", CREAM = "#FFFFFF", RED = "#FF453A", ACCENT = "#0A84FF", GREY = "#2C2C2E", DIM = "rgba(235,235,245,0.6)"

function View() {
  const safe = Storage.get("mm_safe", { shared: true })
  const show = !!Storage.get("mm_reveal", { shared: true })
  const small = Widget.family === "systemSmall"
  const run = (q: any) => Script.createRunURLScheme(Script.name, q)
  const round = (icon: string, bg: string, fg: string, url: string) => <Link url={url}>
    <Image systemName={icon} font={16} fontWeight="semibold" foregroundStyle={fg as any} frame={{ width: 42, height: 42 }} background={bg as any} clipShape="circle" />
  </Link>
  return <VStack alignment="leading" spacing={6} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }} widgetBackground={INK as any}>
    <HStack>
      <Text font={13} foregroundStyle={DIM as any}>Safe to spend</Text>
      <Spacer />
      <Button intent={ToggleRevealIntent(undefined as any)} buttonStyle="plain"><Image systemName={show ? "eye.fill" : "eye.slash.fill"} font={14} foregroundStyle={CREAM as any} /></Button>
    </HStack>
    <Text font={small ? 30 : 38} fontWeight="semibold" foregroundStyle={(show && safe < 0 ? RED : CREAM) as any} lineLimit={1} minScaleFactor={0.5}>{safe == null ? "Open app" : show ? fmt(safe, { round: true }) : "•••••"}</Text>
    <Spacer />
    <HStack spacing={8}>
      {round("plus", ACCENT, CREAM, run({ add: "1" }))}
      {round("camera.fill", GREY, CREAM, run({ scan: "1" }))}
      <Spacer />
      {small ? null : <Text font={11} foregroundStyle={DIM as any}>AED</Text>}
    </HStack>
  </VStack>
}
Widget.present(<View />)

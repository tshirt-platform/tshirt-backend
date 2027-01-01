import type { Ending, OrderEmailRow } from "../../modules/order-email/service"
import { loadBrand, type ShopBrand } from "../shop-brand"
import { isEmail, storeUrlOf } from "./addresses"
import { compose } from "./compose"
import { emailLog, loadEmails, type LoadedEmails, type Scope } from "./deps"
import { outdated } from "./due"
import { isKind, KIND_INFO } from "./kinds"
import { loadFacts, loadSnapshot } from "./order"
import { bodyOf, countsFrom, MAX_AGE_MS, subjectOf } from "./settings"
import { SendFailure, sendMessage, type Message } from "./smtp"

const MINUTE_MS = 60_000
/** Waits before the second, third, ... try. After the last one a person has to look at it */
export const RETRY_MINUTES = [1, 5, 30, 120, 360]
const MOST_IN_ONE_RUN = 100

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e))
const skip = (error: string): Ending => ({ state: "skipped", error })

/** What a failure means for the row: try later, or leave it to a person */
export function endingOf(failure: SendFailure, attempts: number, now = Date.now()): Ending {
  if (failure.kind === "uncertain") return { state: "failed", error: failure.message, uncertain: true }
  const wait = RETRY_MINUTES[attempts - 1]
  if (failure.kind === "refused" || wait === undefined) return { state: "failed", error: failure.message }
  return { state: "pending", error: failure.message, retryAt: new Date(now + wait * MINUTE_MS) }
}

/** The address new orders are reported to */
export const shopAddressOf = ({ settings }: Pick<LoadedEmails, "settings">, brand: ShopBrand): string => settings.shop_address || brand.contact.email

/** An email ready to go, or why it is not going */
async function prepare(scope: Scope, row: OrderEmailRow, loaded: LoadedEmails, brand: ShopBrand): Promise<Message | Ending> {
  const { settings, since } = loaded
  const { kind } = row
  const store = storeUrlOf(settings)
  if (!isKind(kind)) return skip("Loại mail này không còn nữa.")
  if (!store) return skip("Chưa biết địa chỉ trang bán hàng để đặt link.")
  const byHand = row.resends > 0
  if (!byHand) {
    const from = countsFrom(settings, since, kind)
    if (from === null) return skip("Loại mail này đang tắt.")
    const made = new Date(row.created_at).getTime()
    if (made < from || made < Date.now() - MAX_AGE_MS) return skip("Để quá lâu nên không gửi nữa.")
    const order = await loadSnapshot(scope, row.order_id)
    const old = order ? outdated(kind, order) : "Đơn hàng không còn nữa."
    if (old) return skip(old)
  }
  const reader = KIND_INFO[kind].to
  const facts = await loadFacts(scope, row.order_id, store, reader)
  if (!facts) return skip("Đơn hàng không còn nữa.")
  const to = reader === "shop" ? shopAddressOf(loaded, brand) : facts.email
  if (!isEmail(to)) return { state: "failed", error: to ? "Địa chỉ email người nhận không hợp lệ." : "Chưa có địa chỉ email để gửi tới." }
  return {
    ...senderOf(loaded, brand), to, id: `<${row.id}.${row.resends}@${settings.from_address.split("@")[1]}>`,
    ...compose({ subject: subjectOf(settings, kind), body: bodyOf(settings, kind) }, facts.filled, brand, store),
  }
}

export const senderOf = ({ settings }: Pick<LoadedEmails, "settings">, brand: ShopBrand) => ({
  from: { name: settings.from_name || brand.name, address: settings.from_address },
  replyTo: settings.reply_to || null,
})

/** False when nothing else has a chance either, so that a dead mail server is not asked a hundred times */
async function sendOne(scope: Scope, row: OrderEmailRow, loaded: LoadedEmails, brand: ShopBrand): Promise<boolean> {
  const logger = scope.resolve("logger")
  let ending: Ending = { state: "sent" }
  let goOn = true
  try {
    const ready = await prepare(scope, row, loaded, brand)
    if ("state" in ready) ending = ready
    else await sendMessage(loaded.settings.smtp, loaded.password, ready)
  } catch (e) {
    const failure = e instanceof SendFailure ? e : new SendFailure("later", "Máy chủ bị lỗi khi soạn mail.", reason(e))
    logger.warn(`Email ${row.kind} of order ${row.order_id}: ${failure.kind}: ${failure.detail}`)
    ending = endingOf(failure, row.attempts)
    goOn = failure.kind !== "setup"
  }
  await emailLog(scope).finish(row.id, ending)
  return goOn
}

/** Only with all of these can anything be sent */
export const canSend = ({ settings, password }: Pick<LoadedEmails, "settings" | "password">): boolean =>
  settings.enabled && settings.smtp.host !== "" && isEmail(settings.from_address) && (settings.smtp.user === "" || password !== "")

async function drain(scope: Scope): Promise<void> {
  const log = emailLog(scope)
  const loaded = await loadEmails(scope)
  if (!canSend(loaded)) return
  const brand = await loadBrand(scope)
  for (let i = 0; i < MOST_IN_ONE_RUN; i++) {
    const row = await log.claim()
    if (!row || !(await sendOne(scope, row, loaded, brand))) return
  }
}

let running: Promise<void> | null = null
let askedAgain = false

/** Sends what is due, one after the other. Asked again meanwhile, it looks once more before it ends */
export function flushEmails(scope: Scope): Promise<void> {
  askedAgain = true
  running ??= (async () => {
    while (askedAgain) {
      askedAgain = false
      await drain(scope)
    }
  })().finally(() => {
    running = null
  })
  return running
}

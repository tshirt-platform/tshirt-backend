import type { PrintJobStatus } from "@tshirt-platform/shared"
import { boardDeps, listAllJobs, loadBoardOrder } from "../print-board/load"
import type { BoardOrder } from "../print-board/view"
import { writeOrderNumber, type ShopBrand } from "../shop-brand"
import { loadPayment } from "../transfer/payment"
import { adminOrderLink, orderLink, paymentLink } from "./addresses"
import type { Scope } from "./deps"
import type { Snapshot } from "./due"
import type { KindInfo } from "./kinds"
import type { Filled } from "./markdown"

interface OrderRow {
  id: string
  status?: string | null
  created_at: string | Date
  canceled_at?: string | Date | null
}
type DatedJob = { status: PrintJobStatus; updated_at: string | Date }

/** Null for an order that does not exist, or that an admin is still putting together */
export async function loadSnapshot(scope: Scope, orderId: string): Promise<Snapshot | null> {
  const { data } = await scope.resolve("query").graph({
    entity: "order", fields: ["id", "status", "created_at", "canceled_at"], filters: { id: orderId },
  })
  const order = data[0] as unknown as OrderRow | undefined
  if (!order || order.status === "draft") return null
  const jobs = (await listAllJobs(boardDeps(scope).store, { order_id: orderId })) as unknown as DatedJob[]
  const transfer = await loadPayment(scope, orderId)
  return {
    created_at: new Date(order.created_at),
    canceled: order.status === "canceled" || (jobs.length > 0 && jobs.every((j) => j.status === "cancelled")),
    canceled_at: order.canceled_at ? new Date(order.canceled_at) : null,
    jobs: jobs.map((j) => ({ status: j.status, updated_at: new Date(j.updated_at) })),
    transfer: transfer && {
      waiting: transfer.state.waiting, received: transfer.state.received,
      released_at: transfer.payment.released_at ? new Date(transfer.payment.released_at) : null,
    },
  }
}

const money = (n: number): string => `${new Intl.NumberFormat("vi-VN").format(n)}\u00a0₫`
const day = (iso: string): string =>
  new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso))

const ADDRESS_LIKE = /:\/\/|www\.|\.[a-z]{2,}(\/|\b)/i

/** Anyone can order with a stranger's email, so a name must not smuggle a link or a whole message into the mail */
export function shortWords(value: string | null | undefined, max = 60): string {
  const words = (value ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069]+/g, " ").replace(/\s+/g, " ").trim()
  return words.length > max || ADDRESS_LIKE.test(words) ? "" : words
}

/** Who reads the email: the same sum is "bạn trả" to one and "khách trả" to the other */
type Reader = KindInfo["to"]

function howToPay(order: BoardOrder, who: string): string {
  const p = order.payment
  const later = order.cod_total ? `${who} trả ${money(order.cod_total)} khi nhận hàng.` : ""
  if (!p?.waiting) return p ? "" : later
  const first = `${who} chuyển khoản ${money(p.missing)}${p.plan === "deposit" ? " tiền cọc" : ""} thì cửa hàng bắt đầu in.`
  return later ? `${first} Phần còn lại ${money(order.cod_total ?? 0)} trả khi nhận hàng.` : first
}

/** What the placeholders stand for in this order */
export function factsOf(order: BoardOrder, store: string, note: string | null, reader: Reader, brand: ShopBrand): Filled {
  const p = order.payment
  const shop = reader === "shop"
  const tracking = [...new Set(order.jobs.flatMap((j) => j.tracking_number ?? []))]
  return {
    values: {
      // The shop has to see what was typed, a customer's own mail must not repeat just anything
      ten_khach: shop ? order.customer.name || "khách chưa ghi tên" : shortWords(order.customer.name) || "bạn",
      // The admin writes every order as #12, whatever the store does
      ma_don: shop ? `#${order.display_id}` : writeOrderNumber(brand, order.display_id),
      ngay_dat: day(order.created_at),
      tong_tien: money(order.total),
      cach_tra_tien: howToPay(order, shop ? "Khách" : "Bạn"),
      tien_khi_nhan: order.cod_total ? `Khi nhận hàng bạn trả ${money(order.cod_total)}.` : "Khi nhận hàng bạn không phải trả gì nữa.",
      da_nhan: p ? money(p.received) : "",
      con_thieu: p ? money(p.missing) : "",
      ma_van_don: tracking.join(", ") || "cửa hàng sẽ báo sau",
      tien_tra_lai: p && p.to_return > 0 ? `Cửa hàng sẽ chuyển khoản trả lại bạn ${money(p.to_return)}.` : "",
      link_don: orderLink(store, order.display_id),
      link_chuyen_khoan: p?.waiting ? paymentLink(store, order.id) : "",
      link_quan_tri: adminOrderLink(order.id),
      dien_thoai_khach: shortWords(order.customer.phone),
      email_khach: order.customer.email,
      dia_chi_giao: order.customer.address,
      ghi_chu: note ? `Ghi chú: ${note}` : "",
    },
    items: order.items.map((i) => ({
      title: i.title,
      // Names are typed by customers, so they go through the same filter as the rest
      detail: [shortWords(i.group?.print_name ?? i.group?.member, 40), shortWords(i.group?.print_number, 4) && `số ${shortWords(i.group?.print_number, 4)}`, shortWords(i.size, 20) && `Size ${shortWords(i.size, 20)}`, shortWords(i.color, 40), `${i.quantity} cái`].filter(Boolean).join(", "),
    })),
  }
}

/** The order as it is at the moment of sending */
export async function loadFacts(scope: Scope, orderId: string, store: string, reader: Reader, brand: ShopBrand): Promise<{ email: string; filled: Filled } | null> {
  const order = await loadBoardOrder(boardDeps(scope), orderId)
  if (!order) return null
  const { data } = await scope.resolve("query").graph({ entity: "order", fields: ["id", "metadata"], filters: { id: orderId } })
  const note = (data[0] as { metadata?: Record<string, unknown> | null } | undefined)?.metadata?.note
  return { email: order.customer.email.trim(), filled: factsOf(order, store, typeof note === "string" && note.trim() ? note.trim().slice(0, 1000) : null, reader, brand) }
}

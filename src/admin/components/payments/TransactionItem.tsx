import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { Button, Input, StatusBadge, Text, toast, usePrompt } from "@medusajs/ui"
import { formatDate, formatMoney } from "../../lib/print-board"
import { handleTransaction, type Handling, type TransactionRow } from "../../lib/payments"

const STATUS = {
  matched: { label: "Đã vào đơn", color: "green" },
  unmatched: { label: "Chưa biết của đơn nào", color: "orange" },
  wrong_account: { label: "Vào tài khoản khác", color: "red" },
  outgoing: { label: "Tiền ra", color: "grey" },
  ignored: { label: "Không liên quan", color: "grey" },
} as const satisfies Record<TransactionRow["status"], { label: string; color: string }>

export function TransactionItem({ transaction: t, onChanged }: { transaction: TransactionRow; onChanged: () => Promise<void> }) {
  const confirm = usePrompt()
  const [order, setOrder] = useState(t.order ? String(t.order.display_id) : "")
  const [busy, setBusy] = useState(false)
  const amount = formatMoney(t.amount, "vnd")
  const open = t.status === "unmatched" || t.status === "wrong_account"

  async function handle(handling: Handling, done: string) {
    setBusy(true)
    try {
      await handleTransaction(t.id, handling)
      toast.success(done)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không lưu được")
    } finally {
      await onChanged()
      setBusy(false)
    }
  }

  async function assign(e: FormEvent) {
    e.preventDefault()
    const number = order.trim().replace(/^#/, "")
    const agreed = await confirm({
      title: `Gán ${amount} vào đơn #${number}?`,
      description: "Khoản này sẽ tính là tiền của đơn đó và không gỡ ra được. Hãy kiểm tra lại số đơn.",
      confirmText: "Gán vào đơn", cancelText: "Xem lại", variant: "confirmation",
    })
    if (agreed) await handle({ action: "assign", order: number }, `Đã gán vào đơn #${number}`)
  }

  return (
    <div className="flex flex-col gap-y-2 px-4 py-4 md:px-6" data-transaction={t.reference}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Text weight="plus" className="tabular-nums">{t.direction === "out" ? "−" : "+"}{amount}</Text>
        <StatusBadge color={t.review ? "orange" : STATUS[t.status].color}>{t.review ? "Có thể trùng" : STATUS[t.status].label}</StatusBadge>
        {t.order && <Link to={`/orders/${t.order.id}`} className="text-ui-fg-interactive text-sm">Đơn #{t.order.display_id}</Link>}
        <Text size="small" className="text-ui-fg-subtle ml-auto">{formatDate(t.happened_at)}</Text>
      </div>
      <Text size="small" className="break-words">{t.content || "Không có nội dung"}</Text>
      <Text size="small" className="text-ui-fg-subtle break-words">
        {[t.bank, t.account_number && `TK ${t.account_number}`, t.reference && `Mã ${t.reference}`, t.handled_by && `Xử lý: ${t.handled_by}`]
          .filter(Boolean).join(" · ")}
      </Text>
      {t.review && (
        <div className="flex flex-col gap-y-2">
          <Text size="small">Đơn này đã được xác nhận tay trước khi khoản tiền được báo về. Đây là khoản đã xác nhận hay khách chuyển thêm?</Text>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" disabled={busy} onClick={() => handle({ action: "same_money" }, "Đã ghi: cùng một khoản")}>Cùng một khoản</Button>
            <Button size="small" variant="secondary" disabled={busy} onClick={() => handle({ action: "more_money" }, "Đã cộng thêm vào đơn")}>Khách chuyển thêm</Button>
          </div>
        </div>
      )}
      {t.direction === "in" && t.status !== "matched" && (
        <form onSubmit={assign} className="flex flex-wrap items-center gap-2">
          <div className="w-28">
            <Input size="small" aria-label="Số đơn" placeholder="Số đơn" value={order} onChange={(e) => setOrder(e.target.value)} />
          </div>
          <Button type="submit" size="small" variant="secondary" disabled={busy || !/^#?\d+$/.test(order.trim())}>Gán vào đơn</Button>
          {open && (
            <Button type="button" size="small" variant="transparent" disabled={busy} onClick={() => handle({ action: "set_aside" }, "Đã bỏ khỏi danh sách cần xem")}>
              Không liên quan đến đơn hàng
            </Button>
          )}
        </form>
      )}
    </div>
  )
}

import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { EmailRow } from "../components/emails/EmailRow"
import { fetchOrderEmails, type EmailLogRow } from "../lib/emails"

/** What was mailed about this order, and what did not get through */
const OrderEmailsWidget = ({ data }: DetailWidgetProps<AdminOrder>) => {
  const [emails, setEmails] = useState<EmailLogRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => (
    fetchOrderEmails(data.id).then(
      (found) => {
        setEmails(found)
        setError(null)
      },
      (e: unknown) => setError(e instanceof Error ? e.message : "Không tải được danh sách mail")
    )
  ), [data.id])
  useEffect(() => {
    void load()
  }, [load])

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4"><Heading level="h2">Email đã báo</Heading></div>
      {error && (
        <div className="flex items-center justify-between gap-x-3 px-6 py-4">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </div>
      )}
      {!emails && !error && <Text size="small" className="text-ui-fg-subtle px-6 py-4">Đang tải…</Text>}
      {emails?.length === 0 && (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          Chưa có mail nào về đơn này. Xem <Link className="text-ui-fg-interactive" to="/settings/emails">Cài đặt &gt; Email</Link>.
        </Text>
      )}
      {emails?.map((email) => <div key={email.id} className="px-6 py-3"><EmailRow email={email} title={email.label} onChanged={load} /></div>)}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.after" })

export default OrderEmailsWidget

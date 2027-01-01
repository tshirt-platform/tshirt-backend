import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { fetchFailed, retryFailed, type EmailLogRow } from "../../lib/emails"
import { EmailRow } from "./EmailRow"

const SHOWN = 10

/** Emails of the last week that did not go out. Nothing is drawn while there are none */
export function FailedSection() {
  const [found, setFound] = useState<{ emails: EmailLogRow[]; count: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => fetchFailed(SHOWN).then(setFound).catch(() => undefined), [])
  useEffect(() => {
    void load()
  }, [load])
  if (!found || found.count === 0) return null

  async function all() {
    setBusy(true)
    try {
      const count = await retryFailed()
      toast.success(count > 0 ? `Đang gửi lại ${count} mail. Mail nào không còn đúng với đơn thì được bỏ qua.` : "Không có mail nào gửi lại được ngay. Hãy bấm Gửi lại ở từng mail.")
      await new Promise((done) => setTimeout(done, 3000))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không gửi lại được")
    } finally {
      await load()
      setBusy(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
        <div>
          <Heading level="h2">{found.count} mail không gửi được trong 7 ngày qua</Heading>
          <Text size="small" className="text-ui-fg-subtle">Sửa lỗi xong thì gửi lại ở đây. Mail không còn đúng với đơn sẽ chuyển thành Bỏ qua, lý do ghi trong trang của đơn.</Text>
        </div>
        <Button type="button" size="small" variant="secondary" isLoading={busy} onClick={all}>Gửi lại tất cả</Button>
      </div>
      {found.emails.map((email) => (
        <div key={email.id} className="px-4 py-3 md:px-6">
          <EmailRow
            email={email} onChanged={load}
            title={<><Link className="text-ui-fg-interactive" to={`/orders/${email.order.id}`}>Đơn #{email.order.display_id ?? "?"}</Link>: {email.label}</>}
          />
        </div>
      ))}
      {found.count > found.emails.length && <Text size="small" className="text-ui-fg-subtle px-4 py-3 md:px-6">Còn {found.count - found.emails.length} mail nữa.</Text>}
    </Container>
  )
}

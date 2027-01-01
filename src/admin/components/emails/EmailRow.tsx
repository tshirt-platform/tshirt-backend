import { useState } from "react"
import { Badge, Button, Text, toast, usePrompt } from "@medusajs/ui"
import { resendEmail, STATE, type EmailLogRow } from "../../lib/emails"
import { formatDate } from "../../lib/print-board"

type Props = { email: EmailLogRow; title: React.ReactNode; onChanged: () => void | Promise<void> }

/** What to know before sending it again */
function warningsOf({ outdated, uncertain, state }: EmailLogRow): string[] {
  const twice = uncertain ? "Không rõ mail trước đã đi chưa, nên người nhận có thể nhận hai lần."
    : state === "sent" ? "Mail này đã gửi rồi. Người nhận sẽ nhận thêm một lần nữa, với thông tin hiện tại của đơn." : null
  return [outdated && `${outdated} Gửi lúc này có thể làm người nhận hiểu nhầm.`, twice].filter((w) => w !== null)
}

/** How one email is doing, and the button to send it again */
export function EmailRow({ email, title, onChanged }: Props) {
  const confirm = usePrompt()
  const [busy, setBusy] = useState(false)
  const { label, color } = STATE[email.state]

  async function resend() {
    const warnings = warningsOf(email)
    if (warnings.length > 0 && !(await confirm({
      title: email.outdated ? "Mail này không còn đúng với đơn" : "Gửi lại mail này?",
      description: warnings.join(" "), confirmText: email.outdated ? "Vẫn gửi" : "Gửi lại", cancelText: "Thôi",
    }))) return
    setBusy(true)
    try {
      await resendEmail(email.id, email.outdated !== null)
      toast.success("Đang gửi lại")
      // The answer comes before the mail server has been asked
      await new Promise((done) => setTimeout(done, 2500))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không gửi lại được")
    } finally {
      await onChanged()
      setBusy(false)
    }
  }

  return (
    <div className="flex items-start justify-between gap-x-3" data-email={email.kind} data-state={email.state}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Text size="small" weight="plus">{title}</Text>
          <Badge size="2xsmall" color={color}>{label}</Badge>
        </div>
        <Text size="small" className="text-ui-fg-subtle">{formatDate(email.at)}</Text>
        {email.error && <Text size="small" className={email.state === "failed" ? "text-ui-fg-error break-words" : "text-ui-fg-subtle break-words"}>{email.error}</Text>}
        {email.next_try_at && email.attempts > 0 && <Text size="small" className="text-ui-fg-subtle">Tự gửi lại lúc {formatDate(email.next_try_at)}</Text>}
      </div>
      {email.state !== "pending" && email.state !== "sending" && (
        <Button type="button" size="small" variant="secondary" className="shrink-0" isLoading={busy} onClick={resend}>Gửi lại</Button>
      )}
    </div>
  )
}

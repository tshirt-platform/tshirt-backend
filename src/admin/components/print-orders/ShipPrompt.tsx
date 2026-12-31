import { useState, type FormEvent } from "react"
import { Button, Checkbox, Input, Label, Prompt } from "@medusajs/ui"

type Props = {
  title: string
  submitLabel: string
  /** The number to correct; null when the order went out without one */
  current?: string | null
  onClose: () => void
  /** Undefined when the shop delivers the order itself */
  onShip: (trackingNumber: string | undefined) => Promise<void>
}

export function ShipPrompt({ title, submitLabel, current, onClose, onShip }: Props) {
  const [tracking, setTracking] = useState(current ?? "")
  const [own, setOwn] = useState(current === null)
  const [sending, setSending] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    await onShip(own ? undefined : tracking.trim())
    setSending(false)
  }

  return (
    <Prompt open variant="confirmation" onOpenChange={(open) => !open && !sending && onClose()}>
      <Prompt.Content>
        <form onSubmit={submit}>
          <Prompt.Header>
            <Prompt.Title>{title}</Prompt.Title>
            <Prompt.Description>Khách sẽ thấy mã vận đơn khi tra cứu đơn hàng.</Prompt.Description>
          </Prompt.Header>
          <div className="flex flex-col gap-y-3 px-6 pt-4">
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="tracking" size="small">Mã vận đơn</Label>
              <Input
                id="tracking"
                autoFocus
                autoComplete="off"
                maxLength={64}
                disabled={own}
                value={own ? "" : tracking}
                onChange={(e) => setTracking(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-x-2">
              <Checkbox id="own-delivery" checked={own} onCheckedChange={(v) => setOwn(v === true)} />
              <Label htmlFor="own-delivery" size="small">Tự giao, không có mã vận đơn</Label>
            </div>
          </div>
          <Prompt.Footer>
            <Button type="button" size="small" variant="secondary" disabled={sending} onClick={onClose}>Đóng</Button>
            <Button type="submit" size="small" isLoading={sending} disabled={!own && tracking.trim() === ""}>
              {submitLabel}
            </Button>
          </Prompt.Footer>
        </form>
      </Prompt.Content>
    </Prompt>
  )
}

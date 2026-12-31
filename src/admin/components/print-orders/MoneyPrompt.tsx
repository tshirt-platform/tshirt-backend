import { useState, type FormEvent } from "react"
import { Button, Input, Label, Prompt } from "@medusajs/ui"

type Props = {
  title: string
  description: string
  amountLabel: string
  amount: number
  /** The amount to give back is worked out by the server and cannot be another one */
  editable?: boolean
  notePlaceholder: string
  submitLabel: string
  onClose: () => void
  onSave: (amount: number, note: string) => Promise<void>
}

const digits = (text: string) => Number(text.replace(/\D/g, "") || 0)
const grouped = (n: number) => (n ? n.toLocaleString("vi-VN") : "")

/** Asks for an amount and where it was seen, before anything about money is written down by hand */
export function MoneyPrompt(props: Props) {
  const [amount, setAmount] = useState(props.amount)
  const [note, setNote] = useState("")
  const [sending, setSending] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    await props.onSave(amount, note.trim())
    setSending(false)
  }

  return (
    <Prompt open variant="confirmation" onOpenChange={(open) => !open && !sending && props.onClose()}>
      <Prompt.Content>
        <form onSubmit={submit}>
          <Prompt.Header>
            <Prompt.Title>{props.title}</Prompt.Title>
            <Prompt.Description>{props.description}</Prompt.Description>
          </Prompt.Header>
          <div className="flex flex-col gap-y-3 px-6 pt-4">
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="money-amount" size="small">{props.amountLabel} (đồng)</Label>
              <Input
                id="money-amount"
                inputMode="numeric"
                autoComplete="off"
                readOnly={!props.editable}
                value={grouped(amount)}
                onChange={(e) => setAmount(digits(e.target.value))}
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Label htmlFor="money-note" size="small">Ghi chú</Label>
              <Input
                id="money-note"
                autoFocus
                autoComplete="off"
                maxLength={500}
                placeholder={props.notePlaceholder}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
          <Prompt.Footer>
            <Button type="button" size="small" variant="secondary" disabled={sending} onClick={props.onClose}>Đóng</Button>
            <Button type="submit" size="small" isLoading={sending} disabled={amount <= 0 || note.trim().length < 3}>
              {props.submitLabel}
            </Button>
          </Prompt.Footer>
        </form>
      </Prompt.Content>
    </Prompt>
  )
}

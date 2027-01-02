import { useCallback, useEffect, useState } from "react"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminPromotion, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Text, toast } from "@medusajs/ui"
import { Field } from "../components/payments/Field"
import { call, json } from "../lib/api"
import { problemText } from "../lib/site"

type Answer = { minimum: number | null }

const grouped = (n: number) => new Intl.NumberFormat("vi-VN").format(n)

/** The smallest order a discount counts for, which Medusa's own form has no field for */
const PromotionMinimumWidget = ({ data }: DetailWidgetProps<AdminPromotion>) => {
  const address = `/admin/promotion-minimums/${data.id}`
  const [saved, setSaved] = useState<number | null>(null)
  const [typed, setTyped] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const take = useCallback(({ minimum }: Answer) => {
    setHidden(minimum === null)
    setSaved(minimum)
    setTyped(minimum ?? 0)
  }, [])
  const load = useCallback(() => {
    let left = false
    setError(null)
    setSaved(null)
    call(address).then((r) => r.json()).then((answer: Answer) => left || take(answer))
      .catch((e: unknown) => left || setError(problemText(e, "Không tải được đơn tối thiểu.")))
    // A late answer must not replace what is being typed by then
    return () => {
      left = true
    }
  }, [address, take])
  useEffect(load, [load])

  async function save() {
    setSaving(true)
    try {
      take(await (await call(address, json("POST", { minimum: typed }))).json())
      toast.success("Đã lưu đơn tối thiểu")
    } catch (e) {
      toast.error("Chưa lưu được", { description: problemText(e, "Hãy thử lại.") })
    } finally {
      setSaving(false)
    }
  }

  if (hidden) return null
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Đơn tối thiểu</Heading>
        <Text size="small" className="text-ui-fg-subtle">Mã chỉ dùng được khi tiền hàng đủ mức này. Tính theo giá trước khi giảm, chưa gồm phí giao hàng. Để 0 nếu đơn bao nhiêu cũng dùng được.</Text>
      </div>
      {error && (
        <div className="flex items-center justify-between gap-x-3 px-6 py-4">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </div>
      )}
      {saved !== null && (
        <div className="flex flex-wrap items-end gap-3 px-6 py-4">
          <Field id="promotion-minimum" label="Từ bao nhiêu tiền (₫)">
            <Input id="promotion-minimum" inputMode="numeric" value={grouped(typed)} onChange={(e) => setTyped(Number(e.target.value.replace(/\D/g, "").slice(0, 9)))} />
          </Field>
          <Button variant="secondary" size="small" className="h-8" disabled={typed === saved} isLoading={saving} onClick={save}>Lưu</Button>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "promotion.details.after" })

export default PromotionMinimumWidget

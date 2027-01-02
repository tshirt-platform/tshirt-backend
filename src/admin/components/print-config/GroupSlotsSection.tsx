import { Label, Switch, Text } from "@medusajs/ui"
import type { DesignSide, GroupSlot } from "@tshirt-platform/shared"
import { SIDE_LABEL } from "../../lib/api"
import { slotErrors, suggestedSlot, withSlot } from "../../lib/group-slots"
import { hasMeasurements } from "../../lib/print-form"
import { SIDES } from "../../lib/print-frames"
import { cm } from "../../lib/print-text"
import { garmentWords } from "../../lib/shirt-type"
import { NumberField } from "./NumberField"
import type { PrintForm } from "./usePrintForm"

function SlotSide({ form, side }: { form: PrintForm; side: DesignSide }) {
  const { config, edit } = form
  const own = config.group_slots?.[side] ?? null
  const usual = suggestedSlot(config, side)
  const errors = slotErrors(config, side)
  const { edge } = garmentWords(config.shirt_type)
  const set = (slot: GroupSlot | null) => edit((c) => withSlot(c, side, slot))
  const patch = (change: Partial<GroupSlot>) => own && set({ ...own, ...change })
  const mm = (v: number) => Math.round(v * 10)

  return (
    <div className="flex min-w-0 flex-col gap-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <span className="txt-compact-medium-plus">{SIDE_LABEL[side]}</span>
        {(usual || own) && (
          <div className="flex items-center gap-x-2">
            <Label size="small" htmlFor={`slot-${side}`}>Tự đặt</Label>
            <Switch id={`slot-${side}`} size="small" checked={own !== null} onCheckedChange={(on) => set(on ? usual : null)} />
          </div>
        )}
      </div>
      {own ? (
        <div className="grid grid-cols-3 gap-x-4">
          <NumberField label="Rộng nhất" unit="cm" step={0.5} value={own.width_mm / 10} error={errors.width} onChange={(v) => patch({ width_mm: mm(v) })} />
          <NumberField label="Cao nhất" unit="cm" step={0.5} value={own.height_mm / 10} error={errors.height} onChange={(v) => patch({ height_mm: mm(v) })} />
          <NumberField label={`Cách ${edge}`} unit="cm" step={0.5} value={own.top_mm / 10} error={errors.top} onChange={(v) => patch({ top_mm: mm(v) })} />
        </div>
      ) : (
        <Text size="small" className="text-ui-fg-subtle">
          {usual
            ? `Tự tính theo số đo: rộng tối đa ${cm(usual.width_mm)} cm, cao tối đa ${cm(usual.height_mm)} cm, cách ${edge} ${cm(usual.top_mm)} cm.`
            : "Khung in mặt này nhỏ quá hoặc lệch khỏi giữa, nên khách không đặt nhóm mỗi người một hình ở mặt này được."}
        </Text>
      )}
    </div>
  )
}

/** Where pictures go when everyone in a group has their own. Customers cannot move them, so that they line up */
export function GroupSlotsSection({ form }: { form: PrintForm }) {
  const printed = SIDES.filter((side) => form.setup.frames[side] || form.config.group_slots?.[side])
  if (!hasMeasurements(form.config)) return <Text size="small" className="text-ui-fg-subtle">Điền đủ số đo ở trên trước.</Text>
  return (
    <div className="flex flex-col gap-y-4">
      <Text size="small" className="text-ui-fg-subtle">
        Khi khách đặt áo gia đình, mỗi hình được thu vừa chỗ này, mép trên của mọi hình cách cổ như nhau. Khách không kéo được từng hình.
        Áo trẻ em là sản phẩm riêng, có chỗ in nhỏ hơn của nó.
      </Text>
      <div className="grid gap-4 lg:grid-cols-2">
        {printed.map((side) => <SlotSide key={side} form={form} side={side} />)}
      </div>
    </div>
  )
}

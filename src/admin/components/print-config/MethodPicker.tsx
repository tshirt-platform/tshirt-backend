import { InlineTip, RadioGroup } from "@medusajs/ui"
import { PRINT_METHOD_IDS, isPrintMethod } from "@tshirt-platform/shared"
import { METHOD_TEXT, methodWarnings } from "../../lib/print-text"
import { NoticeLine } from "./NoticeLine"
import type { PrintForm } from "./usePrintForm"

/** How this product is printed, each way with when to use it */
export function MethodPicker({ form }: { form: PrintForm }) {
  const { method } = form.setup
  const dark = form.config.colors.filter((c) => c.is_dark).map((c) => c.name)

  return (
    <div className="flex flex-col gap-y-3">
      <RadioGroup
        aria-label="Kiểu in"
        className="grid gap-2 sm:grid-cols-2"
        value={method}
        onValueChange={(v) => { if (isPrintMethod(v)) form.setMethod(v) }}
      >
        {PRINT_METHOD_IDS.map((id) => (
          <RadioGroup.ChoiceBox key={id} value={id} label={METHOD_TEXT[id].name} description={METHOD_TEXT[id].when} />
        ))}
      </RadioGroup>
      <NoticeLine form={form} place="method" undoLabel="Giữ số cũ" />
      {methodWarnings(method, dark).map((text) => (
        <InlineTip key={text} variant="warning" label="Lưu ý">{text}</InlineTip>
      ))}
    </div>
  )
}

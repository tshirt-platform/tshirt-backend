import { useMemo, useRef, useState } from "react"
import type { AdminProduct } from "@medusajs/framework/types"
import { toast } from "@medusajs/ui"
import { useQueryClient } from "@tanstack/react-query"
import {
  inferShirtType,
  parsePrintConfig,
  suggestPrintSetup,
  toGarmentMeasurements,
  type PrintConfigMeta,
  type PrintMethod,
  type PrintSetup,
  type ShirtType,
} from "@tshirt-platform/shared"
import { saveProductPrintConfig } from "../../lib/api"
import { soldColors } from "../../lib/fabric-colors"
import {
  configToSave, copyPrint, currentSetup, formError, measurementKey, measurementsOf, startConfig, switchMethod, switchType, type Measurements,
} from "../../lib/print-form"
import { methodName } from "../../lib/print-text"

/** Something the form did by itself, with the way back */
export type Notice = { place: "method" | "frames"; text: string; before: PrintConfigMeta }

const SIZE_OPTION = /^(sizes?|kích (thước|cỡ)|cỡ)$/i

/** The product's print configuration while it is being edited; nothing is stored before save() */
export function usePrintForm(product: AdminProduct) {
  const stored = useMemo(() => parsePrintConfig(product.metadata?.print_config), [product.metadata])
  const sizes = product.options?.find((o) => SIZE_OPTION.test(o.title.trim().normalize("NFC")))?.values?.map((v) => v.value) ?? []
  const sold = soldColors(product.options)
  const fresh = () => startConfig(stored, inferShirtType(product.handle), sizes, sold)

  const [config, setConfig] = useState<PrintConfigMeta>(fresh)
  const [loaded, setLoaded] = useState(() => ({ stored, text: JSON.stringify(config) }))
  // Null until there is something in the database that says what is on screen
  const [saved, setSaved] = useState(() => (stored?.shirt_type ? JSON.stringify(config) : null))
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  // The measurements the frames were last looked at with
  const [seenWith, setSeenWith] = useState(() => measurementKey(config))
  const queries = useQueryClient()
  const otherKind = useRef<Measurements | null>(null)

  // The database has something newer: show it, unless that would throw away what someone is typing
  if (stored !== loaded.stored) {
    const [now, next] = [JSON.stringify(config), fresh()]
    const text = JSON.stringify(next)
    setLoaded({ stored, text })
    setSaved(stored?.shirt_type ? text : null)
    if (now === (saved ?? loaded.text)) {
      setConfig(next)
      setSeenWith(measurementKey(next))
    }
  }

  /** Any further edit makes the way back lead past it, so it is withdrawn */
  function edit(change: (c: PrintConfigMeta) => PrintConfigMeta) {
    setConfig(change)
    setNotice(null)
  }

  const patchSetup = (patch: Partial<PrintSetup>) => edit((c) => ({ ...c, print: { ...currentSetup(c), ...patch } }))

  function setFrames(frames: PrintSetup["frames"]) {
    patchSetup({ frames })
    setSeenWith(measurementKey(config))
  }

  function setType(type: ShirtType) {
    const next = switchType(config, type, sizes, otherKind.current)
    if (next.size_chart !== config.size_chart) otherKind.current = measurementsOf(config)
    edit(() => next)
  }

  function setMethod(method: PrintMethod) {
    const { setup, moved } = switchMethod(currentSetup(config), method)
    edit((c) => ({ ...c, print: setup }))
    if (moved.length === 0) return
    const before = { ...config, print: { ...currentSetup(config), method } }
    setNotice({ place: "method", text: `Đã đổi theo ${methodName(method)}: ${moved.join("; ")}.`, before })
  }

  function suggest() {
    const setup = currentSetup(config)
    setFrames(suggestPrintSetup(toGarmentMeasurements(config), setup.method).frames)
    setNotice({ place: "frames", text: "Đã đặt lại khung theo số đo.", before: config })
  }

  function copyFrom(title: string, from: PrintConfigMeta, withMeasurements: boolean) {
    const next = copyPrint(config, from, withMeasurements)
    edit(() => next)
    setSeenWith(measurementKey(next))
    setNotice({ place: "frames", text: `Đã chép cấu hình in từ “${title}”. Bấm Lưu để giữ lại.`, before: config })
  }

  function undo() {
    if (!notice) return
    setConfig(notice.before)
    setSeenWith(measurementKey(notice.before))
    setNotice(null)
  }

  async function save() {
    setSaving(true)
    try {
      const clean = configToSave(config)
      await saveProductPrintConfig(product.id, { ...(product.metadata ?? {}), print_config: clean })
      setSaved(JSON.stringify(config))
      setSeenWith(measurementKey(config))
      // Medusa keeps products in memory: without this, coming back to the page shows what was there before
      await queries.invalidateQueries({ queryKey: ["products"] })
      toast.success("Đã lưu cấu hình in")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không lưu được")
    } finally {
      setSaving(false)
    }
  }

  return {
    config, sold, edit, notice, undo, saving, save, setType, setMethod, setFrames, patchSetup, suggest, copyFrom,
    setup: currentSetup(config),
    error: formError(config),
    changed: JSON.stringify(config) !== saved,
    everSaved: stored !== null || saved !== null,
    /** The garment changed under frames that stayed where they were */
    framesOutdated: config.print !== undefined && measurementKey(config) !== seenWith,
  }
}

export type PrintForm = ReturnType<typeof usePrintForm>

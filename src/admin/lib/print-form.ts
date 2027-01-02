import { isHex, rowFor } from "./fabric-colors"
import {
  DEFAULT_PRINT_CONFIG_META,
  DEFAULT_SIZE_CHART,
  PRINT_METHODS,
  isFlatPanel,
  panelRow,
  parsePrintConfig,
  printSetupProblems,
  toGarmentMeasurements,
  type DesignSide,
  type PrintConfigMeta,
  type PrintMethod,
  type PrintSetup,
  type ShirtType,
  type SizeChartRow,
} from "@tshirt-platform/shared"
import { SIDES, automaticSetup } from "./print-frames"
import { slotErrors } from "./group-slots"
import { formatNumber, frameErrors, qualityErrors, type FieldErrors } from "./print-text"

export type Measurements = Pick<PrintConfigMeta, "size_chart" | "neck_drop_front_cm" | "neck_drop_back_cm">
type QualityKey = "dpi" | "min_image_dpi" | "min_line_mm" | "max_colors"

export const QUALITY_LABEL: Record<QualityKey, string> = {
  dpi: "Độ nét file in",
  min_image_dpi: "Độ nét tối thiểu của ảnh khách",
  min_line_mm: "Nét mảnh nhất",
  max_colors: "Số màu tối đa",
}
const QUALITY_KEYS = Object.keys(QUALITY_LABEL) as QualityKey[]
const UNIT: Record<QualityKey, string> = { dpi: " DPI", min_image_dpi: " DPI", min_line_mm: " mm", max_colors: " màu" }

const TOTE_CM = { width: 35, height: 40 }
export const ONE_SIZE = "Một cỡ"

/** What the product is printed with: its own setup, or the automatic frames until it has one */
export const currentSetup = (config: PrintConfigMeta): PrintSetup =>
  config.print ?? automaticSetup(toGarmentMeasurements(config))

export const measurementsOf = (c: PrintConfigMeta): Measurements => ({
  size_chart: c.size_chart,
  neck_drop_front_cm: c.neck_drop_front_cm,
  neck_drop_back_cm: c.neck_drop_back_cm,
})

/** Changes when a frame deserves a second look */
export const measurementKey = (c: PrintConfigMeta): string =>
  JSON.stringify([c.shirt_type, c.neck_drop_front_cm, c.neck_drop_back_cm, c.size_chart.map((r) => [r.chest, r.length])])

const text = (key: QualityKey, value: number | null) => (value === null ? "không giới hạn" : `${formatNumber(value)}${UNIT[key]}`)

/** Numbers still at the old method's starting value follow the new method; those someone typed stay. Says which did what */
export function switchMethod(setup: PrintSetup, method: PrintMethod): { setup: PrintSetup; moved: string[] } {
  const [from, to] = [PRINT_METHODS[setup.method].defaults, PRINT_METHODS[method].defaults]
  const follows = QUALITY_KEYS.filter((k) => setup[k] === from[k] && to[k] !== from[k])
  return {
    setup: { ...setup, ...Object.fromEntries(follows.map((k) => [k, to[k]])), method },
    moved: follows.map((k) => `${QUALITY_LABEL[k].toLowerCase()} ${text(k, from[k])} → ${text(k, to[k])}`),
  }
}

/** Where this product differs from its method's usual numbers */
export const unusualQuality = (s: PrintSetup): string[] =>
  QUALITY_KEYS.filter((k) => s[k] !== PRINT_METHODS[s.method].defaults[k]).map(
    (k) => `${QUALITY_LABEL[k].toLowerCase()} ${text(k, PRINT_METHODS[s.method].defaults[k])}`
  )

const panelMeasurements = (sizes: string[]): Measurements => ({
  size_chart: (sizes.length > 0 ? sizes : [ONE_SIZE]).map((s): SizeChartRow => panelRow(s, TOTE_CM.width, TOTE_CM.height)),
  neck_drop_front_cm: 0,
  neck_drop_back_cm: 0,
})

const shirtMeasurements = (sizes: string[]): Measurements => ({
  ...measurementsOf(DEFAULT_PRINT_CONFIG_META),
  size_chart:
    sizes.length > 0
      ? sizes.map((size) => ({ ...(DEFAULT_SIZE_CHART.find((r) => r.size === size.replace("2XL", "XXL")) ?? DEFAULT_SIZE_CHART[0]), size }))
      : DEFAULT_SIZE_CHART,
})

/** What the form opens with. Bags have no collar, and its fields are hidden, so none may linger there */
export function startConfig(stored: PrintConfigMeta | null, inferred: ShirtType, sizes: string[], sold: string[] | null = null): PrintConfigMeta {
  const type = stored?.shirt_type ?? inferred
  const collar = isFlatPanel(type) ? { neck_drop_front_cm: 0, neck_drop_back_cm: 0 } : {}
  if (stored) return { ...structuredClone(stored), ...collar, shirt_type: type }
  const usual = isFlatPanel(type) ? panelMeasurements(sizes) : shirtMeasurements(sizes)
  return { ...structuredClone(DEFAULT_PRINT_CONFIG_META), ...structuredClone(usual), ...(sold?.length ? { colors: sold.map(rowFor) } : {}), shirt_type: type }
}

/**
 * A shirt's chest and collar mean nothing on a bag, and the other way round, so crossing over starts
 * from `other`: what was typed there before, or usual numbers. Frames that were set never move.
 */
export function switchType(c: PrintConfigMeta, type: ShirtType, sizes: string[], other: Measurements | null): PrintConfigMeta {
  if (isFlatPanel(type) === isFlatPanel(c.shirt_type)) return { ...c, shirt_type: type }
  const { group_slots: _slots, ...rest } = c
  return { ...rest, ...(other ?? (isFlatPanel(type) ? panelMeasurements(sizes) : shirtMeasurements(sizes))), shirt_type: type }
}

/** Method, quality and frames of another product; its measurements only when asked for */
export function copyPrint(into: PrintConfigMeta, from: PrintConfigMeta, withMeasurements: boolean): PrintConfigMeta {
  const next = { ...into, print: structuredClone(currentSetup(from)) }
  return withMeasurements ? { ...next, ...structuredClone(measurementsOf(from)), shirt_type: from.shirt_type } : next
}

const smallestName = (c: PrintConfigMeta): string => {
  const row = c.size_chart.reduce((a, b) => (b.chest < a.chest ? b : a))
  return c.size_chart.length > 1 ? `size ${row.size}, nhỏ nhất` : row.size
}

export function errorsOf(c: PrintConfigMeta, side: DesignSide): FieldErrors {
  const setup = currentSetup(c)
  const frame = setup.frames[side]
  if (!frame) return {}
  const problems = printSetupProblems(toGarmentMeasurements(c), setup).filter((p) => p.side === side)
  return frameErrors(frame, problems, smallestName(c), c.shirt_type)
}

export const hasMeasurements = (c: PrintConfigMeta): boolean =>
  c.size_chart.length > 0 && c.size_chart.every((r) => r.chest > 0 && r.length > 0 && r.shoulder > 0)

/** Why this cannot be saved, in one line for the top of the page; null when it can */
export function formError(c: PrintConfigMeta): string | null {
  const sizes = c.size_chart.map((r) => r.size.trim().toLowerCase())
  if (sizes.some((s) => s === "") || new Set(sizes).size !== sizes.length) return "Tên size không được trống hoặc trùng"
  if (!hasMeasurements(c)) return "Số đo phải lớn hơn 0"
  if (!(c.neck_drop_front_cm >= 0 && c.neck_drop_back_cm >= 0)) return "Độ sâu cổ áo phải từ 0 trở lên"
  if (c.colors.some((x) => x.name.trim() === "")) return "Có màu chưa đặt tên. Xem phần Màu vải."
  if (new Set(c.colors.map((x) => x.name.trim().toLowerCase())).size !== c.colors.length) return "Có hai màu trùng tên. Xem phần Màu vải."
  const blank = c.colors.filter((x) => !isHex(x.hex)).map((x) => x.name.trim())
  if (blank.length > 0) return `Chưa có mã màu (dạng #RRGGBB) cho: ${blank.join(", ")}. Xem phần Màu vải.`
  const setup = currentSetup(c)
  if (!c.print && SIDES.some((s) => !setup.frames[s])) return "Khung tự động không vừa với số đo này. Hãy sửa số đo hoặc tự đặt khung in."
  if (Object.keys(setup.frames).length === 0) return "Cần bật ít nhất một mặt in"
  if (Object.keys(qualityErrors(setup)).length > 0) return "Có số chưa đúng ở phần Chất lượng in"
  const bad = SIDES.filter((s) => Object.keys(errorsOf(c, s)).length > 0)
  if (bad.length > 0) return `Khung in ${bad.map((s) => (s === "front" ? "mặt trước" : "mặt sau")).join(" và ")} chưa vừa, xem dòng đỏ ở phần Khung in`
  if (SIDES.some((s) => Object.keys(slotErrors(c, s)).length > 0)) return "Chỗ in áo nhóm chưa vừa khung in, xem dòng đỏ ở phần Chỗ in khi đặt áo nhóm"
  if (!parsePrintConfig(c)) return "Còn số chưa điền"
  return null
}

/** Photos are of people in shirts, so a bag or panel goes without */
export function configToSave(c: PrintConfigMeta): PrintConfigMeta {
  const mockups = isFlatPanel(c.shirt_type) ? {} : Object.fromEntries(Object.entries(c.mockups ?? {}).filter(([, ids]) => ids && ids.length > 0))
  return { ...c, mockups }
}
